// Homesteads (world revamp): small buildings outside settlements (farmsteads by roads and in fields, cabins in woods,
// bunkers and watchtowers on hills, ruins anywhere), as Lots with an archetype from BUILDING_ARCHETYPES' wild settings.
// Pure and deterministic: a function of (w.spec, region) only. Empty when the world has no shape.
import { SITE_PACKS } from '../sites/packs';
import { nodesInRect } from './spatial';
import { mixSeed, makeRng } from './rng';
import { shapeInfo, shapedField, insideFence, type TileRect } from './shape';
import { siteRects } from './sitePlacement';
import { roadsInRect } from './roads';
import { archetypeForLot, districtStyleFor, type WildSetting } from './archetypes';
import { landmarkLots } from './landmarks';
import { placeAt } from './landuse';
import type { Lot, MacroWorld } from './types';

const REGION = 2048;
const CHUNK = 1024;
/** Keep a homestead at least this far from a region or chunk edge. */
const EDGE = 8;
const ATTEMPTS = 20;
const NODE_CLEAR = 16;
const SITE_CLEAR = 24;
const GATE_CLEAR = 160;
/** Gap kept between two lots (homesteads and landmarks). */
const LOT_CLEAR = 4;
/** Roadside: a road point within ROAD_FAR but none within ROAD_NEAR. */
const ROAD_FAR = 30;
const ROAD_NEAR = 8;
const HILL_ELEV = 0.65;
const FOREST_MOISTURE = 0.54;
const MAX_ELEV = 0.79;
const WATER_MARGIN = 0.05;
/** Farmsteads (farmhouse + barn, optional shed) are this percentage of the placements. */
const FARM_PERCENT = 35;
/** On farmland, non-farm candidates survive this many times in 1000 (see the use check in regionHomesteads). */
const FARM_LAND_NON_FARM_KEEP = 135;
/** Lot ids are 0x6800000 + rx * 4096 + ry * 64 + k, so one region holds at most 64 lots. */
const MAX_LOTS = 64;
const ID_BASE = 0x6800000;

const regionCache = new WeakMap<MacroWorld, Map<number, Lot[]>>();

function grow(r: TileRect, g: number): TileRect {
  return { x0: r.x0 - g, y0: r.y0 - g, x1: r.x1 + g, y1: r.y1 + g };
}

function overlaps(a: TileRect, b: TileRect): boolean {
  return a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0;
}

function rectOf(l: Lot): TileRect {
  return { x0: l.x, y0: l.y, x1: l.x + l.w - 1, y1: l.y + l.h - 1 };
}

/** The rect fits in one chunk with EDGE tiles to spare on every side. */
function fitsOneChunk(x: number, y: number, w: number, h: number): boolean {
  const lx = x % CHUNK;
  const ly = y % CHUNK;
  return lx >= EDGE && ly >= EDGE && lx + w <= CHUNK - EDGE && ly + h <= CHUNK - EDGE;
}

/** Nearest point on any road to (x, y) within ROAD_FAR tiles, or undefined. Roads are polylines of pts (x0,y0,x1,y1...). */
function nearestRoadPoint(w: MacroWorld, x: number, y: number): { x: number; y: number; d: number } | undefined {
  let best: { x: number; y: number; d: number } | undefined;
  const consider = (px: number, py: number) => {
    const d = Math.hypot(px - x, py - y);
    if (d <= ROAD_FAR && (!best || d < best.d)) best = { x: px, y: py, d };
  };
  for (const e of roadsInRect(w, x - ROAD_FAR, y - ROAD_FAR, x + ROAD_FAR, y + ROAD_FAR)) {
    const p = e.pts;
    if (p.length === 2) consider(p[0], p[1]);
    for (let i = 0; i + 3 < p.length; i += 2) {
      // Closest point on the segment (p[i], p[i+1]) -> (p[i+2], p[i+3]).
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      const vx = bx - ax, vy = by - ay;
      const len2 = vx * vx + vy * vy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / len2));
      consider(ax + vx * t, ay + vy * t);
    }
  }
  return best;
}

/** Setting of a candidate centre (homesteads.ts header: hill, forest, roadside, else field). */
function settingAt(w: MacroWorld, cx: number, cy: number, elev: number, moisture: number): WildSetting {
  if (elev > HILL_ELEV) return 'hill';
  if (moisture > FOREST_MOISTURE) return 'forest';
  const near = nearestRoadPoint(w, cx, cy);
  return near && near.d > ROAD_NEAR ? 'roadside' : 'field';
}

/** Door side (0 N, 1 E, 2 S, 3 W) facing the nearest road, else a stable random side. */
function doorFor(w: MacroWorld, lot: Lot, fallback: 0 | 1 | 2 | 3): 0 | 1 | 2 | 3 {
  const cx = lot.x + lot.w / 2;
  const cy = lot.y + lot.h / 2;
  const near = nearestRoadPoint(w, cx, cy);
  if (!near) return fallback;
  const dx = near.x - cx;
  const dy = near.y - cy;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}

function regionHomesteads(w: MacroWorld, rx: number, ry: number): Lot[] {
  let m = regionCache.get(w);
  if (!m) {
    m = new Map();
    regionCache.set(w, m);
  }
  const key = rx * 65536 + ry;
  const hit = m.get(key);
  if (hit) return hit;

  const spec = w.spec;
  const lots: Lot[] = [];
  const info = shapeInfo(spec);
  if (info) {
    const rng = makeRng(mixSeed(spec.seed, rx, ry, 0x4057));
    const packRects = siteRects(w, SITE_PACKS).map((s) => s.rect);
    const gateZone = grow(info.gate.rect, GATE_CLEAR);
    // Rects that homesteads must keep LOT_CLEAR away from: this region's Tall landmarks and the homesteads placed so far.
    const taken: TileRect[] = [];
    for (let cy = ry * 2; cy <= ry * 2 + 1; cy++) {
      for (let cx = rx * 2; cx <= rx * 2 + 1; cx++) {
        for (const l of landmarkLots(w, cx, cy)) taken.push(rectOf(l));
      }
    }
    const ox = rx * REGION;
    const oy = ry * REGION;
    const want = 14 + rng.int(10);

    for (let h = 0; h < want; h++) {
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        if (lots.length + 3 > MAX_LOTS) break;
        const farm = rng.int(100) < FARM_PERCENT;
        const withShed = farm && rng.int(2) === 0;
        // Sizes in tiles, laid out left to right with a 2-tile gap: farmhouse, barn, optional shed.
        const parts: { w: number; h: number }[] = [];
        if (farm) {
          parts.push({ w: 8 + rng.int(9), h: 8 + rng.int(9) });
          parts.push({ w: 8 + rng.int(9), h: 8 + rng.int(9) });
          if (withShed) parts.push({ w: 6 + rng.int(3), h: 6 + rng.int(3) });
        } else {
          parts.push({ w: 8 + rng.int(9), h: 8 + rng.int(9) });
        }
        const offsets: number[] = [];
        let total = 0;
        for (const p of parts) {
          offsets.push(total);
          total += p.w + 2;
        }
        total -= 2;
        const bboxW = total;
        const bboxH = Math.max(...parts.map((p) => p.h));
        const spanX = REGION - 2 * EDGE - bboxW;
        const spanY = REGION - 2 * EDGE - bboxH;
        if (spanX < 0 || spanY < 0) break;
        const x = ox + EDGE + rng.int(spanX + 1);
        const y = oy + EDGE + rng.int(spanY + 1);
        if (!fitsOneChunk(x, y, bboxW, bboxH)) continue;
        const bbox: TileRect = { x0: x, y0: y, x1: x + bboxW - 1, y1: y + bboxH - 1 };
        const cxT = x + Math.floor(bboxW / 2);
        const cyT = y + Math.floor(bboxH / 2);
        const f = shapedField(spec, cxT, cyT);
        if (f.elev < f.waterLevel + WATER_MARGIN || f.elev > MAX_ELEV) continue;
        // Land use at the centre (landuse.ts): no homesteads on suburbs, golf links, allotments or commons; on farmland
        // the setting is a field and a homestead is a farmstead about 80% of the time (a farm draw alone is ~35%, so
        // non-farm candidates there are kept FARM_LAND_NON_FARM_KEEP in 1000 of the time).
        const use = placeAt(w, cxT, cyT).use;
        if (use === 'suburb' || use === 'golf' || use === 'allotments' || use === 'common') continue;
        if (use === 'farmland' && !farm && rng.int(1000) >= FARM_LAND_NON_FARM_KEEP) continue;
        const setting = use === 'farmland' ? 'field' : settingAt(w, cxT, cyT, f.elev, f.moisture);
        if (farm && setting !== 'field' && setting !== 'roadside') continue;
        const corners = [
          [bbox.x0, bbox.y0],
          [bbox.x1, bbox.y0],
          [bbox.x0, bbox.y1],
          [bbox.x1, bbox.y1],
        ];
        if (!corners.every(([px, py]) => insideFence(spec, px, py))) continue;
        const near = nodesInRect(w, bbox.x0 - NODE_CLEAR, bbox.y0 - NODE_CLEAR, bbox.x1 + NODE_CLEAR, bbox.y1 + NODE_CLEAR);
        let clash = false;
        for (const n of near) {
          const dx = Math.max(0, bbox.x0 - n.x, n.x - bbox.x1);
          const dy = Math.max(0, bbox.y0 - n.y, n.y - bbox.y1);
          if (Math.hypot(dx, dy) <= n.radius + NODE_CLEAR) {
            clash = true;
            break;
          }
        }
        if (clash) continue;
        if (packRects.some((r) => overlaps(grow(r, SITE_CLEAR), bbox))) continue;
        if (overlaps(gateZone, bbox)) continue;

        // Build the lots, then check each against the taken rects.
        const zone = farm && setting === 'field' ? 'farm' : 'res';
        const built: Lot[] = [];
        const archNames = farm ? ['farmhouse', 'barn', 'shed'] : [];
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          const base: Lot = {
            id: ID_BASE + rx * 4096 + ry * 64 + lots.length + built.length,
            x: x + offsets[i],
            y,
            w: p.w,
            h: p.h,
            zone,
            door: 0,
            seed: rng.int(2 ** 31),
            landmark: null,
          };
          const side = rng.int(4) as 0 | 1 | 2 | 3;
          base.door = setting === 'roadside' ? doorFor(w, base, side) : side;
          built.push(base);
        }
        let blocked = false;
        for (const l of built) {
          const r = grow(rectOf(l), LOT_CLEAR);
          if (taken.some((t) => overlaps(t, r))) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        for (let i = 0; i < built.length; i++) {
          const l = built[i];
          if (farm) {
            l.arch = archNames[i];
          } else {
            l.arch = archetypeForLot(l, setting).id;
          }
          l.style = districtStyleFor(spec.seed, l.id, 'wild');
          lots.push(l);
          taken.push(rectOf(l));
        }
        break;
      }
    }
  }
  m.set(key, lots);
  return lots;
}

/** Every homestead lot of a 2048-tile region (rx, ry), WORLD tile coordinates. Deterministic; empty without a shape. */
export function homesteadsOfRegion(w: MacroWorld, rx: number, ry: number): Lot[] {
  if (!w.spec.shape) return [];
  return regionHomesteads(w, rx, ry);
}

/** Homestead lots of chunk (cx, cy) (1024x1024 tiles), WORLD tile coordinates, each wholly inside the chunk. */
export function homesteadLots(w: MacroWorld, cx: number, cy: number): Lot[] {
  if (!w.spec.shape) return [];
  const lots = regionHomesteads(w, cx >> 1, cy >> 1);
  const x0 = cx * CHUNK;
  const y0 = cy * CHUNK;
  return lots.filter(
    (l) => l.x >= x0 && l.y >= y0 && l.x + l.w - 1 <= x0 + CHUNK - 1 && l.y + l.h - 1 <= y0 + CHUNK - 1,
  );
}
