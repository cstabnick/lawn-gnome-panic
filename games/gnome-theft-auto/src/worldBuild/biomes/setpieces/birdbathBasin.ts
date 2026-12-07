// 3a. Frozen Birdbath Basin derby arena (its torches and seats are props).
// Setpiece builder "birdbath-basin": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { heightAt } from '../../../terrain/terrain';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { roundBox } from '../../../vehicle/collide';
import { LAYER, flatLayer } from '@lawn/depth';
import { TWO_PI, ROAD_CLEAR, roadDist, boxGeo, cylGeo } from '../geom';
import { ScatterCtx } from '../ctx';

const RIM_OPEN: [number, number][] = [[3.4, -337.6], [12.5, -348.2], [5.8, -339.5], [8.8, -339.4]];

export function buildBirdbathBasin(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, addBox, addSafeBox, addWorld } = ctx;
  const bx = m.x, bz = m.z;
  const basinFloor = new THREE.Mesh(
    addGroundToGeometry(new THREE.CircleGeometry(12.2, 40).rotateX(-Math.PI / 2).translate(bx, 0.025, bz)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x9edbf0, roughness: 0.12, metalness: 0.1 }), LAYER.area),
  );
  basinFloor.receiveShadow = true;
  scene.add(basinFloor);

  const rimGeos: THREE.BufferGeometry[] = [
    cylGeo(1.1, 1.5, 2.4, 12, bx, 1.2, bz), // centre finial obstacle
  ];
  addSafeBox({ minX: bx - 1.4, maxX: bx + 1.4, minZ: bz - 1.4, maxZ: bz + 1.4, h: 2.4 });
  const rimR = 12.9;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * TWO_PI;
    // Leave wide derby entry/exit gaps at south (+z), west (-x), and north-west.
    if (Math.abs(ang - Math.PI / 2) < 0.32 || Math.abs(ang - Math.PI) < 0.32 || Math.abs(ang - 4.1) < 0.32) continue;
    const rx = bx + Math.cos(ang) * rimR;
    const rz = bz + Math.sin(ang) * rimR;
    if (roadDist(rx, rz) < ROAD_CLEAR + 1.8) continue;
    rimGeos.push(boxGeo(1.4, 1.5, 3.6, rx, 0.75, rz, -ang));
    // CX1: each rim block is 1.4 m radial x 3.6 m along the rim: a row of rounds along it (the old 1.8 m square
    // covered half). The derby gaps between blocks stay open.
    const top = heightAt(rx, rz) + 1.5;
    for (const t of [-1.1, 0, 1.1]) {
      const qx = rx - Math.sin(ang) * t, qz = rz + Math.cos(ang) * t;
      // kiln-resin-intro and tundra-intro put cameras, targets and bracken's path on the rim: those rounds stay open.
      if (RIM_OPEN.some(([ox, oz]) => Math.hypot(ox - qx, oz - qz) < 1.5)) continue;
      addBox(roundBox(qx, qz, 0.72, top));
    }
  }
  addWorld(rimGeos, new THREE.MeshStandardMaterial({ color: 0x899299, roughness: 0.85 }));
}
