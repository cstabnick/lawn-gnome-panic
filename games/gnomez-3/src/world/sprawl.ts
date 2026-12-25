// Suburbs (world revamp 2): lanes and house lots spreading out of towns and cities into 'suburb' areas.
// Pure and deterministic in (world, area). A suburb area gets a grid of lanes (class 'lane') over its bounding box,
// kept only where the tile is in the same area and is land, and house lots on both sides of every lane, in the
// district style of the town the area belongs to. Lots never touch macro roads, settlements, sites, landmarks, the
// Fence or water, and never overlap each other or a lane.
import { AREA_CELL_TILES, areaAt, type AreaInfo } from './areas';
import { archetypeForLot, districtStyleFor } from './archetypes';
import { landmarkLots } from './landmarks';
import { placeAt, placeOfArea } from './landuse';
import { mixSeed } from './rng';
import { roadsInRect } from './roads';
import { insideFence, shapedField } from './shape';
import { siteRects } from './sitePlacement';
import { stableUnit } from './stablePick';
import { nodesInRect } from './spatial';
import { SITE_PACKS } from '../sites/packs';
import type { Lot, MacroWorld, RoadEdge, Zone } from './types';

/** Half-width of the square of the area searched for streets and lots, WORLD tiles around the seed point. */
const SPREAD = 140;
/** Lane spacing, WORLD tiles: lanes running north-south sit 26..32 apart, east-west ones 40..60 apart. */
const SPACING_X_MIN = 26;
const SPACING_X_SPAN = 7;
const SPACING_Y_MIN = 40;
const SPACING_Y_SPAN = 21;
/** Street sample step along a lane, tiles. */
const SAMPLE = 2;
/** Lot width along its lane (8..12) and depth away from it (9..12), tiles. */
const LOT_W_MIN = 8;
const LOT_W_SPAN = 5;
const LOT_D_MIN = 9;
const LOT_D_SPAN = 4;
/** Gap between a lot and its lane's centre line, tiles (the lane is 2 tiles wide, so this leaves a tile of front yard). */
const LOT_BACK = 3;
/** Gap between two lots along a lane, tiles. */
const LOT_GAP = 1;
/** Clearances, tiles. */
const ROAD_CLEAR = 2;
const SETTLE_CLEAR = 4;
const SITE_CLEAR = 8;
/** Largest number of lots per area (ids use k < 256). */
const MAX_LOTS = 256;
/** A lane linking the grid to its settlement may run this far, tiles. */
const CONNECT_TILES = 200;
/** An area whose seed point is this far from a chunk may still have lots in it. */
const SEARCH_TILES = 340;
const CHUNK = 1024;

export interface SuburbLayout { streets: RoadEdge[]; lots: Lot[] }

const EMPTY: SuburbLayout = { streets: [], lots: [] };
const layoutCache = new WeakMap<MacroWorld, Map<number, SuburbLayout>>();
const areaCache = new WeakMap<MacroWorld, AreaInfo[]>();

/** Offsets (tiles) of the probes round each area-grid cell centre, used to find every area seed. */
const PROBES: readonly [number, number][] = [[0, 0], [-60, -60], [60, -60], [-60, 60], [60, 60]];

/**
 * Every area of the world whose seed point the cell-centre probes reach, in a fixed order (scan order). Pure in the
 * world, so the same for every chunk asked.
 */
function worldAreas(w: MacroWorld): AreaInfo[] {
  const hit = areaCache.get(w);
  if (hit) return hit;
  const seen = new Map<number, AreaInfo>();
  const W = w.spec.regions * w.spec.regionSize;
  const cells = Math.ceil(W / AREA_CELL_TILES);
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const bx = gx * AREA_CELL_TILES + AREA_CELL_TILES / 2;
      const by = gy * AREA_CELL_TILES + AREA_CELL_TILES / 2;
      for (const [dx, dy] of PROBES) {
        const a = areaAt(w.spec.seed, bx + dx, by + dy);
        if (!seen.has(a.id)) seen.set(a.id, a);
      }
    }
  }
  const out = [...seen.values()];
  areaCache.set(w, out);
  return out;
}

/** Terrain a street or lot may stand on: land above the shore and below the peaks. */
function isLandTile(w: MacroWorld, x: number, y: number): boolean {
  const f = shapedField(w.spec, x, y);
  return f.elev >= f.waterLevel + 0.04 && f.elev < 0.7;
}

/** Walks a lane's points, one lane sample at a time, and keeps the runs of valid samples as edges. */
function laneEdges(
  w: MacroWorld, a: AreaInfo, nodeId: number, horizontal: boolean, fixed: number, lo: number, hi: number,
  kept: Set<number>, streetPts: number[],
): RoadEdge[] {
  const edges: RoadEdge[] = [];
  let run: number[] = [];
  const flush = (): void => {
    if (run.length >= 4) edges.push({ a: nodeId, b: nodeId, cls: 'lane', pts: Int32Array.from(run) });
    run = [];
  };
  for (let t = lo; t <= hi; t += SAMPLE) {
    const x = horizontal ? t : fixed;
    const y = horizontal ? fixed : t;
    if (placeAt(w, x, y).id === a.id && isLandTile(w, x, y)) {
      run.push(x, y);
      kept.add(t);
      streetPts.push(x, y);
    } else {
      flush();
    }
  }
  flush();
  return edges;
}

/** True when the sample offset `t` (snapped to the lane's sample grid from `lo`) was kept. */
function keptAt(kept: Set<number>, t: number, lo: number): boolean {
  return kept.has(lo + Math.round((t - lo) / SAMPLE) * SAMPLE);
}

/** Lane-free stretches of one lane direction: the spans between lanes that cross it, minus a clearance either side. */
function spans(crossings: number[], lo: number, hi: number): [number, number][] {
  const out: [number, number][] = [];
  let s = lo;
  for (const c of crossings) {
    out.push([s, c - ROAD_CLEAR]);
    s = c + LOT_BACK;
  }
  out.push([s, hi]);
  return out;
}

/** Rect in tiles, inclusive. */
interface Box { x0: number; y0: number; x1: number; y1: number }

function boxesOverlap(a: Box, b: Box, grow: number): boolean {
  return a.x0 - grow <= b.x1 && a.x1 + grow >= b.x0 && a.y0 - grow <= b.y1 && a.y1 + grow >= b.y0;
}

/** Road polylines (edge points) that come within `grow` tiles of the box, sampled every tile. */
function roadNear(w: MacroWorld, b: Box, grow: number): boolean {
  const x0 = b.x0 - grow;
  const y0 = b.y0 - grow;
  const x1 = b.x1 + grow;
  const y1 = b.y1 + grow;
  for (const e of roadsInRect(w, x0, y0, x1, y1)) {
    const p = e.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i];
      const dy = p[i + 3] - p[i + 1];
      const n = Math.max(1, Math.max(Math.abs(dx), Math.abs(dy)));
      for (let s = 0; s <= n; s++) {
        const x = Math.round(p[i] + (dx * s) / n);
        const y = Math.round(p[i + 1] + (dy * s) / n);
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return true;
      }
    }
  }
  return false;
}

/** Layout of one suburb area (streets and lots), cached per (world, area id). Empty for any area that is not a suburb. */
export function suburbLayout(w: MacroWorld, a: AreaInfo): SuburbLayout {
  let m = layoutCache.get(w);
  if (!m) { m = new Map(); layoutCache.set(w, m); }
  const hit = m.get(a.id);
  if (hit) return hit;
  const out = buildLayout(w, a);
  m.set(a.id, out);
  return out;
}

function buildLayout(w: MacroWorld, a: AreaInfo): SuburbLayout {
  const p = placeOfArea(w, a);
  if (p.use !== 'suburb' || p.nodeId < 0) return EMPTY;
  const node = w.nodes[p.nodeId];
  const seed = mixSeed(w.spec.seed, 0x5b);
  const u = (key: number, tag: string): number => stableUnit(seed, key, tag);

  const x0 = a.cx - SPREAD;
  const x1 = a.cx + SPREAD;
  const y0 = a.cy - SPREAD;
  const y1 = a.cy + SPREAD;
  const sx = SPACING_X_MIN + Math.floor(u(a.id, 'sx') * SPACING_X_SPAN);
  const sy = SPACING_Y_MIN + Math.floor(u(a.id, 'sy') * SPACING_Y_SPAN);
  const offX = Math.floor(u(a.id, 'ox') * sx);
  const offY = Math.floor(u(a.id, 'oy') * sy);
  const vertLanes: number[] = [];
  for (let X = x0 + offX; X <= x1; X += sx) vertLanes.push(X);
  const horizLanes: number[] = [];
  for (let Y = y0 + offY; Y <= y1; Y += sy) horizLanes.push(Y);

  // Streets: runs of in-area land on each lane line.
  const streets: RoadEdge[] = [];
  const streetPts: number[] = [];
  const keptV = new Map<number, Set<number>>();
  const keptH = new Map<number, Set<number>>();
  for (const X of vertLanes) {
    const kept = new Set<number>();
    keptV.set(X, kept);
    streets.push(...laneEdges(w, a, p.nodeId, false, X, y0, y1, kept, streetPts));
  }
  for (const Y of horizLanes) {
    const kept = new Set<number>();
    keptH.set(Y, kept);
    streets.push(...laneEdges(w, a, p.nodeId, true, Y, x0, x1, kept, streetPts));
  }
  if (streets.length === 0) return EMPTY;

  // One lane from the grid's closest street point to the settlement's edge, if it is near enough.
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < streetPts.length; i += 2) {
    const d = Math.hypot(streetPts[i] - node.x, streetPts[i + 1] - node.y);
    if (d > node.radius && d < bestD) { bestD = d; best = i; }
  }
  if (best >= 0 && bestD - node.radius <= CONNECT_TILES) {
    const sxp = streetPts[best];
    const syp = streetPts[best + 1];
    const k = node.radius / bestD;
    const ex = Math.round(node.x + (sxp - node.x) * k);
    const ey = Math.round(node.y + (syp - node.y) * k);
    streets.push({ a: p.nodeId, b: p.nodeId, cls: 'lane', pts: Int32Array.from([sxp, syp, ex, ey]) });
  }

  // Lots: candidate lots along each lane's spans, both sides; rejected if they break a rule.
  const regions = w.spec.regions;
  const chunkRange = (lo: number, hi: number, n: number): number[] => {
    const out: number[] = [];
    for (let c = Math.max(0, Math.floor(lo / CHUNK)); c <= Math.min(n * 2 - 1, Math.floor(hi / CHUNK)); c++) out.push(c);
    return out;
  };
  const landmarks: Lot[] = [];
  for (const cx of chunkRange(x0, x1, regions)) {
    for (const cy of chunkRange(y0, y1, regions)) landmarks.push(...landmarkLots(w, cx, cy));
  }
  const sites = siteRects(w, SITE_PACKS).map((s) => s.rect);
  const lots: Lot[] = [];
  const gx = Math.floor(a.id / 65536);
  const gy = a.id % 65536;
  let candidate = 0;

  const accepted = (b: Box): boolean => {
    // Corners, edge midpoints and centre: in the area, on land, inside the Fence.
    const mx = Math.round((b.x0 + b.x1) / 2);
    const my = Math.round((b.y0 + b.y1) / 2);
    for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1], [mx, b.y0], [mx, b.y1], [b.x0, my], [b.x1, my], [mx, my]]) {
      if (placeAt(w, x, y).id !== a.id) return false;
      if (!insideFence(w.spec, x, y)) return false;
      if (!isLandTile(w, x, y)) return false;
    }
    if (roadNear(w, b, ROAD_CLEAR)) return false;
    // A settlement fills its whole square (city lots and streets reach the corners), so keep clear of the square.
    for (const n of nodesInRect(w, b.x0 - SETTLE_CLEAR, b.y0 - SETTLE_CLEAR, b.x1 + SETTLE_CLEAR, b.y1 + SETTLE_CLEAR)) {
      const r = n.radius + SETTLE_CLEAR;
      if (b.x0 <= n.x + r && b.x1 >= n.x - r && b.y0 <= n.y + r && b.y1 >= n.y - r) return false;
    }
    for (const s of sites) if (boxesOverlap(b, { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, SITE_CLEAR)) return false;
    for (const l of landmarks) if (boxesOverlap(b, { x0: l.x, y0: l.y, x1: l.x + l.w - 1, y1: l.y + l.h - 1 }, 0)) return false;
    for (const l of lots) if (boxesOverlap(b, { x0: l.x, y0: l.y, x1: l.x + l.w - 1, y1: l.y + l.h - 1 }, 0)) return false;
    return true;
  };

  const addLot = (b: Box, door: Lot['door']): void => {
    if (lots.length >= MAX_LOTS) return;
    const k = lots.length;
    const lot: Lot = {
      id: 0x40000000 + ((gx & 0x3ff) << 18) + ((gy & 0x3ff) << 8) + k,
      x: b.x0,
      y: b.y0,
      w: b.x1 - b.x0 + 1,
      h: b.y1 - b.y0 + 1,
      zone: zoneFor(k),
      door,
      seed: mixSeed(w.spec.seed, a.id, k),
      landmark: null,
      style: districtStyleFor(w.spec.seed, p.nodeId, node.kind, 1),
    };
    lot.arch = archetypeForLot(lot).id;
    lots.push(lot);
  };

  // Lots along a lane are cut from the spans between the lanes that cross it, so they never touch another lane.
  const fill = (horizontal: boolean, fixed: number, kept: Set<number>, crossings: number[], lo: number, hi: number): void => {
    for (const [s, e] of spans(crossings, lo, hi)) {
      let pos = s;
      while (pos + LOT_W_MIN - 1 <= e && lots.length < MAX_LOTS) {
        const width = Math.min(LOT_W_MIN + Math.floor(u(candidate, 'w') * LOT_W_SPAN), e - pos + 1);
        const depth = LOT_D_MIN + Math.floor(u(candidate, 'd') * LOT_D_SPAN);
        const along = pos + Math.floor(width / 2);
        candidate++;
        if (width >= LOT_W_MIN && keptAt(kept, along, lo)) {
          for (const side of [1, -1]) {
            const near = side > 0 ? fixed + LOT_BACK : fixed - LOT_BACK - depth + 1;
            const far = near + depth - 1;
            const box: Box = horizontal
              ? { x0: pos, y0: near, x1: pos + width - 1, y1: far }
              : { x0: near, y0: pos, x1: far, y1: pos + width - 1 };
            // Door faces the lane: a lot on the high side faces back (N or W), the low side forward (S or E).
            const door: Lot['door'] = horizontal ? (side > 0 ? 0 : 2) : (side > 0 ? 3 : 1);
            if (accepted(box)) addLot(box, door);
          }
        }
        pos += width + LOT_GAP;
      }
    }
  };

  for (const X of vertLanes) fill(false, X, keptV.get(X)!, horizLanes, y0, y1);
  for (const Y of horizLanes) fill(true, Y, keptH.get(Y)!, vertLanes, x0, x1);

  return { streets, lots };
}

/** Zone of the k-th lot: mostly housing, one in 12 a shop or hall, one in 20 a green. */
function zoneFor(k: number): Zone {
  if (k % 12 === 5) return 'com';
  if (k % 20 === 13) return 'park';
  return 'res';
}

/**
 * Suburb streets and lots overlapping chunk (cx, cy) (1024x1024 tiles), WORLD tile coordinates. Streets may cross the
 * chunk edge, and so may lots: materializeChunk paints every returned lot clipped to the chunk and lists it only in the
 * chunk holding its top-left tile, so the result must not depend on the chunk asked for (compute per area, then filter).
 * materializeChunk paints streets on GRASS/FOREST/HILL tiles only and paints lots unconditionally, so lots must already
 * be clear of roads, settlement circles, sites, landmark lots, the Fence and water (homesteads are placed after and avoid them).
 */
export function suburbsForChunk(w: MacroWorld, cx: number, cy: number): { streets: RoadEdge[]; lots: Lot[] } {
  const x0 = cx * CHUNK;
  const y0 = cy * CHUNK;
  const x1 = x0 + CHUNK - 1;
  const y1 = y0 + CHUNK - 1;
  const streets: RoadEdge[] = [];
  const lots: Lot[] = [];
  for (const a of worldAreas(w)) {
    const dx = Math.max(x0 - a.cx, 0, a.cx - x1);
    const dy = Math.max(y0 - a.cy, 0, a.cy - y1);
    if (dx * dx + dy * dy > SEARCH_TILES * SEARCH_TILES) continue;
    const layout = suburbLayout(w, a);
    for (const e of layout.streets) {
      const p = e.pts;
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (let i = 0; i < p.length; i += 2) {
        minx = Math.min(minx, p[i]); maxx = Math.max(maxx, p[i]);
        miny = Math.min(miny, p[i + 1]); maxy = Math.max(maxy, p[i + 1]);
      }
      if (maxx >= x0 && minx <= x1 && maxy >= y0 && miny <= y1) streets.push(e);
    }
    for (const l of layout.lots) {
      if (l.x + l.w - 1 >= x0 && l.x <= x1 && l.y + l.h - 1 >= y0 && l.y <= y1) lots.push(l);
    }
  }
  return { streets, lots };
}
