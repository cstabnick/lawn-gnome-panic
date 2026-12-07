// 2c. Boarded-up oversized Tall House Porch (its lanterns and pencil are props).
// Setpiece builder "tall-house-porch": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { placeOnGround } from '../../../terrain/terrainMesh';
import { boxGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildTallHousePorch(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, flickers, addSafeBox, addWorld } = ctx;
  const px = m.x, pz = m.z;
  const porchWood: THREE.BufferGeometry[] = [
    boxGeo(14, 0.8, 18, px - 2, 2.2, pz),                 // main deck
    boxGeo(2.5, 12, 18, px - 8, 6.0, pz),                 // Tall House back wall
    boxGeo(2, 2.4, 2, px + 4, 1.2, pz - 8),               // front-north pier
    boxGeo(2, 2.4, 2, px + 4, 1.2, pz + 8),               // front-south pier
    boxGeo(1.1, 9.5, 1.1, px + 4, 7.2, pz - 7.8),         // porch column
    boxGeo(1.1, 9.5, 1.1, px + 4, 7.2, pz + 7.8),         // porch column
    boxGeo(14.5, 0.9, 18.6, px - 2, 12.2, pz),            // overhang roof
    boxGeo(1.4, 0.85, 8.5, px + 5.7, 0.425, pz),          // bottom step
    boxGeo(1.4, 1.7, 8.5, px + 4.3, 0.85, pz),            // top step
  ];
  addWorld(porchWood, new THREE.MeshStandardMaterial({ color: 0x69503a, roughness: 0.92 }));
  addWorld([
    boxGeo(0.4, 9.0, 5.2, px - 6.7, 6.8, pz),             // dark doorway recess
  ], new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1 }));
  addWorld([
    boxGeo(0.35, 0.9, 6.4, px - 6.3, 5.2, pz, 0, 0.25),   // boarding plank 1
    boxGeo(0.35, 0.9, 6.4, px - 6.3, 7.2, pz, 0, -0.22),  // boarding plank 2
    boxGeo(0.35, 0.9, 6.4, px - 6.3, 9.1, pz, 0, 0.14),   // boarding plank 3
  ], new THREE.MeshStandardMaterial({ color: 0x4b3421, roughness: 0.95 }));
  addSafeBox({ minX: px - 9.2, maxX: px + 5.0, minZ: pz - 9.2, maxZ: pz + 9.2, h: 12.6 });
  addSafeBox({ minX: px + 5.0, maxX: px + 6.5, minZ: pz - 4.4, maxZ: pz + 4.4, h: 1.8 });

  const haloMat = new THREE.MeshStandardMaterial({ color: 0xfff0b8, emissive: 0xffc654, emissiveIntensity: 0.8, transparent: true, opacity: 0.45 });
  for (const lz of [pz - 5.2, pz + 5.2]) {
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), haloMat);
    placeOnGround(halo, px + 6.8, lz, 1.0);
    scene.add(halo);
  }
  flickers.push({ mat: haloMat, base: 0.8, amp: 0.35, speed: 6.0 });
}
