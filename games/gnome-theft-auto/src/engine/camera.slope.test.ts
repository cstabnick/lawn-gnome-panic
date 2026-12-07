// L123: walking down a slope, the distant view shook. The look point followed the raw height over terrain facets and
// the camera, sitting over the rising ground behind, was clamped and pulled in frame by frame. The view's pitch must
// change smoothly: no back-and-forth wobble, little jerk.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createChaseCamera } from './camera';
import { heightAt, waterAt } from '../terrain/terrain';
import type { InputState, World } from '../types';

const ZERO: InputState = {
  moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, switchGun: false, reload: false, radio: false, camYaw: 0, camPitch: 0,
};

/** Steep dry spots (grade 0.45..0.9 over 2 m) on the real map, scanned on a fixed grid. */
function steepSpots(n: number): { x: number; z: number; gx: number; gz: number; g: number }[] {
  const out: { x: number; z: number; gx: number; gz: number; g: number }[] = [];
  for (let x = -1700; x <= 1700 && out.length < n; x += 37) {
    for (let z = -1700; z <= 1700 && out.length < n; z += 41) {
      if (waterAt(x, z)) continue;
      const gx = (heightAt(x + 1, z) - heightAt(x - 1, z)) / 2;
      const gz = (heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
      const g = Math.hypot(gx, gz);
      if (g > 0.45 && g < 0.9) out.push({ x, z, gx, gz, g });
    }
  }
  return out;
}

/** Walk 4 m/s straight downhill through the spot for 4 s; returns the view's pitch wobble (sign flips) and jerk. */
function walkDown(s: { x: number; z: number; gx: number; gz: number; g: number }): { reversals: number; jerk: number } {
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);
  const chase = createChaseCamera(camera);
  const world = { boxes: [], half: 1800 } as unknown as World;
  const dx = -s.gx / s.g;
  const dz = -s.gz / s.g;
  const yaw = Math.atan2(dx, dz);
  chase.yaw = yaw;
  const t = { x: s.x - dx * 6, y: 0, z: s.z - dz * 6 };
  const fwd = new THREE.Vector3();
  const dt = 1 / 60;
  let prevPitch = NaN;
  let prevRate = NaN;
  let jerk = 0;
  let reversals = 0;
  for (let i = 0; i < 240; i++) {
    t.x += dx * 4 * dt;
    t.z += dz * 4 * dt;
    t.y = heightAt(t.x, t.z);
    chase.update(dt, t, yaw, 'foot', { ...ZERO }, world);
    const pitch = Math.asin(camera.getWorldDirection(fwd).y);
    if (i > 30 && !Number.isNaN(prevPitch)) {
      const rate = pitch - prevPitch;
      if (!Number.isNaN(prevRate)) {
        jerk += Math.abs(rate - prevRate);
        if (Math.sign(rate) !== Math.sign(prevRate) && Math.abs(rate) > 2e-4 && Math.abs(prevRate) > 2e-4) reversals++;
      }
      prevRate = rate;
    }
    prevPitch = pitch;
  }
  return { reversals, jerk };
}

describe('chase camera walking down a slope (L123)', () => {
  const spots = steepSpots(3);
  it('finds steep ground to test on', () => expect(spots.length).toBe(3));
  for (let k = 0; k < 3; k++) {
    it(`steep spot ${k + 1}: the view pitch does not wobble`, () => {
      const s = spots[k];
      if (!s) return;
      const r = walkDown(s);
      expect(r.reversals, `at ${s.x},${s.z} (grade ${s.g.toFixed(2)})`).toBe(0);
      expect(r.jerk, `at ${s.x},${s.z} (grade ${s.g.toFixed(2)})`).toBeLessThan(0.06);
    });
  }
});
