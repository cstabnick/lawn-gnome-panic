// 4b. Biscuit's Nap: the muddy pawprint crater (the squeaky hot dog is a prop).
// Setpiece builder "biscuits-nap": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { ScatterCtx } from '../ctx';

export function buildBiscuitsNap(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, addMerged } = ctx;
  const nx = m.x, nz = m.z;
  const rim = new THREE.Mesh(
    addGroundToGeometry(new THREE.RingGeometry(17.5, 20.5, 36).rotateX(-Math.PI / 2).translate(nx, 0.015, nz)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x7a5b38, roughness: 1 }), LAYER.area),
  );
  rim.receiveShadow = true;
  scene.add(rim);
  const pawPad = (x: number, z: number, rx: number, rz: number): THREE.BufferGeometry => {
    const g = new THREE.CircleGeometry(1, 24);
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    return addGroundToGeometry(g.translate(x, 0.022, z));
  };
  addMerged([
    pawPad(nx, nz + 3, 11.5, 9.5),       // palm pad
    pawPad(nx - 11, nz - 9, 4.0, 4.8),   // toe 1
    pawPad(nx - 4, nz - 13, 4.0, 4.8),   // toe 2
    pawPad(nx + 4, nz - 13, 4.0, 4.8),   // toe 3
    pawPad(nx + 11, nz - 9, 4.0, 4.8),   // toe 4
  ], flatLayer(new THREE.MeshStandardMaterial({ color: 0x543a20, roughness: 0.95 }), LAYER.decal), false, true);
}
