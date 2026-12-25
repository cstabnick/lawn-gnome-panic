// Soft region borders. regionAt() stays the hard, exact answer for quests, districts, saves, traffic and the map; this
// module is for looks only (the scatter and the ground colour). Inside a feather band either side of a border, a seeded
// per-spot hash picks which of the two regions' look wins, and the chance moves linearly across the band, so two
// regions meet in a ragged mix instead of a ruled line. Pure and deterministic: no Math.random, same answer in every
// browser and on the online host.
import { REGIONS, REGION_IDS, REGION_PRIORITY, REGION_CELL, regionAt, type RegionId } from '../worldBuild/levels';

/** Feather band, in metres, on EACH side of a border (so the mix is 2 x this wide). Tuning knob: change it here only. */
export const BLEND_BAND = 40;

export interface RegionBlend {
  /** The earlier of the pair in REGION_PRIORITY. Equals `b` (and w = 0) away from any border. */
  a: RegionId;
  /** The later of the pair. */
  b: RegionId;
  /** Share of `b`, 0..1: 0 at the far edge of a's side of the band, 0.5 on the border, 1 at the far edge of b's side. */
  w: number;
}

const PRI = new Map<RegionId, number>(REGION_PRIORITY.map((id, i) => [id, i]));
const BOX = Object.fromEntries(REGION_IDS.map((id) => {
  const xs = REGIONS[id].border.map((p) => p[0]), zs = REGIONS[id].border.map((p) => p[1]);
  return [id, [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]];
})) as Record<RegionId, number[]>;

// local on purpose: tests `l2 === 0` (not `l2 > 0`), so a NaN length gives NaN here, not 0 as core/math distToSeg does.
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Distance from (x, z) to the border of region id (to its edge, from either side). Exact within the band, a lower bound beyond it. */
export function borderDist(id: RegionId, x: number, z: number, reach = BLEND_BAND + REGION_CELL): number {
  const b = BOX[id];
  const outside = Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3]));
  // Inside the bounding box the edge may still be near; outside it by more than `reach` it cannot be.
  if (outside > reach) return outside;
  const poly = REGIONS[id].border;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    best = Math.min(best, segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]));
  }
  return best;
}

/** Per 16 m cell: the regions whose edge comes within the band of the cell (null = fewer than two, the fast path). */
const cellCache = new Map<number, RegionId[] | null>();
function candidates(x: number, z: number): RegionId[] | null {
  const ci = Math.floor(x / REGION_CELL), cj = Math.floor(z / REGION_CELL);
  const key = ci * 100003 + cj;
  let hit = cellCache.get(key);
  if (hit === undefined) {
    const cx = (ci + 0.5) * REGION_CELL, cz = (cj + 0.5) * REGION_CELL;
    const reach = BLEND_BAND + REGION_CELL;
    const list = REGION_IDS.filter((id) => borderDist(id, cx, cz, reach) <= reach);
    hit = list.length > 1 ? list : null;
    cellCache.set(key, hit);
  }
  return hit;
}

/** Cheap, conservative test: could (x, z) be inside a feather band? False means the plain region is the whole answer. */
export function nearBorder(x: number, z: number): boolean {
  return candidates(x, z) !== null;
}

/** Deterministic 0..1 hash of a spot (quarter-metre grid), salted so different uses do not correlate. */
export function spotHash(x: number, z: number, salt = 0): number {
  let h = Math.imul(Math.floor(x * 4) | 0, 73856093) ^ Math.imul(Math.floor(z * 4) | 0, 19349663) ^ Math.imul(salt | 0, 83492791);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const plain = (id: RegionId): RegionBlend => ({ a: id, b: id, w: 0 });

/**
 * The two regions mixed at (x, z) and the share of the later one. Symmetric: the same pair and weight come back from
 * either side of a border. Farther than BLEND_BAND from every other region it is just the plain region.
 */
export function regionBlendAt(x: number, z: number): RegionBlend {
  const here = regionAt(x, z);
  const list = candidates(x, z);
  if (!list) return plain(here);
  let other: RegionId | null = null;
  let dist = BLEND_BAND;
  for (const id of list) {
    if (id === here) continue;
    const d = borderDist(id, x, z);
    if (d <= dist) { dist = d; other = id; }
  }
  if (other === null) return plain(here);
  const hereIsA = PRI.get(here)! < PRI.get(other)!;
  // Signed distance into b: negative on a's side, positive on b's.
  const s = hereIsA ? -dist : dist;
  return {
    a: hereIsA ? here : other,
    b: hereIsA ? other : here,
    w: Math.max(0, Math.min(1, 0.5 + s / (2 * BLEND_BAND))),
  };
}

/** The region whose look wins at (x, z): the blend's a or b, picked by the spot's hash. For looks only. */
export function blendedRegionAt(x: number, z: number, salt = 0): RegionId {
  const r = regionBlendAt(x, z);
  if (r.a === r.b) return r.a;
  return spotHash(x, z, salt) < r.w ? r.b : r.a;
}
