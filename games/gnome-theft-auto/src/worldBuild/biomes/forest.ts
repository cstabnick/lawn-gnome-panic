// Forest biome scatter (west): moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { Batches, Pt, fit } from './geom';
import { ScatterCtx } from './ctx';

export function buildForest(ctx: ScatterCtx, batches: Batches): void {
  const { uni, anywhere, scatter, tree, treeAt, siteFor, village, park, startGenerator } = ctx;
  const F = batches.forest;
  // ============================================================================================================
  // Forest (west): villages in clearings, dense trees, logs, ferns
  // ============================================================================================================
  /** Low-frequency noise: patches with trees and clearings between them. */
  startGenerator('mossy-wood');
  const clumpy = (p: Pt): boolean =>
    Math.sin(p.x * 0.021 + 0.7) * Math.cos(p.z * 0.018 - 1.3) + 0.6 * Math.sin((p.x - p.z) * 0.013 + 2.1) > -0.4;
  const forestSites: Pt[] = [];
  for (const want of [{ x: -330, z: 80 }, { x: -420, z: -90 }]) {
    const c = siteFor('forest', want, 14);
    if (!c) continue;
    village(F, c, 'log-cabin', 3, 4 + Math.floor(ctx.rnd() * 3), 12, null);
    forestSites.push(c);
  }
  for (let i = 0; i < 650; i++) {
    const r = ctx.rnd();
    const id = r < 0.6 ? 'broadleaf-tree' : r < 0.9 ? 'cone-pine' : 'giant-oak';
    const s = id === 'giant-oak' ? 4 * uni(0.9, 1.5) : uni(0.85, 1.25);
    treeAt(F, id, 'forest', s, clumpy);
  }
  for (let i = 0; i < 40; i++) {
    const r = ctx.rnd();
    if (r < 0.34) scatter(F, 'fallen-log', 'forest', 2 * uni(0.9, 1.1), true, anywhere, clumpy);
    else if (r < 0.67) scatter(F, 'tree-stump', 'forest', uni(0.8, 1.1), true, anywhere, clumpy);
    else scatter(F, 'garden-rock', 'forest', fit('garden-rock', uni(1.5, 2.5)), true, anywhere, clumpy);
  }
  for (let i = 0; i < 80; i++) {
    scatter(F, ctx.rnd() < 0.5 ? 'fern-clump' : 'round-bush', 'forest', uni(0.8, 1.2), false, anywhere, clumpy);
  }
  for (let i = 0; i < 6; i++) {
    scatter(F, 'mushroom-lamp', 'forest', 1.2, false, anywhere, clumpy);
  }
  park('ride-on', 'forest', forestSites[0] ?? null);
  park('ride-on', 'forest', forestSites[0] ?? null);
  park('ride-on', 'forest', forestSites[1] ?? null);
}
