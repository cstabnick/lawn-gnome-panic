// 3c. Glowing blue Aether Ley-Line Ramp (its crystals and piton are props).
// Setpiece builder "ley-ramp": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { boxGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildLeyRamp(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, flickers, addWorld } = ctx;
  const ax = m.x, az = m.z;
  const leyMat = new THREE.MeshStandardMaterial({ color: 0x52e5ff, emissive: 0x1aa8e8, emissiveIntensity: 0.9 });
  flickers.push({ mat: leyMat, base: 0.9, amp: 0.25, speed: 2.6 });
  // The crack lies on the ground, so it gets its own copy of the glow on a draw layer (the rails are 3D).
  const crackMat = flatLayer(leyMat.clone(), LAYER.decal);
  flickers.push({ mat: crackMat, base: 0.9, amp: 0.25, speed: 2.6 });
  const leyCrack = new THREE.Mesh(addGroundToGeometry(new THREE.PlaneGeometry(2.8, 16).rotateX(-Math.PI / 2).translate(ax, 0.02, az + 6)), crackMat);
  scene.add(leyCrack);
  // Sloped ramp wedge (low entry at +z = az + 6, launch lip at -z = az - 6, height 3.2).
  const wedge = new THREE.BufferGeometry();
  const hw = 3.0, z0 = az + 6, z1 = az - 6, yTop = 3.2;
  const verts = new Float32Array([
    // top slope (2 tris)
    ax - hw, 0.03, z0, ax + hw, 0.03, z0, ax + hw, yTop, z1,
    ax - hw, 0.03, z0, ax + hw, yTop, z1, ax - hw, yTop, z1,
    // back face
    ax - hw, 0, z1, ax - hw, yTop, z1, ax + hw, yTop, z1,
    ax - hw, 0, z1, ax + hw, yTop, z1, ax + hw, 0, z1,
    // left side
    ax - hw, 0, z0, ax - hw, 0, z1, ax - hw, yTop, z1,
    // right side
    ax + hw, 0, z0, ax + hw, yTop, z1, ax + hw, 0, z1,
  ]);
  wedge.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  addGroundToGeometry(wedge);
  wedge.computeVertexNormals();
  const rampMesh = new THREE.Mesh(wedge, new THREE.MeshStandardMaterial({
    color: 0x2b5d7a, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide,
  }));
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  scene.add(rampMesh);
  // Glowing blue side rails on the ramp (visual edge strips).
  addWorld([
    boxGeo(0.28, 0.18, 12.4, ax - hw + 0.2, yTop / 2 + 0.12, az, 0, 0.26),
    boxGeo(0.28, 0.18, 12.4, ax + hw - 0.2, yTop / 2 + 0.12, az, 0, 0.26),
  ], leyMat);
}
