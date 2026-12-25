// 2a. The Unmowed's ring clearing (its stones, toadstools, campfire, seats and lamps are props).
// Setpiece builder "unmowed-ring": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { ScatterCtx } from '../ctx';

export function buildUnmowedRing(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene } = ctx;
  const ux = m.x, uz = m.z;
  const clearing = new THREE.Mesh(
    addGroundToGeometry(new THREE.CircleGeometry(13, 28).rotateX(-Math.PI / 2).translate(ux, 0.015, uz)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x4ca34b, roughness: 1 }), LAYER.area),
  );
  clearing.receiveShadow = true;
  scene.add(clearing);
}
