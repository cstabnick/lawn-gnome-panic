// Land use (world revamp 2): what people made of each named area outside the settlements. A pure function of the world
// and a WORLD tile, cached per area: 'wild' (forest, meadow, heath: the area's own nature kind), 'farmland' (a patchwork
// of fields with hedgerows and tracks), 'pasture' (open grazing behind walls), 'golf' (links: fairways, greens, bunkers,
// a pond), 'suburb' (lanes and houses spreading out of a town or city), 'allotments' (small plots), 'common' (a mown
// green). Picks use stablePick, so adding a use later only moves the areas it wins.
// Used by the chunk materializer (tiles, lots), the nature and land-prop views, the terrain colours and the wayfinder.
import { areaAt, nearestSettlement, type AreaInfo } from './areas';
import { shapedField } from './shape';
import { stablePick, stableUnit } from './stablePick';
import type { MacroWorld } from './types';

export type LandUse = 'wild' | 'farmland' | 'pasture' | 'golf' | 'suburb' | 'allotments' | 'common';
export const LAND_USES: readonly LandUse[] = ['wild', 'farmland', 'pasture', 'golf', 'suburb', 'allotments', 'common'];

export interface PlaceInfo extends AreaInfo {
  use: LandUse;
  /** For 'suburb' (and other uses next to a settlement): the settlement node it belongs to, else -1. */
  nodeId: number;
}

/** Second word of an area name by use (the first word is the area's own). 'wild' keeps the nature name. */
export const USE_NOUNS: Record<Exclude<LandUse, 'wild'>, readonly string[]> = {
  farmland: ['Fields', 'Acres'],
  pasture: ['Downs', 'Pasture'],
  golf: ['Links', 'Golf Club'],
  suburb: ['Gardens', 'Villas'],
  allotments: ['Allotments', 'Plots'],
  common: ['Common', 'Green'],
};

/** How far (metres, from the settlement's edge) a town's or city's suburbs and greens can reach. */
export const SPRAWL_M = 1100;
/** How far (metres) a hamlet's farmland ring reaches. */
export const HAMLET_FARM_M = 900;

type W = { id: LandUse; weight: number };

const cache = new WeakMap<MacroWorld, Map<number, PlaceInfo>>();

function choose(seed: number, key: number, table: W[]): LandUse {
  return (stablePick(seed ^ 0x1a2d, key, table) ?? { id: 'wild' as LandUse }).id;
}

/** Land use of one area (by its seed point). Cached per (world, area id). */
export function placeOfArea(w: MacroWorld, a: AreaInfo): PlaceInfo {
  let m = cache.get(w);
  if (!m) { m = new Map(); cache.set(w, m); }
  const hit = m.get(a.id);
  if (hit) return hit;
  const seed = w.spec.seed;
  const f = shapedField(w.spec, a.cx, a.cy);
  const near = nearestSettlement(w, a.cx, a.cy);
  let use: LandUse = 'wild';
  let nodeId = -1;
  if (f.elev < f.waterLevel + 0.03 || f.elev > 0.79) {
    use = 'wild';
  } else if (near && (near.kind === 'town' || near.kind === 'city' || near.kind === 'industrial') && near.distM < SPRAWL_M) {
    use = choose(seed, a.id, [
      { id: 'suburb', weight: near.kind === 'industrial' ? 0.35 : 0.6 }, { id: 'allotments', weight: 0.12 },
      { id: 'common', weight: 0.1 }, { id: 'golf', weight: near.kind === 'city' ? 0.1 : 0.05 }, { id: 'farmland', weight: 0.15 },
    ]);
    nodeId = near.nodeId;
  } else if (near && near.distM < HAMLET_FARM_M) {
    use = choose(seed, a.id, [{ id: 'farmland', weight: 0.7 }, { id: 'pasture', weight: 0.2 }, { id: 'allotments', weight: 0.05 }, { id: 'wild', weight: 0.15 }]);
    nodeId = near.nodeId;
  } else if (f.elev > 0.65) {
    use = choose(seed, a.id, [{ id: 'pasture', weight: 0.35 }, { id: 'wild', weight: 0.65 }]);
  } else if (f.moisture > 0.58) {
    use = choose(seed, a.id, [{ id: 'wild', weight: 0.85 }, { id: 'farmland', weight: 0.15 }]);
  } else {
    use = choose(seed, a.id, [
      { id: 'farmland', weight: 0.38 }, { id: 'pasture', weight: 0.12 }, { id: 'golf', weight: 0.03 },
      { id: 'common', weight: 0.03 }, { id: 'wild', weight: 0.44 },
    ]);
  }
  let name = a.name;
  if (use !== 'wild') {
    const word = a.name.split(' ')[0];
    const nouns = USE_NOUNS[use];
    name = `${word} ${nouns[Math.floor(stableUnit(seed, a.id, 'noun') * nouns.length) % nouns.length]}`;
  }
  const out: PlaceInfo = { ...a, use, nodeId, name };
  m.set(a.id, out);
  return out;
}

/** Area and land use at WORLD tile (wx, wy). About as cheap as areaAt after the first call per area. */
export function placeAt(w: MacroWorld, wx: number, wy: number): PlaceInfo {
  return placeOfArea(w, areaAt(w.spec.seed, wx, wy));
}

// ---- Fields ----------------------------------------------------------------------------------------------------

export type Crop = 'wheat' | 'barley' | 'cabbage' | 'pumpkin' | 'carrot' | 'radish' | 'sunflower' | 'fallow' | 'hay';
export const CROPS: readonly Crop[] = ['wheat', 'barley', 'cabbage', 'pumpkin', 'carrot', 'radish', 'sunflower', 'fallow', 'hay'];
const CROP_WEIGHTS: W[] | { id: Crop; weight: number }[] = [
  { id: 'wheat', weight: 3 }, { id: 'barley', weight: 2 }, { id: 'cabbage', weight: 1 }, { id: 'pumpkin', weight: 0.7 },
  { id: 'carrot', weight: 0.8 }, { id: 'radish', weight: 0.5 }, { id: 'sunflower', weight: 0.6 }, { id: 'fallow', weight: 1 },
  { id: 'hay', weight: 1.5 },
];

/** Crop of one field: a stable pick, memoised (a direct-mapped cache; fieldAt runs per tile in the materializer). */
const cropKeys = new Float64Array(4096).fill(-1);
const cropVals: Crop[] = new Array<Crop>(4096).fill('wheat');
function cropOf(s: number, id: number): Crop {
  const key = s * 4294967296 + id;
  const slot = (id ^ (id >>> 12) ^ s) & 4095;
  if (cropKeys[slot] === key) return cropVals[slot];
  const c = (stablePick(s, id, CROP_WEIGHTS as { id: Crop; weight: number }[])?.id ?? 'wheat') as Crop;
  cropKeys[slot] = key;
  cropVals[slot] = c;
  return c;
}

/** Field edge kind of a tile: 0 inside a field, 1 hedgerow (with gaps), 2 farm track, 3 a field boundary with no hedge. */
export type FieldEdge = 0 | 1 | 2 | 3;

export interface FieldCell {
  /** Stable id of the field (same for every tile of it). */
  id: number;
  crop: Crop;
  edge: FieldEdge;
  /** Crop rows run along x (true) or along y (false). */
  rowsAlongX: boolean;
}

/** Field grid sizes in tiles: farmland fields and allotment plots. */
export const FIELD_TILES = 44;
export const PLOT_TILES = 10;

function h32(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return h >>> 0;
}

/**
 * The field holding WORLD tile (wx, wy) on a brick-pattern grid of `size`-tile cells (FIELD_TILES for farmland,
 * PLOT_TILES for allotments). Each cell is split once into two fields along a hashed line. Row boundaries are tracks
 * or hedges per row; column boundaries are hedges with a gap every 9 tiles; the split line is a hedge half the time.
 * Pure function of (seed, wx, wy, size).
 */
export function fieldAt(seed: number, wx: number, wy: number, size = FIELD_TILES): FieldCell {
  const s = (seed ^ 0xf1e1d) >>> 0;
  const ry = Math.floor(wy / size);
  const off = h32(ry, 7, s) % size;
  const rx = Math.floor((wx + off) / size);
  const lx = wx + off - rx * size;
  const ly = wy - ry * size;
  const hc = h32(rx, ry, s);
  const splitX = (hc & 1) === 0;
  const at = Math.floor(size * (0.35 + ((hc >>> 1) & 255) / 255 * 0.3));
  const half = splitX ? (lx < at ? 0 : 1) : (ly < at ? 0 : 1);
  const id = ((rx * 92821) ^ (ry * 68917) ^ (half * 7919)) >>> 0;
  let edge: FieldEdge = 0;
  if (ly === 0) edge = (h32(ry, 3, s) & 1) === 0 ? 2 : 1;
  else if (lx === 0) edge = wy % 9 === 4 ? 3 : 1;
  else if ((splitX ? lx : ly) === at) edge = ((hc >>> 9) & 1) === 0 ? 1 : 3;
  return { id, crop: cropOf(s, id), edge, rowsAlongX: ((hc >>> 10) & 1) === 0 };
}

// ---- Golf ------------------------------------------------------------------------------------------------------

export type GolfPart = 'rough' | 'fairway' | 'green' | 'tee' | 'bunker' | 'pond';

export interface GolfHole {
  tee: { x: number; y: number };
  green: { x: number; y: number };
  /** Bunker centres beside the green. */
  bunkers: { x: number; y: number }[];
}

export interface GolfCourse { holes: GolfHole[]; pond: { x: number; y: number; r: number } }

/** Tile radii of the course features. */
export const GOLF = { fairwayR: 9, greenR: 6, teeR: 2, bunkerR: 2.5 } as const;

const golfCache = new Map<string, GolfCourse>();

/** Six holes laid round the area's seed point (WORLD tiles), each tee 60..110 tiles from its green (clip to the area when stamping). Pure in (seed, area). */
export function golfCourse(seed: number, a: AreaInfo): GolfCourse {
  const key = `${seed}:${a.id}`;
  const hit = golfCache.get(key);
  if (hit) return hit;
  const holes: GolfHole[] = [];
  const u = (k: number): number => stableUnit(seed ^ 0x9017, a.id, 'g' + k);
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + u(k) * 0.6;
    const r0 = 10 + u(k + 10) * 15;
    const len = 60 + u(k + 20) * 50;
    const tee = { x: Math.round(a.cx + Math.cos(ang) * r0), y: Math.round(a.cy + Math.sin(ang) * r0) };
    const turn = ang + (u(k + 30) - 0.5) * 0.5;
    const green = { x: Math.round(tee.x + Math.cos(turn) * len), y: Math.round(tee.y + Math.sin(turn) * len) };
    const side = turn + Math.PI / 2;
    const bunkers = [
      { x: Math.round(green.x + Math.cos(side) * 9), y: Math.round(green.y + Math.sin(side) * 9) },
      { x: Math.round(green.x - Math.cos(turn) * 10 - Math.cos(side) * 6), y: Math.round(green.y - Math.sin(turn) * 10 - Math.sin(side) * 6) },
    ];
    holes.push({ tee, green, bunkers });
  }
  const pa = u(40) * Math.PI * 2;
  const course: GolfCourse = { holes, pond: { x: Math.round(a.cx + Math.cos(pa) * 60), y: Math.round(a.cy + Math.sin(pa) * 60), r: 10 } };
  golfCache.set(key, course);
  if (golfCache.size > 256) golfCache.delete(golfCache.keys().next().value as string);
  return course;
}

function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  const qx = ax + dx * t - px, qy = ay + dy * t - py;
  return qx * qx + qy * qy;
}

/** Which part of golf course `c` WORLD tile (wx, wy) is (greens and bunkers over fairways over rough). */
export function golfPartAt(c: GolfCourse, wx: number, wy: number): GolfPart {
  const d2 = (p: { x: number; y: number }): number => (wx - p.x) * (wx - p.x) + (wy - p.y) * (wy - p.y);
  if (d2(c.pond) <= c.pond.r * c.pond.r) return 'pond';
  let fair = false;
  for (const h of c.holes) {
    if (h.bunkers.some((b) => d2(b) <= GOLF.bunkerR * GOLF.bunkerR)) return 'bunker';
    if (d2(h.green) <= GOLF.greenR * GOLF.greenR) return 'green';
    if (d2(h.tee) <= GOLF.teeR * GOLF.teeR) return 'tee';
    if (!fair && segDist2(wx, wy, h.tee.x, h.tee.y, h.green.x, h.green.y) <= GOLF.fairwayR * GOLF.fairwayR) fair = true;
  }
  return fair ? 'fairway' : 'rough';
}
