// Flora: turns eligible natural tiles into TREE tiles with a jittered-grid (cheap blue-noise) spacing per biome.
// Pure function of (w.spec.seed, out.originX, out.originY, out.tile). Seeded hashes only.
import type { MacroWorld, RegionTiles, TreeInst } from './types';
import { T } from './tiles';
import { hash2, mixSeed } from './rng';

/** Tree cap for a 1024-tile region; scaled by the chunk's area. */
const REF_TREES = 90000;
const REF_AREA = 2048 * 2048; // one region, in tiles
const ELEV_PINE = 120;

/** One pass per biome: the tile id it targets, its jitter cell size, and the acceptance probability. */
const PASSES: ReadonlyArray<{ tile: number; cell: number; prob: number }> = [
  { tile: T.FOREST, cell: 4, prob: 0.85 },
  { tile: T.HILL, cell: 16, prob: 0.2 },
  { tile: T.SWAMP, cell: 10, prob: 0.4 },
  { tile: T.GRASS, cell: 12, prob: 0.08 },
];

/** Species per source tile. FOREST is pine on high ground, birch otherwise. */
function speciesFor(tile: number, elev: number): TreeInst['species'] {
  switch (tile) {
    case T.GRASS: return 0;
    case T.HILL: return 1;
    case T.SWAMP: return 3;
    default: return elev > ELEV_PINE ? 1 : 2; // FOREST
  }
}

/**
 * Places TREE tiles into `out.tile` and fills `out.trees` (region-local coords).
 * Precondition: `out.tile` already painted. Only GRASS, FOREST, HILL and SWAMP tiles can become trees.
 */
export function placeTrees(w: MacroWorld, out: RegionTiles): void {
  const size = out.size;
  const tiles = out.tile;
  const elev = out.elevation;
  // Append: land-use stamping (hedgerows) may already have listed TREE tiles it made.
  const trees: TreeInst[] = out.trees ?? [];
  out.trees = trees;
  const base = mixSeed(w.spec.seed, out.originX, out.originY, 7);
  const maxTrees = trees.length + Math.round(REF_TREES * (size * size) / REF_AREA);

  for (const pass of PASSES) {
    const c = pass.cell;
    const salt = mixSeed(base, pass.tile);
    const sx = mixSeed(salt, 1);
    const sy = mixSeed(salt, 2);
    const sa = mixSeed(salt, 3);
    const cells = Math.ceil(size / c);
    for (let cy = 0; cy < cells; cy++) {
      for (let cx = 0; cx < cells; cx++) {
        if (trees.length >= maxTrees) return;
        const x = cx * c + Math.floor(hash2(cx, cy, sx) * c);
        const y = cy * c + Math.floor(hash2(cx, cy, sy) * c);
        if (x >= size || y >= size) continue;
        const idx = y * size + x;
        if (tiles[idx] !== pass.tile) continue;
        if (hash2(cx, cy, sa) >= pass.prob) continue;
        tiles[idx] = T.TREE;
        trees.push({ x, y, species: speciesFor(pass.tile, elev[idx]) });
      }
    }
  }
}
