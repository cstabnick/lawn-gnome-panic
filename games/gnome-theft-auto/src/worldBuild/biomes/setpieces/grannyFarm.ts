// 4a. Granny Gnertrude's Farmhouse & Barn: only the prize pumpkins and their box (the buildings are props).
// Setpiece builder "granny-farm": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { ScatterCtx } from '../ctx';

export function buildGrannyFarm(ctx: ScatterCtx, m: WorldMarker): void {
  const { addSafeBox, addWorld } = ctx;
  const gx = m.x, gz = m.z;
  const pGeos: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [[gx - 11, gz - 5], [gx - 13, gz - 6], [gx - 11, gz - 7.5]] as [number, number][]) {
    const s = new THREE.SphereGeometry(0.95, 10, 8);
    s.scale(1.1, 0.8, 1.1);
    s.translate(px, 0.75, pz);
    pGeos.push(s);
  }
  addWorld(pGeos, new THREE.MeshStandardMaterial({ color: 0xe6731e, roughness: 0.75 }));
  addSafeBox({ minX: gx - 14.2, maxX: gx - 9.8, minZ: gz - 8.7, maxZ: gz - 4.0, h: 1.6 });
}
