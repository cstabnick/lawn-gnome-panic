// Hat Watch pure mesh builders (lightbars, HOA ring, roadblock cones). Moved verbatim from police.ts (epic 7).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';

/** A two-lamp light bar group (positioned at barY) and its materials, so the pursuit can flash them. */
export function buildLightbar(barY: number): { group: THREE.Group; red: THREE.MeshBasicMaterial; blue: THREE.MeshBasicMaterial } {
  const barGroup = new THREE.Group();
  barGroup.position.set(0, barY, 0.1);
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x2266ff });
  const redLamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), redMat);
  redLamp.position.x = -0.18;
  const blueLamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), blueMat);
  blueLamp.position.x = 0.18;
  barGroup.add(redLamp, blueLamp);
  return { group: barGroup, red: redMat, blue: blueMat };
}

/** The gold ring under the HOA van (11.4 to 12 m radius), pulsed while it is chasing. */
export function buildHoaRing(): THREE.Mesh {
  const geo = new THREE.RingGeometry(11.4, 12.0, 40);
  geo.rotateX(-Math.PI / 2);
  const mat = flatLayer(new THREE.MeshBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), LAYER.marker);
  const ring = new THREE.Mesh(geo, mat);
  ring.position.y = 0.08;
  return ring;
}

/** The shared geometry and material for a roadblock's traffic cones. */
export function coneKit(): { geo: THREE.ConeGeometry; mat: THREE.MeshStandardMaterial } {
  const geo = new THREE.ConeGeometry(0.28, 0.7, 8);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.6 });
  return { geo, mat };
}
