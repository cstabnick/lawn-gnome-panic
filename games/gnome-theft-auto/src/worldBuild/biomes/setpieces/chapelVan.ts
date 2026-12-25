// 2b. Abandoned Chapel of Mulch van.
// Setpiece builder "chapel-van": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { markerNum, WorldMarker } from '../../levels';
import { placeOnGround } from '../../../terrain/terrainMesh';
import { boxGeo, cylGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildChapelVan(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, addSafeBox, addMerged } = ctx;
  const vx = m.x, vz = m.z, vyaw = markerNum(m, 'yaw');
  const vanBody = addMerged([
    boxGeo(2.5, 2.0, 4.6, 0, 1.35, -0.3),
    boxGeo(2.3, 1.35, 1.5, 0, 1.0, 2.4),
  ], new THREE.MeshStandardMaterial({ color: 0x7b8c74, roughness: 0.88 }));
  if (vanBody) { placeOnGround(vanBody, vx, vz); vanBody.rotation.set(0.06, vyaw, -0.14); }
  const vanTrim = addMerged([
    boxGeo(2.7, 0.5, 3.2, 0, 0.85, -0.5), // 10 cm proud of the body: 2 cm z-fights at range
    boxGeo(2.1, 0.65, 0.12, 0, 1.5, 2.08),
    cylGeo(0.45, 0.45, 0.3, 12, 1.2, 0.45, 1.8, 0, 0, Math.PI / 2),
    cylGeo(0.45, 0.45, 0.3, 12, -1.2, 0.45, 1.8, 0, 0, Math.PI / 2),
    cylGeo(0.45, 0.45, 0.3, 12, 1.2, 0.45, -1.5, 0, 0, Math.PI / 2),
    cylGeo(0.45, 0.45, 0.3, 12, -1.9, 0.16, -2.0, Math.PI / 2, 0, 0),
  ], new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.9 }));
  if (vanTrim) { placeOnGround(vanTrim, vx, vz); vanTrim.rotation.set(0.06, vyaw, -0.14); }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#d9cfb2';
      g.fillRect(0, 0, 256, 64);
      g.strokeStyle = '#4e3722';
      g.lineWidth = 4;
      g.strokeRect(2, 2, 252, 60);
      g.fillStyle = '#332214';
      g.font = 'bold 18px sans-serif';
      g.textAlign = 'center';
      g.fillText('CHAPEL OF MULCH', 128, 28);
      g.font = '14px sans-serif';
      g.fillText('QUOTA DUE FRIDAY', 128, 50);
    }
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), roughness: 0.9 }),
    );
    placeOnGround(sign, vx + Math.cos(vyaw) * 1.32, vz - Math.sin(vyaw) * 1.32, 1.45);
    sign.rotation.set(0, vyaw + Math.PI / 2, 0);
    scene.add(sign);
  }
  addSafeBox({ minX: vx - 3.1, maxX: vx + 3.1, minZ: vz - 3.1, maxZ: vz + 3.1, h: 2.5 });
}
