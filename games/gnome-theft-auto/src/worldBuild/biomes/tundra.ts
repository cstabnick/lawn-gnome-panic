// Tundra biome scatter (north): moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { addGroundToGeometry } from '../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { Batches, Pt, fit, rectOf } from './geom';
import { ScatterCtx } from './ctx';

export function buildTundra(ctx: ScatterCtx, batches: Batches): void {
  const { scene, reserved, uni, anywhere, findSpot, scatter, treeAt, siteFor, village, park, startGenerator } = ctx;
  const T = batches.tundra;
  // ============================================================================================================
  // Tundra (north): snow-pines, ice, snowmen, lodge villages, frozen ponds
  // ============================================================================================================
  startGenerator('frostbite-fells');
  const tundraSites: Pt[] = [];
  for (const want of [{ x: -60, z: -340 }, { x: 90, z: -420 }]) {
    const c = siteFor('tundra', want, 14);
    if (!c) continue;
    village(T, c, 'snow-lodge', 1, 4 + Math.floor(ctx.rnd() * 3), 13, null);
    tundraSites.push(c);
  }
  for (let i = 0; i < 3; i++) {
    const r = uni(10, 20);
    const p = findSpot(anywhere, r * 0.6, 'tundra', 300);
    if (!p) continue;
    const pond = new THREE.Mesh(
      addGroundToGeometry(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2).translate(p.x, 0.02, p.z)),
      flatLayer(new THREE.MeshStandardMaterial({ color: 0xbfe6f5, roughness: 0.2 }), LAYER.area),
    );
    pond.receiveShadow = true;
    scene.add(pond);
    reserved.push(rectOf(p.x, p.z, r, r));
  }
  for (let i = 0; i < 450; i++) {
    treeAt(T, 'snow-pine', 'tundra', uni(0.85, 1.2));
  }
  for (let i = 0; i < 60; i++) {
    scatter(T, 'ice-rock', 'tundra', fit('ice-rock', uni(1.5, 3)), true);
  }
  for (let i = 0; i < 12; i++) {
    scatter(T, 'snowman', 'tundra', uni(0.9, 1.1), true);
  }
  park('push-bike', 'tundra', tundraSites[0] ?? null);
  park('push-bike', 'tundra', tundraSites[1] ?? null);
}
