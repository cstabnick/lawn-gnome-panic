// Outer ring (generator version 2): the land the map grew by. Moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { biomeAt } from '../../config';
import { waterBodies, waterPaths } from '../levels';
import { BiomeId, VehicleKind } from '../../types';
import { Batches, Pt, TWO_PI, fit, inRect, rectOf, segDist } from './geom';
import { ScatterCtx } from './ctx';

export function scatterOuterRing(ctx: ScatterCtx, batches: Batches, id: 'dust-flats' | 'mossy-wood' | 'frostbite-fells' | 'cloverfield-farms'): void {
  const { parked, reserved, uni, anywhere, free, findSpot, scatter, placeAt, tree, treeAt, walk, siteFor, village, park } = ctx;
  const D = batches.desert;
  const F = batches.forest;
  const T = batches.tundra;
  const Fm = batches.farm;
  // Water the outer ring keeps clear of: the river centre lines (plus half their width and 8) and the still ponds (8 out).
  const rivers = waterPaths();
  const ponds = waterBodies();
  const outerOk = (p: Pt): boolean => {
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) <= 606) return false;
    for (const w of rivers) {
      for (let i = 0; i + 1 < w.points.length; i++) {
        const [ax, az] = w.points[i];
        const [bx, bz] = w.points[i + 1];
        if (segDist(p.x, p.z, ax, az, bx, bz) < w.width / 2 + 8) return false;
      }
    }
    return !ponds.some((b) => inRect(b, p.x, p.z, 8));
  };
  /** parkOuter: a parked machine near `near`, on a spot outerOk allows (the same rules as park). */
  const parkOuter = (kind: VehicleKind, biome: BiomeId, near: Pt, margin: number, reach: number): void => {
    for (let t = 0; t < 200; t++) {
      const p = { x: near.x + uni(-reach, reach), z: near.z + uni(-reach, reach) };
      if (biomeAt(p.x, p.z) !== biome || !free(p.x, p.z, margin) || !outerOk(p)) continue;
      if (parked.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6)) continue;
      parked.push({ x: p.x, z: p.z, yaw: uni(0, TWO_PI), kind });
      return;
    }
  };

  if (id === 'dust-flats') {
    const c = siteFor('desert', { x: 760, z: -300 }, 16);
    if (c && outerOk(c)) {
      village(D, c, 'adobe-hut', 1, 4, 11, 'palm-tree');
      parkOuter('zero-turn', 'desert', c, 3, 36);
    }
    for (let i = 0; i < 90; i++) {
      const cid = ctx.rnd() < 0.5 ? 'tall-cactus' : 'barrel-cactus';
      scatter(D, cid, 'desert', uni(0.9, 1.3), true, anywhere, outerOk);
    }
    for (let i = 0; i < 12; i++) {
      scatter(D, 'garden-rock', 'desert', fit('garden-rock', uni(1.5, 3)), true, anywhere, outerOk);
    }
    for (let i = 0; i < 5; i++) {
      scatter(D, 'desert-mesa', 'desert', uni(0.8, 1.4), true, anywhere, outerOk);
    }
  } else if (id === 'mossy-wood') {
    for (let i = 0; i < 220; i++) {
      const r = ctx.rnd();
      const tid = r < 0.6 ? 'broadleaf-tree' : r < 0.9 ? 'cone-pine' : 'giant-oak';
      const s = tid === 'giant-oak' ? 4 * uni(0.9, 1.5) : uni(0.85, 1.25);
      treeAt(F, tid, 'forest', s, outerOk);
    }
    for (let i = 0; i < 15; i++) {
      const r = ctx.rnd();
      if (r < 0.34) scatter(F, 'fallen-log', 'forest', 2 * uni(0.9, 1.1), true, anywhere, outerOk);
      else if (r < 0.67) scatter(F, 'tree-stump', 'forest', uni(0.8, 1.1), true, anywhere, outerOk);
      else scatter(F, 'garden-rock', 'forest', fit('garden-rock', uni(1.5, 2.5)), true, anywhere, outerOk);
    }
    for (let i = 0; i < 30; i++) {
      scatter(F, ctx.rnd() < 0.5 ? 'fern-clump' : 'round-bush', 'forest', uni(0.8, 1.2), false, anywhere, outerOk);
    }
  } else if (id === 'frostbite-fells') {
    const c = siteFor('tundra', { x: 350, z: -760 }, 14);
    if (c && outerOk(c)) {
      village(T, c, 'snow-lodge', 1, 4, 13, null);
      parkOuter('push-bike', 'tundra', c, 3, 36);
    }
    for (let i = 0; i < 200; i++) {
      treeAt(T, 'snow-pine', 'tundra', uni(0.85, 1.2), outerOk);
    }
    for (let i = 0; i < 25; i++) {
      scatter(T, 'ice-rock', 'tundra', fit('ice-rock', uni(1.5, 3)), true, anywhere, outerOk);
    }
    for (let i = 0; i < 6; i++) {
      scatter(T, 'snowman', 'tundra', uni(0.9, 1.1), true, anywhere, outerOk);
    }
  } else {
    const c = findSpot(anywhere, 22, 'farmland', 400, outerOk);
    if (c) {
      placeAt(Fm, 'barn', 5, 0, true, { x: c.x - 10, z: c.z - 8 });
      placeAt(Fm, 'silo', 5, 0, true, { x: c.x + 16, z: c.z - 8 });
      placeAt(Fm, 'haystack', 1, 0, true, { x: c.x + 8, z: c.z + 8 });
      placeAt(Fm, 'haystack', 1, 0, true, { x: c.x - 10, z: c.z + 10 });
      placeAt(Fm, 'scarecrow', 1, 0, true, { x: c.x - 2, z: c.z + 6 });
      walk(c.x, c.z);
      walk(c.x, c.z + 14);
      // Parked before the yard is reserved: its own 22-unit reserve would otherwise cover every spot the combine can reach.
      parkOuter('combine', 'farmland', c, 6, 14);
      reserved.push(rectOf(c.x, c.z, 22, 22));
    }
    for (let i = 0; i < 80; i++) {
      treeAt(Fm, 'broadleaf-tree', 'farmland', uni(0.9, 1.2), outerOk);
    }
    for (let i = 0; i < 20; i++) {
      scatter(Fm, 'hay-bale', 'farmland', 1, true, anywhere, outerOk);
    }
  }
}
