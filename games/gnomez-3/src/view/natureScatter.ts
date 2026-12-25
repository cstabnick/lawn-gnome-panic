// Pure scatter for the nature view: which tiles of one 32x32 world-aligned cell get a tree or a prop.
// Deterministic from world tile coords, so a cell rebuilt later (or after the window shifts) is identical.
// The species and the prop mix come from the wild area the tile is in (world/areas.ts): a pinewood has pines,
// a birch grove birches, an orchard rows of fruit trees, a meadow flowers and only a few trees.
// With the macro world (world revamp 2), land use adds fields of crops in rows, hedgerows on field edges, and
// open pasture and golf rough with only the odd tree (world/landuse.ts).
import { T } from '../world/tiles';
import { areaAt, type AreaKind } from '../world/areas';
import { fieldAt, placeAt, FIELD_TILES, PLOT_TILES, type Crop, type LandUse } from '../world/landuse';
import type { MacroWorld } from '../world/types';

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

/** Crops grown in rows: one prefab per tile on every second row (the prefab list is picked per field). */
/** Wild area kinds that look wrong on kept land; made land uses oak-wood trees instead. */
const TAME_SWAP: ReadonlySet<string> = new Set(['deadwood', 'mushroom-glade', 'rocky', 'heath']);

export const ROW_CROP_PREFABS: Partial<Record<Crop, readonly string[]>> = {
  wheat: ['wheat-row'],
  barley: ['barley-row'],
  cabbage: ['crop-cabbage-0', 'crop-cabbage-1', 'crop-cabbage-2'],
  pumpkin: ['crop-pumpkin-0', 'crop-pumpkin-1', 'crop-pumpkin-2'],
  carrot: ['crop-carrot-0', 'crop-carrot-1', 'crop-carrot-2'],
  radish: ['crop-radish-0', 'crop-radish-1', 'crop-radish-2'],
};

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
  /** Per-copy scale factor, 0.8..1.4 (hedges and sunflowers are set by their own rule). */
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

/** Placement fields a land-use rule can set instead of the default jitter. */
type Override = Partial<Pick<Placement, 'x' | 'z' | 'yaw' | 'scale'>>;

/**
 * Scatter for one cell. `cellX`/`cellY` are the cell's world-aligned index (world tile = cell*32 + k).
 * `originX`/`originY` are the window's world tile origin. `tile` is the window-local kernel tile plane
 * (index y*2048+x). `sig` is the cell's band signature (see bandSig). `seed` is the world seed (the wild areas).
 * `world` (optional) adds land use: crops on FARM tiles, hedgerows on T.TREE field edges, open pasture and golf grass.
 * Returns placements in scene metres.
 */
export function scatterCell(
  cellX: number, cellY: number, originX: number, originY: number, tile: Uint8Array, sig: number, seed = 0,
  world?: MacroWorld,
): Placement[] {
  const out: Placement[] = [];
  const keep = KEEP_BY_SIG[sig] ?? 0;
  const wantProps = sig <= 1;
  const x0 = cellX * CELL_TILES;
  const y0 = cellY * CELL_TILES;
  // One area (and one land use) for the whole cell when its corners and centre agree; otherwise each tile looks its own up.
  const uniform = uniformOver(x0, y0, (x, y) => areaAt(seed, x, y).kind);
  const uniformUse = world ? uniformOver(x0, y0, (x, y) => placeAt(world, x, y).use) : undefined;
  const useAt = (wx: number, wy: number): LandUse | undefined => {
    if (!world) return undefined;
    return uniformUse ?? placeAt(world, wx, wy).use;
  };
  for (let k = 0; k < CELL_TILES; k++) {
    for (let j = 0; j < CELL_TILES; j++) {
      const wx = x0 + j;
      const wy = y0 + k;
      const lx = wx - originX;
      const ly = wy - originY;
      if (lx < 0 || ly < 0 || lx >= WINDOW_TILES || ly >= WINDOW_TILES) continue;
      const t = tile[ly * WINDOW_TILES + lx];
      const roll = unit(wx, wy, 1);
      const wildKind = uniform ?? areaAt(seed, wx, wy).kind;
      // Made land (fields, pasture, golf, commons, suburbs) is kept: no greywood, toadstools or crags there, plain oaks instead.
      const kind = world && TAME_SWAP.has(wildKind) && useAt(wx, wy) !== 'wild' ? 'oak-wood' : wildKind;
      const spec = AREA_NATURE[kind];
      let prefab: string | null = null;
      let tree = false;
      let over: Override = {};
      // Hedges near the camera are never thinned: a hedge is solid and must stay in view.
      let pinned = false;
      if (t === T.FOREST) {
        if (roll < 0.35 * spec.forestKeep) { prefab = pick(spec.trees, wx, wy); tree = true; }
      } else if (t === T.TREE) {
        const hedge = world !== undefined && useAt(wx, wy) === 'farmland' && fieldAt(world.spec.seed, wx, wy).edge === 1;
        if (hedge) {
          // A hedgerow on a field edge: a clipped hedge (2 m long, about 1.6 m tall), centred on its tile, along the edge.
          prefab = 'hedge-wall';
          pinned = sig <= 1;
          over = { x: lx * 2 + 1, z: ly * 2 + 1, yaw: hedgeYaw(world!.spec.seed, wx, wy), scale: 0.48 + 0.08 * unit(wx, wy, 6) };
        } else {
          // A TREE tile always holds a tree: walkers are blocked by it (collide.ts).
          prefab = pick(spec.trees, wx, wy); tree = true;
        }
      } else if (t === T.FARM && world) {
        const use = useAt(wx, wy);
        const f = fieldAt(world.spec.seed, wx, wy, use === 'allotments' ? PLOT_TILES : FIELD_TILES);
        if (wantProps) {
          const cropped = cropPrefab(f, wx, wy);
          prefab = cropped;
          if (cropped && f.crop in ROW_CROP_PREFABS) {
            // Crop rows: centred on the tile, along the row, so neighbouring rows line up.
            over = { x: lx * 2 + 1 + (unit(wx, wy, 3) - 0.5) * 0.3, z: ly * 2 + 1 + (unit(wx, wy, 4) - 0.5) * 0.3, yaw: f.rowsAlongX ? 0 : Math.PI / 2, scale: 0.9 + 0.2 * unit(wx, wy, 6) };
          } else if (cropped === 'giant-sunflower') {
            over = { scale: 0.35 * (0.8 + 0.6 * unit(wx, wy, 6)) };
          }
        }
      } else if (t === T.GRASS || t === T.HILL || t === T.PARK) {
        if (kind === 'orchard') {
          // Orchard rows: a fruit tree on every fifth tile both ways, nothing else on the grass.
          if (mod5(wx) === 0 && mod5(wy) === 0) { prefab = pick(spec.trees, wx, wy); tree = true; }
        } else {
          // Pasture and golf rough are open grass: a quarter of the usual tree chance.
          const use = t === T.GRASS ? useAt(wx, wy) : undefined;
          const openGrass = use === 'pasture' || use === 'golf';
          const treeChance = openGrass ? spec.grassTree / 4 : spec.grassTree;
          if (roll < treeChance) {
            // Mostly a bush or rock (props, near bands only); a rare small tree in every band.
            prefab = pick(spec.trees, wx, wy); tree = true;
          } else if (wantProps && roll < treeChance + spec.propChance && spec.props.length > 0) {
            prefab = pick(spec.props, wx, wy);
          }
        }
      } else if (t === T.SWAMP) {
        if (wantProps && roll < 0.05) prefab = pick(SWAMP_PREFABS, wx, wy);
      }
      if (!prefab) continue;
      // Thinning: stable per tile, so a tree stays or goes as the band changes, never flickers.
      if (!pinned && unit(wx, wy, 2) >= keep) continue;
      out.push({
        prefab,
        x: over.x ?? lx * 2 + 0.2 + 1.6 * unit(wx, wy, 3),
        z: over.z ?? ly * 2 + 0.2 + 1.6 * unit(wx, wy, 4),
        yaw: over.yaw ?? unit(wx, wy, 5) * Math.PI * 2,
        scale: over.scale ?? 0.8 + 0.6 * unit(wx, wy, 6),
        tree,
      });
    }
  }
  return out;
}

/** The crop prop on a farmland tile, or null (bare earth, or a tile between two crop rows). */
function cropPrefab(f: { id: number; crop: Crop; rowsAlongX: boolean }, wx: number, wy: number): string | null {
  const list = ROW_CROP_PREFABS[f.crop];
  if (list) {
    // Rows: every second row coordinate only. The growth stage of a root or cabbage is fixed per field.
    const row = f.rowsAlongX ? wy : wx;
    if ((row & 1) !== 0) return null;
    return list[hashTile(f.id, 0, 11) % list.length];
  }
  switch (f.crop) {
    case 'sunflower': return mod3(wx) === 0 && mod3(wy) === 0 ? 'giant-sunflower' : null;
    case 'hay':
      if (unit(wx, wy, 8) < 1 / 25) return 'hay-bale';
      if (unit(wx, wy, 9) < 1 / 200) return 'haystack';
      return null;
    default: return null; // fallow: bare earth
  }
}

/** Hedges run along the edge they sit on: along x when a hedge neighbour lies east or west, else along z. */
function hedgeYaw(seed: number, wx: number, wy: number): number {
  const hedge = (x: number, y: number): boolean => fieldAt(seed, x, y).edge === 1;
  const alongX = hedge(wx - 1, wy) || hedge(wx + 1, wy);
  const alongZ = hedge(wx, wy - 1) || hedge(wx, wy + 1);
  return alongZ && !alongX ? Math.PI / 2 : 0;
}

/** The value shared by the cell's corners and centre, or undefined when they differ. */
function uniformOver<V>(x0: number, y0: number, of: (x: number, y: number) => V): V | undefined {
  const xs = [x0, x0 + CELL_TILES - 1, x0 + CELL_TILES / 2];
  const ys = [y0, y0 + CELL_TILES - 1, y0 + CELL_TILES / 2];
  const first = of(xs[0], ys[0]);
  for (const y of ys) for (const x of xs) if (of(x, y) !== first) return undefined;
  return first;
}

function mod3(v: number): number {
  return ((v % 3) + 3) % 3;
}

function mod5(v: number): number {
  return ((v % 5) + 5) % 5;
}

function pick(list: readonly string[], x: number, y: number): string {
  return list[Math.floor(unit(x, y, 7) * list.length) % list.length];
}
