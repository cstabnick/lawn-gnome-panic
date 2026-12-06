// Arm clearance: keeps the carry arms out of the torso and the hod. Ported from games/gnome-theft-auto/src/anim/armClear.ts
// without three.js. Owned by A3 (docs/roadmaps/homeward-gnome/E1-areas.md).
const ARM_X = 0.30; // packages/gnome model.ts shoulder offset
const TORSO = { top: 0.18, bottom: 0.24, y0: 0.29, y1: 0.67 };
const SHOULDER_Y = 0.62;
const LOCAL_Y = [0, -0.075, -0.15, -0.225, -0.3] as const;
const LOCAL_Z = [-0.05, 0, 0.05] as const;
const radiusAt = (y: number): number => TORSO.bottom + ((y - TORSO.y0) / (TORSO.y1 - TORSO.y0)) * (TORSO.top - TORSO.bottom);

/** Rotate (x, y, z) by Euler XYZ: apply Rz, then Ry, then Rx. */
function rotateXYZ(x: number, y: number, z: number, rx: number, ry: number, rz: number, out: number[]): void {
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  out[0] = x2;
  out[1] = y2 * cx - z2 * sx;
  out[2] = y2 * sx + z2 * cx;
}

const _p = [0, 0, 0];

/** Deepest the arm's inner face goes into the torso (m) at this rotation; <= 0 means clear. */
export function armPenetration(left: boolean, rx: number, ry: number, rz: number): number {
  const inner = left ? -0.05 : 0.05;
  const px = left ? ARM_X : -ARM_X;
  let worst = -1;
  for (const ly of LOCAL_Y) {
    for (const lz of LOCAL_Z) {
      rotateXYZ(inner, ly, lz, rx, ry, rz, _p);
      const y = SHOULDER_Y + _p[1];
      if (y < TORSO.y0 || y > TORSO.y1) continue;
      const d = radiusAt(y) - Math.hypot(px + _p[0], _p[2]);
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
