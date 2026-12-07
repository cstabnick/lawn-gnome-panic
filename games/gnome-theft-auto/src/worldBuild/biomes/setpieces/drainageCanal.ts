// 4c (canal). Southern Drainage Canal: the two channels either side of the south highway, at z = the marker.
// The carved canal (terrain.ts) is the bed and waterMesh.ts the water; the road bridge is a waterworks prefab.
// Only the four retaining curbs stay here, as the canal's concrete lips.
// Setpiece builder "drainage-canal": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { LAYER, flatLayer } from '@lawn/depth';
import { boxGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildDrainageCanal(ctx: ScatterCtx, m: WorldMarker): void {
  const { addWorld } = ctx;
  const cx = m.x, canalZ = m.z;
  const concreteGeos: THREE.BufferGeometry[] = [
    // Retaining curbs along north and south banks.
    boxGeo(174, 0.9, 1.0, cx - 103, 0.45, canalZ - 5.2),
    boxGeo(174, 0.9, 1.0, cx - 103, 0.45, canalZ + 5.2),
    boxGeo(174, 0.9, 1.0, cx + 103, 0.45, canalZ - 5.2),
    boxGeo(174, 0.9, 1.0, cx + 103, 0.45, canalZ + 5.2),
  ];
  addWorld(concreteGeos, flatLayer(new THREE.MeshStandardMaterial({ color: 0x7d8084, roughness: 0.9 }), LAYER.area));
}
