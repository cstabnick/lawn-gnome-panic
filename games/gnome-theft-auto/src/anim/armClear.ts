// Keeps the gnome's rigid arms out of its torso. The torso is CylinderGeometry(0.18 top, 0.24 bottom, 0.38) centred at
// y 0.48 (packages/gnome/src/model.ts); the arm is a 0.1 x 0.3 x 0.1 box hanging from a shoulder pivot at (+-ARM_X, 0.62).
// Many rows tuck an arm in (hands on chest, crossed arms): applyPose clamps the arm's sideways swing so the arm's inner face
// rests against the torso instead of passing through it.
import * as THREE from 'three';
import { ARM_X } from '@lawn/gnome';

const TORSO = { top: 0.18, bottom: 0.24, y0: 0.29, y1: 0.67 };
const SHOULDER_Y = 0.62;
const LOCAL_Y = [0, -0.075, -0.15, -0.225, -0.3] as const;
const LOCAL_Z = [-0.05, 0, 0.05] as const;
const radiusAt = (y: number): number => TORSO.bottom + ((y - TORSO.y0) / (TORSO.y1 - TORSO.y0)) * (TORSO.top - TORSO.bottom);

const _e = new THREE.Euler(0, 0, 0, 'XYZ');
const _p = new THREE.Vector3();

/** Deepest the arm's inner face goes into the torso (m) at this rotation; <= 0 means clear. */
export function armPenetration(left: boolean, rx: number, ry: number, rz: number): number {
  _e.set(rx, ry, rz, 'XYZ');
  const inner = left ? -0.05 : 0.05;
  const px = left ? ARM_X : -ARM_X;
  let worst = -1;
  for (const ly of LOCAL_Y) {
    for (const lz of LOCAL_Z) {
      _p.set(inner, ly, lz).applyEuler(_e);
      const y = SHOULDER_Y + _p.y;
      if (y < TORSO.y0 || y > TORSO.y1) continue;
      const d = radiusAt(y) - Math.hypot(px + _p.x, _p.z);
      if (d > worst) worst = d;
    }
  }
  return worst;
}

/**
 * The sideways swing (z) to use for an arm at rotation (rx, ry, rz): rz itself when the arm is clear, otherwise the
 * nearest z towards outward (left > 0, right < 0) that clears the torso (0 at worst).
 */
export function clampArmZ(left: boolean, rx: number, ry: number, rz: number): number {
  const inward = left ? rz < 0 : rz > 0;
  if (!inward || armPenetration(left, rx, ry, rz) <= 0) return rz;
  let bad = rz; // penetrating
  let ok = 0; // assumed clear (hanging straight out sideways of the pivot)
  if (armPenetration(left, rx, ry, 0) > 0) return 0;
  for (let i = 0; i < 8; i++) {
    const mid = (bad + ok) / 2;
    if (armPenetration(left, rx, ry, mid) > 0) bad = mid;
    else ok = mid;
  }
  return ok;
}
