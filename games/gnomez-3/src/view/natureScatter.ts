// Pure scatter for the nature view: which tiles of one 32x32 world-aligned cell get a tree or a prop.
// Deterministic from world tile coords, so a cell rebuilt later (or after the window shifts) is identical.
import { T } from '../world/tiles';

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
 * (index y*2048+x). `sig` is the cell's band signature (see bandSig). Returns placements in scene metres.
 */
export function scatterCell(
  cellX: number, cellY: number, originX: number, originY: number, tile: Uint8Array, sig: number,
): Placement[] {
  const out: Placement[] = [];
  const keep = KEEP_BY_SIG[sig] ?? 0;
  const wantProps = sig <= 1;
  const x0 = cellX * CELL_TILES;
  const y0 = cellY * CELL_TILES;
  for (let k = 0; k < CELL_TILES; k++) {
    for (let j = 0; j < CELL_TILES; j++) {
      const wx = x0 + j;
      const wy = y0 + k;
      const lx = wx - originX;
      const ly = wy - originY;
      if (lx < 0 || ly < 0 || lx >= WINDOW_TILES || ly >= WINDOW_TILES) continue;
      const t = tile[ly * WINDOW_TILES + lx];
      const roll = unit(wx, wy, 1);
      let prefab: string | null = null;
      let tree = false;
      if (t === T.FOREST) {
        if (roll < 0.35) { prefab = pick(TREE_PREFABS, wx, wy); tree = true; }
      } else if (t === T.TREE) {
        if (roll < 0.8) { prefab = pick(TREE_PREFABS, wx, wy); tree = true; }
      } else if (t === T.GRASS || t === T.HILL || t === T.PARK) {
        // Mostly a bush or rock (props, near bands only); a rare small tree in every band.
        if (roll < 0.02) { prefab = pick(TREE_PREFABS, wx, wy); tree = true; }
        else if (wantProps && roll < 0.04) prefab = pick(BUSH_PREFABS, wx, wy);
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

function pick(list: readonly string[], x: number, y: number): string {
  return list[Math.floor(unit(x, y, 7) * list.length) % list.length];
}
