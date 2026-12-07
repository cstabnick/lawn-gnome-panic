// 5 (knot-hole). The glowing knot-hole overlook in the perimeter fence (its crate and pail are props).
// Setpiece builder "knot-hole": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { ScatterCtx } from '../ctx';

export function buildKnotHole(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, flickers } = ctx;
  const kx = m.x, kz = m.z;
  const knotMat = new THREE.MeshStandardMaterial({ color: 0xffe68a, emissive: 0xd9a826, emissiveIntensity: 0.9 });
  flickers.push({ mat: knotMat, base: 0.9, amp: 0.2, speed: 1.8 });
  scene.add(new THREE.Mesh(
    addGroundToGeometry(new THREE.CircleGeometry(1.2, 20).rotateY(Math.PI / 2).translate(kx - 4.4, 4.1, kz)),
    knotMat,
  ));
  scene.add(new THREE.Mesh(
    addGroundToGeometry(new THREE.RingGeometry(1.2, 1.75, 20).rotateY(Math.PI / 2).translate(kx - 4.35, 4.1, kz)),
    new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.95 }),
  ));
}
