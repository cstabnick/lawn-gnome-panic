// Desert biome scatter (villages, cacti, rocks, mesas, parked mowers): moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { Batches, Pt, fit } from './geom';
import { ScatterCtx } from './ctx';

export function buildDesert(ctx: ScatterCtx, batches: Batches): void {
  const { uni, scatter, tree, siteFor, village, park, startGenerator } = ctx;
  const D = batches.desert;
  // ============================================================================================================
  // Desert: villages, cacti, rocks, mesas, parked mowers
  // ============================================================================================================
  startGenerator('dust-flats');
  const desertSites: Pt[] = [];
  for (const want of [{ x: 330, z: 140 }, { x: 400, z: 220 }]) {
    const c = siteFor('desert', want, 16);
    if (!c) continue;
    village(D, c, 'adobe-hut', 1, 4 + Math.floor(ctx.rnd() * 3), 11, 'palm-tree');
    desertSites.push(c);
  }
  for (let i = 0; i < 150; i++) {
    const id = ctx.rnd() < 0.5 ? 'tall-cactus' : 'barrel-cactus';
    scatter(D, id, 'desert', uni(0.9, 1.3), true);
  }
  for (let i = 0; i < 20; i++) {
    scatter(D, 'garden-rock', 'desert', fit('garden-rock', uni(1.5, 3)), true);
  }
  for (let i = 0; i < 8; i++) {
    const p = scatter(D, 'desert-mesa', 'desert', uni(0.8, 1.4), true);
    if (p && ctx.rnd() < 0.4) {
      for (let k = 0; k < 2; k++) {
        scatter(D, 'desert-mesa', 'desert', uni(0.8, 1.4), true, () => ({ x: p.x + uni(-16, 16), z: p.z + uni(-16, 16) }));
      }
    }
  }
  park('zero-turn', 'desert', desertSites[0] ?? null);
  park('zero-turn', 'desert', desertSites[1] ?? null);
  park('push-bike', 'desert', desertSites[0] ?? null);
}
