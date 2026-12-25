// 4c (throne). Baroness Brenda's lawn-chair throne on the north canal bank (its chairs are props).
// Setpiece builder "brenda-throne": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { boxGeo, cylGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildBrendaThrone(ctx: ScatterCtx, m: WorldMarker): void {
  const { addSafeBox, addWorld } = ctx;
  const brx = m.x, brz = m.z;
  addWorld([
    boxGeo(4.4, 0.5, 4.0, brx, 0.25, brz),
    boxGeo(2.8, 0.9, 2.6, brx, 0.95, brz),
    boxGeo(1.9, 1.4, 1.8, brx, 2.1, brz),
    boxGeo(1.8, 1.5, 0.35, brx, 3.2, brz - 0.8),
    cylGeo(0.08, 0.08, 4.6, 8, brx + 1.2, 2.3, brz - 0.5, 0, 0, -0.12),
  ], new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.75 }));
  addWorld([
    boxGeo(1.6, 0.25, 1.5, brx, 2.85, brz + 0.1),
    boxGeo(1.6, 1.3, 0.25, brx, 3.35, brz - 0.6),
  ], new THREE.MeshStandardMaterial({ color: 0xeb5e91, roughness: 0.7 }));
  addSafeBox({ minX: brx - 2.3, maxX: brx + 2.3, minZ: brz - 2.1, maxZ: brz + 2.1, h: 4.5 });
}
