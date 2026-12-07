// 3b. Kiln-Resin Shrine behind the northern snowbank (the shrine, campfire and torches are props).
// Setpiece builder "kiln-shrine": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { heightAt } from '../../../terrain/terrain';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { roundBox } from '../../../vehicle/collide';
import { ScatterCtx } from '../ctx';

export function buildKilnShrine(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, addBox, addSafeBox, addWorld } = ctx;
  const sx = m.x, sz = m.z;
  const bankGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.55 + (i / 4) * Math.PI * 0.9;
    const mx = sx + Math.cos(a) * 6.5;
    const mz = sz + Math.sin(a) * 6.5;
    const s = new THREE.SphereGeometry(2.6, 10, 8);
    s.scale(1.2, 0.7, 1.2);
    s.translate(mx, 0.7, mz);
    bankGeos.push(s);
    // CX1: each snow mound is a wall (the strip box below covers only the middle of the arc).
    addBox(roundBox(mx, mz, 2.2, heightAt(mx, mz) + 1.6));
  }
  addWorld(bankGeos, new THREE.MeshStandardMaterial({ color: 0xedf4fa, roughness: 0.95 }));
  addSafeBox({ minX: sx - 8.2, maxX: sx - 4.0, minZ: sz - 7.5, maxZ: sz + 7.5, h: 2.2 });
  const hearth = new THREE.Mesh(
    addGroundToGeometry(new THREE.CylinderGeometry(4.2, 4.8, 0.22, 18).translate(sx, 0.11, sz)),
    new THREE.MeshStandardMaterial({ color: 0x6b6661, roughness: 0.9 }),
  );
  hearth.receiveShadow = true;
  scene.add(hearth);
  const resinPool = new THREE.Mesh(
    addGroundToGeometry(new THREE.CylinderGeometry(0.8, 0.9, 0.35, 12).translate(sx + 0.6, 0.25, sz + 2.1)),
    new THREE.MeshStandardMaterial({ color: 0xffa82e, emissive: 0xd96b00, emissiveIntensity: 0.75 }),
  );
  scene.add(resinPool);
}
