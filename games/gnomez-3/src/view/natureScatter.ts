// Pure scatter for the nature view: which tiles of one 32x32 world-aligned cell get a tree or a prop.
// Deterministic from world tile coords, so a cell rebuilt later (or after the window shifts) is identical.
// The species and the prop mix come from the wild area the tile is in (world/areas.ts): a pinewood has pines,
// a birch grove birches, an orchard rows of fruit trees, a meadow flowers and only a few trees.
import { T } from '../world/tiles';
import { areaAt, type AreaKind } from '../world/areas';

/** Cell edge in tiles (64 m). */
export const CELL_TILES = 32;
/** Window edge in tiles (must match the kernel window, REGION_SIZE in world/tiles.ts). */
export const WINDOW_TILES = 2048;

/** Distance bands from the camera, metres. sig 0 <150, 1 150-250, 2 250-350, 3 350-600. */
export const BAND_EDGES_M = [150, 250, 350] as const;
/** Keep probability per band (thinning with distance). */
export const KEEP_BY_SIG: readonly number[] = [1, 0.5, 0.5, 0.25];

export const TREE_PREFABS: readonly string[] = ['broadleaf-tree', 'layered-pine-tree', 'city-round-tree'];
export const BUSH_PREFABS: readonly string[] = ['round-bush', 'fern-clump', 'garden-rock'];
export const SWAMP_PREFABS: readonly string[] = ['reed-clump', 'tree-stump'];

/** Per wild-area look (at most 6 prefab ids each, one instanced mesh per cell and id). */
export interface AreaNature {
  /** Tree species for this area (picked per tile). */
  trees: readonly string[];
  /** Multiplier on the forest tree chance (0.35 * forestKeep): meadows and orchards open the forest up. */
  forestKeep: number;
  /** Chance of a tree on a grass, hill or park tile (orchards: see the row rule in scatterCell). */
  grassTree: number;
  /** Prop species (flowers, ferns, rocks, mushrooms, logs), picked per tile. */
  props: readonly string[];
  /** Chance of a prop on a grass, hill or park tile, near bands only. */
  propChance: number;
}

export const AREA_NATURE: Record<AreaKind, AreaNature> = {
  'pinewood': { trees: ['layered-pine-tree', 'cone-pine', 'island-pine'], forestKeep: 1, grassTree: 0.02, props: ['fern-clump', 'garden-rock'], propChance: 0.02 },
  'birch-grove': { trees: ['birch-tree', 'birch-tree', 'broadleaf-tree'], forestKeep: 1, grassTree: 0.02, props: ['fern-clump', 'wildflower-clump'], propChance: 0.03 },
  'oak-wood': { trees: ['giant-oak', 'croft-oak-0', 'croft-oak-1', 'croft-oak-2'], forestKeep: 1, grassTree: 0.02, props: ['wildflower-clump', 'fern-clump'], propChance: 0.02 },
  'orchard': { trees: ['croft-apple-tree', 'pear-tree'], forestKeep: 0.3, grassTree: 0, props: ['wildflower-clump'], propChance: 0.01 },
  'meadow': { trees: ['city-round-tree'], forestKeep: 0.25, grassTree: 0.004, props: ['wildflower-clump', 'wildflower-patch', 'giant-flower'], propChance: 0.12 },
  'heath': { trees: ['cone-pine'], forestKeep: 0.6, grassTree: 0.005, props: ['fern-clump', 'garden-rock', 'marram-grass'], propChance: 0.08 },
  'deadwood': { trees: ['grey-dead-tree'], forestKeep: 1, grassTree: 0.02, props: ['tree-stump', 'fallen-log'], propChance: 0.03 },
  'mushroom-glade': { trees: ['broadleaf-tree'], forestKeep: 1, grassTree: 0.01, props: ['capwood-toadstool-cluster', 'capwood-toadstool-squat'], propChance: 0.06 },
  'rocky': { trees: ['layered-pine-tree'], forestKeep: 1, grassTree: 0.01, props: ['garden-rock', 'stone-chunk'], propChance: 0.1 },
};

/** Every tree prefab id a cell can hold (the nature view scales these to a fixed height). */
export const ALL_TREE_PREFABS: ReadonlySet<string> = (() => {
  const ids = new Set<string>(TREE_PREFABS);
  for (const kind of Object.keys(AREA_NATURE) as AreaKind[]) for (const id of AREA_NATURE[kind].trees) ids.add(id);
  return ids;
})();

export interface Placement {
  prefab: string;
  /** Scene-local metres (window-local tile * 2 plus in-tile jitter). Y is added by the caller. */
  x: number;
  z: number;
  /** Yaw in radians. */
  yaw: number;
  /** Per-copy scale factor, 0.8..1.4. */
  scale: number;
  tree: boolean;
}

/** Band signature of a cell from its centre distance to the camera (metres). */
export function bandSig(distM: number): number {
  if (distM < BAND_EDGES_M[0]) return 0;
  if (distM < BAND_EDGES_M[1]) return 1;
  if (distM < BAND_EDGES_M[2]) return 2;
  return 3;
}

/** Integer hash of (x, y, salt) to a uint32. Seeded by constants only. */
export function hashTile(x: number, y: number, salt: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((y | 0) + 0x165667b1, 0x85ebca6b) ^ Math.imul(salt | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

/** Hash mapped to [0, 1). */
export function unit(x: number, y: number, salt: number): number {
  return hashTile(x, y, salt) / 4294967296;
}

/**
 * Scatter for one cell. `cellX`/`cellY` are the cell's world-aligned index (world tile = cell*32 + k).
 * `originX`/`originY` are the window's world tile origin. `tile` is the window-local kernel tile plane
 * (index y*2048+x). `sig` is the cell's band signature (see bandSig). `seed` is the world seed (the wild areas).
 * Returns placements in scene metres.
 */
export function scatterCell(
  cellX: number, cellY: number, originX: number, originY: number, tile: Uint8Array, sig: number, seed = 0,
): Placement[] {
  const out: Placement[] = [];
  const keep = KEEP_BY_SIG[sig] ?? 0;
  const wantProps = sig <= 1;
  const x0 = cellX * CELL_TILES;
  const y0 = cellY * CELL_TILES;
  // One area for the whole cell when its corners and centre agree; otherwise each tile looks its own up.
  const uniform = cellArea(seed, x0, y0);
  for (let k = 0; k < CELL_TILES; k++) {
    for (let j = 0; j < CELL_TILES; j++) {
      const wx = x0 + j;
      const wy = y0 + k;
      const lx = wx - originX;
      const ly = wy - originY;
      if (lx < 0 || ly < 0 || lx >= WINDOW_TILES || ly >= WINDOW_TILES) continue;
      const t = tile[ly * WINDOW_TILES + lx];
      const roll = unit(wx, wy, 1);
      const kind = uniform ?? areaAt(seed, wx, wy).kind;
      const spec = AREA_NATURE[kind];
      let prefab: string | null = null;
      let tree = false;
      if (t === T.FOREST) {
        if (roll < 0.35 * spec.forestKeep) { prefab = pick(spec.trees, wx, wy); tree = true; }
      } else if (t === T.TREE) {
        // A TREE tile always holds a tree: walkers are blocked by it (collide.ts).
        prefab = pick(spec.trees, wx, wy); tree = true;
      } else if (t === T.GRASS || t === T.HILL || t === T.PARK) {
        if (kind === 'orchard') {
          // Orchard rows: a fruit tree on every fifth tile both ways, nothing else on the grass.
          if (mod5(wx) === 0 && mod5(wy) === 0) { prefab = pick(spec.trees, wx, wy); tree = true; }
        } else if (roll < spec.grassTree) {
          // Mostly a bush or rock (props, near bands only); a rare small tree in every band.
          prefab = pick(spec.trees, wx, wy); tree = true;
        } else if (wantProps && roll < spec.grassTree + spec.propChance && spec.props.length > 0) {
          prefab = pick(spec.props, wx, wy);
        }
      } else if (t === T.SWAMP) {
        if (wantProps && roll < 0.05) prefab = pick(SWAMP_PREFABS, wx, wy);
      }
      if (!prefab) continue;
      // Thinning: stable per tile, so a tree stays or goes as the band changes, never flickers.
      if (unit(wx, wy, 2) >= keep) continue;
      out.push({
        prefab,
        x: lx * 2 + 0.2 + 1.6 * unit(wx, wy, 3),
        z: ly * 2 + 0.2 + 1.6 * unit(wx, wy, 4),
        yaw: unit(wx, wy, 5) * Math.PI * 2,
        scale: 0.8 + 0.6 * unit(wx, wy, 6),
        tree,
      });
    }
  }
  return out;
}

/** The area kind shared by the cell's corners and centre, or undefined when they differ. */
function cellArea(seed: number, x0: number, y0: number): AreaKind | undefined {
  const xs = [x0, x0 + CELL_TILES - 1, x0 + CELL_TILES / 2];
  const ys = [y0, y0 + CELL_TILES - 1, y0 + CELL_TILES / 2];
  const first = areaAt(seed, xs[0], ys[0]).kind;
  for (const y of ys) for (const x of xs) if (areaAt(seed, x, y).kind !== first) return undefined;
  return first;
}

function mod5(v: number): number {
  return ((v % 5) + 5) % 5;
}

function pick(list: readonly string[], x: number, y: number): string {
  return list[Math.floor(unit(x, y, 7) * list.length) % list.length];
}
