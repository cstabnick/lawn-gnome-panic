// Tall landmarks outside sites (GnomeZ 3 E3.4): a dropped wheelbarrow, a hosepipe aqueduct, a flower-pot hill.
// Pure and deterministic: a function of (w.spec, region) only. Empty when the world has no shape.
import { SITE_PACKS } from '../sites/packs';
import { nodesInRect } from './spatial';
import { mixSeed, makeRng } from './rng';
import { shapeInfo, shapedField, insideFence, type TileRect } from './shape';
import { siteRects } from './sitePlacement';
import type { Lot, MacroWorld } from './types';

/** Kinds of Tall landmark: id and footprint in tiles. */
export const LANDMARK_KINDS: readonly { id: string; w: number; h: number }[] = [
  { id: 'wheelbarrow', w: 24, h: 12 },
  { id: 'hosepipe-aqueduct', w: 60, h: 8 },
  { id: 'flower-pot-hill', w: 30, h: 30 },
  { id: 'trowel', w: 10, h: 32 },
  { id: 'watering-can', w: 20, h: 14 },
  { id: 'sundial', w: 16, h: 16 },
];

const REGION = 2048;
const CHUNK = 1024;
/** Keep a landmark at least this far from a chunk edge. */
const EDGE = 8;
const ATTEMPTS = 20;
const NODE_CLEAR = 16;
const SITE_CLEAR = 24;
const GATE_CLEAR = 160;

const regionCache = new WeakMap<MacroWorld, Map<number, Lot[]>>();

function grow(r: TileRect, g: number): TileRect {
  return { x0: r.x0 - g, y0: r.y0 - g, x1: r.x1 + g, y1: r.y1 + g };
}

function overlaps(a: TileRect, b: TileRect): boolean {
  return a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0;
}

/** The lot's rect fits in one chunk with EDGE tiles to spare on every side. */
function fitsOneChunk(x: number, y: number, w: number, h: number): boolean {
  const lx = x % CHUNK;
  const ly = y % CHUNK;
  return lx >= EDGE && ly >= EDGE && lx + w <= CHUNK - EDGE && ly + h <= CHUNK - EDGE;
}

function regionLandmarks(w: MacroWorld, rx: number, ry: number): Lot[] {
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
    const rng = makeRng(mixSeed(spec.seed, rx, ry, 0x1a4d));
    const packRects = siteRects(w, SITE_PACKS).map((s) => s.rect);
    const gateZone = grow(info.gate.rect, GATE_CLEAR);
    const ox = rx * REGION;
    const oy = ry * REGION;
    const count = 4 + rng.int(5);
    for (let k = 0; k < count; k++) {
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const kind = rng.pick(LANDMARK_KINDS);
        const spanX = REGION - 2 * EDGE - kind.w;
        const spanY = REGION - 2 * EDGE - kind.h;
        if (spanX < 0 || spanY < 0) break;
        const x = ox + EDGE + rng.int(spanX + 1);
        const y = oy + EDGE + rng.int(spanY + 1);
        if (!fitsOneChunk(x, y, kind.w, kind.h)) continue;
        const rect: TileRect = { x0: x, y0: y, x1: x + kind.w - 1, y1: y + kind.h - 1 };
        const cxT = x + Math.floor(kind.w / 2);
        const cyT = y + Math.floor(kind.h / 2);
        const f = shapedField(spec, cxT, cyT);
        if (f.elev < f.waterLevel + 0.05 || f.elev > 0.79) continue;
        const corners = [
          [rect.x0, rect.y0],
          [rect.x1, rect.y0],
          [rect.x0, rect.y1],
          [rect.x1, rect.y1],
        ];
        if (!corners.every(([px, py]) => insideFence(spec, px, py))) continue;
        const near = nodesInRect(w, rect.x0 - NODE_CLEAR, rect.y0 - NODE_CLEAR, rect.x1 + NODE_CLEAR, rect.y1 + NODE_CLEAR);
        let clash = false;
        for (const n of near) {
          const dx = Math.max(0, rect.x0 - n.x, n.x - rect.x1);
          const dy = Math.max(0, rect.y0 - n.y, n.y - rect.y1);
          if (Math.hypot(dx, dy) <= n.radius + NODE_CLEAR) {
            clash = true;
            break;
          }
        }
        if (clash) continue;
        if (packRects.some((r) => overlaps(grow(r, SITE_CLEAR), rect))) continue;
        if (overlaps(gateZone, rect)) continue;
        lots.push({
          id: 0x6000000 + rx * 4096 + ry * 64 + k,
          x,
          y,
          w: kind.w,
          h: kind.h,
          zone: 'park',
          door: 0,
          seed: rng.int(2 ** 31),
          landmark: kind.id,
        });
        break;
      }
    }
  }
  m.set(key, lots);
  return lots;
}

/**
 * Landmark lots of chunk (cx, cy) (1024x1024 tiles) in WORLD tile coordinates, each wholly inside the chunk,
 * 2-6 per 2048 region (spread over its four chunks), `landmark` = a LANDMARK_KINDS id, zone 'park'.
 * Candidate placement only: it avoids the exterior of the Fence, site footprints and settlement circles, but the
 * chunk materializer skips a lot whose tiles are not all plain land. Deterministic in (w.spec, cx, cy).
 */
export function landmarkLots(w: MacroWorld, cx: number, cy: number): Lot[] {
  if (!w.spec.shape) return [];
  const lots = regionLandmarks(w, cx >> 1, cy >> 1);
  const x0 = cx * CHUNK;
  const y0 = cy * CHUNK;
  return lots.filter(
    (l) => l.x >= x0 && l.y >= y0 && l.x + l.w - 1 <= x0 + CHUNK - 1 && l.y + l.h - 1 <= y0 + CHUNK - 1,
  );
}
