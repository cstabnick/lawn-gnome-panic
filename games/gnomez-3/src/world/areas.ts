// Named wild areas (world revamp): the land outside settlements is cut into large cells (Voronoi round seed points),
// each with a kind (pinewood, orchard, meadow, ...) and a gnome name, so the player can tell where they are.
// Pure and deterministic from (seed, world tile). Used by the nature view (tree mix) and the wayfinder HUD.
import type { MacroWorld, SettlementKind, SettlementNode } from './types';
import { hash2, mixSeed } from './rng';
import { stablePick, type Weighted } from './stablePick';
import { nodesInRect } from './spatial';

export type AreaKind = 'pinewood' | 'birch-grove' | 'oak-wood' | 'orchard' | 'meadow' | 'heath' | 'deadwood' | 'mushroom-glade' | 'rocky';
export const AREA_KINDS: readonly AreaKind[] = ['pinewood', 'birch-grove', 'oak-wood', 'orchard', 'meadow', 'heath', 'deadwood', 'mushroom-glade', 'rocky'];

export interface AreaInfo {
  /** Stable id of the area cell (same for every tile in it). */
  id: number;
  kind: AreaKind;
  /** Gnome name, e.g. "Thimble Pines". */
  name: string;
  /** The area's seed point, WORLD tiles. */
  cx: number;
  cy: number;
}

/** Mean spacing of area seed points, WORLD tiles (2 m each): about 400 m. */
export const AREA_CELL_TILES = 200;

const KIND_WEIGHTS: readonly (Weighted & { id: AreaKind })[] = [
  { id: 'pinewood', weight: 3 }, { id: 'birch-grove', weight: 2 }, { id: 'oak-wood', weight: 3 },
  { id: 'orchard', weight: 1 }, { id: 'meadow', weight: 2 }, { id: 'heath', weight: 1.5 },
  { id: 'deadwood', weight: 1 }, { id: 'mushroom-glade', weight: 0.7 }, { id: 'rocky', weight: 1 },
];

const WORDS = ['Thimble', 'Kettle', 'Bucket', 'Twine', 'Peg', 'Button', 'Ladle', 'Sorrel', 'Cobble', 'Nettle',
  'Wick', 'Spindle', 'Crock', 'Mallow', 'Bramble', 'Pipkin', 'Tallow', 'Hob', 'Dibber', 'Trug'];

const NOUNS: Record<AreaKind, readonly string[]> = {
  'pinewood': ['Pines', 'Pinewood'],
  'birch-grove': ['Birches', 'Silverwood'],
  'oak-wood': ['Oaks', 'Oakhanger'],
  'orchard': ['Orchard', 'Apple Rows'],
  'meadow': ['Meadow', 'Lea'],
  'heath': ['Heath', 'Furze'],
  'deadwood': ['Greywood', 'Deadwood'],
  'mushroom-glade': ['Toadstools', 'Capfield'],
  'rocky': ['Stones', 'Crags'],
};

const WORD_CANDS: readonly Weighted[] = WORDS.map((id) => ({ id }));
const NOUN_CANDS = {} as Record<AreaKind, readonly Weighted[]>;
for (const k of AREA_KINDS) NOUN_CANDS[k] = NOUNS[k].map((id) => ({ id }));

/** Warp amplitude of the border noise, WORLD tiles. */
const WARP_TILES = 30;
/** Lattice spacing of the border noise, WORLD tiles. */
const WARP_CELL = 64;

/** Smooth value noise in [-1, 1] at a world tile, from hashed lattice values. */
function warpNoise(x: number, y: number, salt: number): number {
  const fx = x / WARP_CELL;
  const fy = y / WARP_CELL;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(ix, iy, salt);
  const b = hash2(ix + 1, iy, salt);
  const c = hash2(ix, iy + 1, salt);
  const d = hash2(ix + 1, iy + 1, salt);
  const top = a + (b - a) * sx;
  const bot = c + (d - c) * sx;
  return (top + (bot - top) * sy) * 2 - 1;
}

interface SeedSet { salt: number; saltX: number; saltY: number; warpX: number; warpY: number; cells: Map<number, AreaInfo> }
const seedSets = new Map<number, SeedSet>();
const MAX_CELLS = 50000;

function seedSetOf(seed: number): SeedSet {
  let set = seedSets.get(seed);
  if (!set) {
    set = {
      salt: mixSeed(seed, 0xa7ea),
      saltX: mixSeed(seed, 0xa7ea, 1),
      saltY: mixSeed(seed, 0xa7ea, 2),
      warpX: mixSeed(seed, 0x3a),
      warpY: mixSeed(seed, 0x3b),
      cells: new Map(),
    };
    seedSets.set(seed, set);
  }
  return set;
}

function cellKey(gx: number, gy: number): number {
  return (gx + 0x8000) * 0x10000 + (gy + 0x8000);
}

/** The area whose seed point sits in grid cell (gx, gy). Cached per seed: the same answer every call. */
function areaOfGridCell(seed: number, gx: number, gy: number): AreaInfo {
  const set = seedSetOf(seed);
  const key = cellKey(gx, gy);
  const hit = set.cells.get(key);
  if (hit) return hit;
  if (set.cells.size > MAX_CELLS) set.cells.clear();
  const cx = Math.round((gx + hash2(gx, gy, set.saltX)) * AREA_CELL_TILES);
  const cy = Math.round((gy + hash2(gx, gy, set.saltY)) * AREA_CELL_TILES);
  const pickKey = mixSeed(set.salt, gx, gy);
  const kind = (stablePick(seed, pickKey, KIND_WEIGHTS) ?? KIND_WEIGHTS[0]).id;
  const word = stablePick(seed, mixSeed(pickKey, 1), WORD_CANDS)?.id ?? WORDS[0];
  const noun = stablePick(seed, mixSeed(pickKey, 2), NOUN_CANDS[kind])?.id ?? NOUNS[kind][0];
  const info: AreaInfo = { id: (gx * 65536 + gy) >>> 0, kind, name: `${word} ${noun}`, cx, cy };
  set.cells.set(key, info);
  return info;
}

/** The area holding WORLD tile (wx, wy). */
export function areaAt(seed: number, wx: number, wy: number): AreaInfo {
  const set = seedSetOf(seed);
  // Warp the lookup point so the borders wobble instead of running straight.
  const px = wx + WARP_TILES * warpNoise(wx, wy, set.warpX);
  const py = wy + WARP_TILES * warpNoise(wx, wy, set.warpY);
  const gx0 = Math.floor(px / AREA_CELL_TILES);
  const gy0 = Math.floor(py / AREA_CELL_TILES);
  let best: AreaInfo | null = null;
  let bestD = Infinity;
  for (let gy = gy0 - 1; gy <= gy0 + 1; gy++) {
    for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
      const a = areaOfGridCell(seed, gx, gy);
      const d = (a.cx - px) * (a.cx - px) + (a.cy - py) * (a.cy - py);
      if (d < bestD) { bestD = d; best = a; }
    }
  }
  return best as AreaInfo;
}

export type Bearing = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
const BEARINGS: readonly Bearing[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** Largest settlement radius in the world (tiles), for the search stop rule. */
function maxNodeRadius(nodes: readonly SettlementNode[]): number {
  let m = 0;
  for (const n of nodes) if (n.radius > m) m = n.radius;
  return m;
}

/** Nearest settlement node to WORLD tile (wx, wy): its kind, distance in metres from its edge (0 inside) and compass bearing (N = -y). */
export function nearestSettlement(world: MacroWorld, wx: number, wy: number): { nodeId: number; kind: SettlementKind; distM: number; bearing: Bearing } | null {
  if (world.nodes.length === 0) return null;
  const maxR = maxNodeRadius(world.nodes);
  let best: SettlementNode | null = null;
  let bestGap = Infinity;
  const consider = (n: SettlementNode) => {
    const gap = Math.max(0, Math.hypot(n.x - wx, n.y - wy) - n.radius);
    if (gap < bestGap || (gap === bestGap && best !== null && n.id < best.id)) { best = n; bestGap = gap; }
  };
  for (const r of [512, 1024, 2048]) {
    for (const n of nodesInRect(world, wx - r, wy - r, wx + r, wy + r)) consider(n);
    // Anything outside this square is at least r - maxR away (gap), so a closer answer cannot be out there.
    if (best !== null && bestGap <= r - maxR) break;
  }
  if (best === null || bestGap > 2048 - maxR) {
    // Far from everything (or every node was outside the square): search all nodes.
    for (const n of world.nodes) consider(n);
  }
  const n = best as SettlementNode | null;
  if (!n) return null;
  const east = n.x - wx;
  const north = wy - n.y; // N = -y
  // atan2(east, north): 0 = N, +90 = E. Eight sectors of 45 degrees.
  const deg = Math.atan2(east, north) * 180 / Math.PI;
  const sector = ((Math.round(deg / 45) % 8) + 8) % 8;
  return { nodeId: n.id, kind: n.kind, distM: bestGap * 2, bearing: BEARINGS[sector] };
}
