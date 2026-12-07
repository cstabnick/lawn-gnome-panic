// 1. The Compost Heap.
// Setpiece builder "compost-heap": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { addGroundToGeometry } from '../../../terrain/terrainMesh';
import { LAYER, flatLayer } from '@lawn/depth';
import { boxGeo, cylGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildCompostHeap(ctx: ScatterCtx, m: WorldMarker): void {
  const { scene, flickers, addSafeBox, addWorld, addSteam } = ctx;
  const cx = m.x, cz = m.z;
  const heapPad = new THREE.Mesh(
    addGroundToGeometry(new THREE.CircleGeometry(19, 28).rotateX(-Math.PI / 2).translate(cx, 0.015, cz)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x4b3b23, roughness: 1 }), LAYER.area),
  );
  heapPad.receiveShadow = true;
  scene.add(heapPad);

  // Steaming mulch mounds (the mounds themselves are props).
  for (const [mx, mz] of [[cx - 10, cz - 8], [cx + 11, cz - 7], [cx - 9, cz + 10], [cx + 9, cz + 11]] as [number, number][]) {
    addSteam(mx, mz, 2, 4.5);
  }

  // Rusted wheelbarrow cranes.
  const rustGeos: THREE.BufferGeometry[] = [];
  const steelGeos: THREE.BufferGeometry[] = [];
  for (const [kx, kz, ry] of [[cx - 7, cz + 3, 0.5], [cx + 8, cz - 3, -2.4]] as [number, number, number][]) {
    rustGeos.push(
      boxGeo(1.1, 8.2, 1.1, kx, 4.1, kz, ry),
      boxGeo(0.7, 0.7, 6.2, kx + Math.sin(ry) * 2.2, 7.6, kz + Math.cos(ry) * 2.2, ry, -0.25),
    );
    steelGeos.push(
      cylGeo(0.06, 0.06, 3.6, 6, kx + Math.sin(ry) * 4.4, 5.4, kz + Math.cos(ry) * 4.4),
      boxGeo(1.4, 0.9, 1.9, kx + Math.sin(ry) * 4.4, 3.3, kz + Math.cos(ry) * 4.4, ry),
    );
    addSafeBox({ minX: kx - 0.9, maxX: kx + 0.9, minZ: kz - 0.9, maxZ: kz + 0.9, h: 8.4 });
  }
  // Black Dew refinery tanks at the north side of the heap.
  const tx = cx, tz = cz - 12;
  steelGeos.push(
    cylGeo(1.6, 1.6, 7.2, 14, tx - 2.6, 2.1, tz, 0, 0, Math.PI / 2),
    cylGeo(1.6, 1.6, 7.2, 14, tx + 2.6, 2.1, tz, 0, 0, Math.PI / 2),
    cylGeo(1.1, 1.3, 6.5, 12, tx, 3.25, tz - 2.4),
    boxGeo(9.2, 0.4, 0.4, tx, 4.2, tz - 1.2),
  );
  rustGeos.push(
    boxGeo(1.2, 1.2, 3.4, tx - 3.6, 0.6, tz),
    boxGeo(1.2, 1.2, 3.4, tx + 3.6, 0.6, tz),
  );
  addSafeBox({ minX: tx - 6.4, maxX: tx + 6.4, minZ: tz - 3.6, maxZ: tz + 2.0, h: 6.5 });
  const amberBands = new THREE.MeshStandardMaterial({ color: 0xe39424, emissive: 0x703b00, emissiveIntensity: 0.45 });
  addWorld([
    cylGeo(1.66, 1.66, 0.45, 14, tx - 2.6, 2.1, tz, 0, 0, Math.PI / 2),
    cylGeo(1.66, 1.66, 0.45, 14, tx + 2.6, 2.1, tz, 0, 0, Math.PI / 2),
  ], amberBands);
  addWorld(rustGeos, new THREE.MeshStandardMaterial({ color: 0x8a4726, roughness: 0.9 }));
  addWorld(steelGeos, new THREE.MeshStandardMaterial({ color: 0x4b4f54, roughness: 0.65, metalness: 0.35 }));

  // Glowing steam-vent pad (non-solid so bikes/mowers can roll straight across).
  const vx = cx, vz = cz + 4;
  const grate = new THREE.Mesh(
    addGroundToGeometry(new THREE.CylinderGeometry(3.1, 3.4, 0.08, 24).translate(vx, 0.04, vz)),
    new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.7 }),
  );
  grate.receiveShadow = true;
  scene.add(grate);
  const ventMat = flatLayer(new THREE.MeshStandardMaterial({ color: 0x8bf5cc, emissive: 0x35c998, emissiveIntensity: 0.85 }), LAYER.marking);
  scene.add(new THREE.Mesh(addGroundToGeometry(new THREE.RingGeometry(1.4, 2.4, 24).rotateX(-Math.PI / 2).translate(vx, 0.085, vz)), ventMat));
  flickers.push({ mat: ventMat, base: 0.85, amp: 0.25, speed: 3.4 });
  addSteam(vx, vz, 5, 6.2);
}
