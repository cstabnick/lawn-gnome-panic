// 3D quest markers shared by quests.ts: the gold target marker, the giver ring and letter badge, and the hose visual
// for a hose-prop objective. Moved verbatim from quests.ts (no behaviour change).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { GnomeLook } from '@lawn/gnome';
import { heightAt } from '../terrain/terrain';

export const TARGET_COLOR = '#ff7a00';

/** What a target wears under the colours its definition sets, so its poster and its body always match. */
export const TARGET_BASE: GnomeLook = {
  hat: 0xffd23f, shirt: 0x5b4636, pants: 0x2c3e50, skin: 0xf1c27d, boots: 0x222222, beard: 0xdddddd,
  hair: null, freckles: false, dress: false, glasses: false, bowlCut: null,
};

/** A spinning gold marker over a target's head. */
export function makeMarker(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }),
  );
  m.rotation.x = Math.PI;
  m.position.y = 2.3;
  return m;
}

/** A glowing 3D ground ring at a quest giver. */
export function makeGiverRing(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.0, 28),
    flatLayer(new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false }), LAYER.marker),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.06;
  return m;
}

/** A floating letter sprite ('D', 'P', 'T', 'G', 'B', '!', '?') above a quest giver, in `color`. */
export function makeLetterBadge(letter: string, color = '#ffd23f'): THREE.Sprite | THREE.Mesh {
  if (typeof document === 'undefined') {
    return new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), new THREE.MeshBasicMaterial({ color }));
  }
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(18, 20, 26, 0.85)';
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter.slice(0, 1).toUpperCase(), 32, 34);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(1.2, 1.2, 1);
  return sprite;
}

interface HoseVisual {
  group: THREE.Group;
  leftSeg: THREE.Mesh;
  rightSeg: THREE.Mesh;
  bulge: THREE.Mesh;
  valve: THREE.Mesh;
}

export function buildHoseVisual(scene: THREE.Scene, x: number, z: number): HoseVisual {
  const group = new THREE.Group();
  group.position.set(x, heightAt(x, z), z);

  const hoseMat = new THREE.MeshLambertMaterial({ color: 0x2ecc71 });
  const brassMat = new THREE.MeshLambertMaterial({ color: 0xd4af37 });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xe63946 });

  const segGeo = new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8);
  segGeo.rotateZ(Math.PI / 2);

  const leftSeg = new THREE.Mesh(segGeo, hoseMat);
  leftSeg.position.set(-1.1, 0.14, 0);
  const rightSeg = new THREE.Mesh(segGeo, hoseMat);
  rightSeg.position.set(1.1, 0.14, 0);

  const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), hoseMat);
  bulge.position.set(-0.25, 0.18, 0);

  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 10), redMat);
  valve.position.set(0, 0.52, 0);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.44, 8), brassMat);
  stem.position.set(0, 0.26, 0);

  group.add(leftSeg, rightSeg, bulge, stem, valve);
  scene.add(group);
  return { group, leftSeg, rightSeg, bulge, valve };
}
