// 6. Roadside Black Dew stations beside the east and south highway junctions (the pump and barrels are props).
// Setpiece builder "dew-station": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { markerNum, WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { ScatterCtx } from '../ctx';

export function buildDewStation(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene } = ctx;
  const s = { x: m.x, z: m.z, yaw: markerNum(m, 'yaw') };
  const slab = new THREE.Mesh(
    addGroundToGeometry(new THREE.PlaneGeometry(9, 7).rotateX(-Math.PI / 2).translate(s.x, 0.02, s.z)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x676b70, roughness: 0.9 }), LAYER.area),
  );
  slab.receiveShadow = true;
  scene.add(slab);
}
