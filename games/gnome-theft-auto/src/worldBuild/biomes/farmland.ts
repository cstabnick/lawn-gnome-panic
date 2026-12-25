// Farmland biome scatter (south): yards, fields and fences, moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { biomeAt } from '../../config';
import { withGround } from '../../terrain/terrain';
import { Batches, Pt, Rect, measure, overlaps, rectOf, growRect } from './geom';
import { ScatterCtx } from './ctx';

export function buildFarmland(ctx: ScatterCtx, batches: Batches): void {
  const { reserved, uni, anywhere, free, findSpot, drop, placeAt, tree, walk, park, startGenerator } = ctx;
  const Fm = batches.farm;
  // ============================================================================================================
  // Farmland (south): three farmyards, six fields with fences, trees along the edges
  // ============================================================================================================
  startGenerator('cloverfield-farms');
  const yardSites: Pt[] = [];
  for (let y = 0; y < 3; y++) {
    const c = findSpot(anywhere, 22, 'farmland', 400);
    if (!c) continue;
    placeAt(Fm, 'barn', 5, Math.floor(ctx.rnd() * 4) * (Math.PI / 2), true, { x: c.x - 10, z: c.z - 8 });
    placeAt(Fm, 'silo', 5, 0, true, { x: c.x + 16, z: c.z - 8 });
    placeAt(Fm, 'haystack', 1, 0, true, { x: c.x + 8, z: c.z + 8 });
    placeAt(Fm, 'haystack', 1, 0, true, { x: c.x - 10, z: c.z + 10 });
    if (ctx.rnd() < 0.6) placeAt(Fm, 'haystack', 1, 0, true, { x: c.x + 15, z: c.z + 12 });
    placeAt(Fm, 'scarecrow', 1, 0, true, { x: c.x - 2, z: c.z + 6 });
    // Walk points around the yard (never inside a box).
    for (const [dx, dz] of [[0, 0], [0, 14], [-14, 0], [14, -2]]) walk(c.x + dx, c.z + dz);
    // Parked machines: a combine and a ride-on in the first two yards. Combines keep 6 clear of boxes.
    if (y < 2) {
      park('combine', 'farmland', c, 6, 14);
      park('ride-on', 'farmland', c, 6, 14);
    }
    yardSites.push(c);
    reserved.push(rectOf(c.x, c.z, 22, 22));
  }

  /** A field may sit on this rectangle: its perimeter is free and it overlaps no reserved zone. */
  const fieldOk = (r: Rect): boolean => {
    for (let x = r.minX; x <= r.maxX; x += 5) {
      for (const z of [r.minZ, r.maxZ]) {
        if (biomeAt(x, z) !== 'farmland' || !free(x, z, 3)) return false;
      }
    }
    for (let z = r.minZ; z <= r.maxZ; z += 5) {
      for (const x of [r.minX, r.maxX]) {
        if (!free(x, z, 3)) return false;
      }
    }
    return !reserved.some((q) => overlaps(q, r));
  };
  // Wheat and fences are authored small: scale 2. Steps follow the measured sizes so rows and sections touch.
  const wheatM = measure('wheat-patch', 2, 0);
  const fenceX = measure('wooden-fence', 2, 0);
  const fenceZ = measure('wooden-fence', 2, Math.PI / 2);
  const wheatStep = 2 * Math.max(wheatM.hw, wheatM.hd);
  const fenceStepX = 2 * fenceX.hw;
  const fenceStepZ = 2 * fenceZ.hd;
  let fields = 0;
  for (let t = 0; t < 600 && fields < 6; t++) {
    const c = anywhere();
    const swap = ctx.rnd() < 0.5;
    const r = rectOf(c.x, c.z, swap ? 20 : 25, swap ? 25 : 20);
    if (!fieldOk(r)) continue;
    fields++;
    reserved.push(growRect(r, 2));
    // Rows of wheat.
    for (let x = r.minX + wheatStep / 2; x < r.maxX; x += wheatStep) {
      for (let z = r.minZ + wheatStep / 2; z < r.maxZ; z += wheatStep) {
        Fm.push(withGround({ id: 'wheat-patch', x: x + wheatM.ox, z: z + wheatM.oz, yaw: 0, scale: 2 }));
      }
    }
    // Wooden fence around the edge, one box per section.
    for (let x = r.minX + fenceX.hw; x < r.maxX; x += fenceStepX) {
      drop(Fm, fenceX, { x, z: r.minZ }, true);
      drop(Fm, fenceX, { x, z: r.maxZ }, true);
    }
    for (let z = r.minZ + fenceZ.hd; z < r.maxZ; z += fenceStepZ) {
      drop(Fm, fenceZ, { x: r.minX, z }, true);
      drop(Fm, fenceZ, { x: r.maxX, z }, true);
    }
    // A few broadleaf trees along the field edges, outside the fence.
    for (let k = 0; k < 3; k++) {
      const p = findSpot(() => ({ x: uni(r.minX - 8, r.maxX + 8), z: uni(r.minZ - 8, r.maxZ + 8) }), 0.6, 'farmland', 60);
      if (p) tree(Fm, 'broadleaf-tree', uni(0.9, 1.2), p);
    }
  }
}
