import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PORTRAIT_FRAME, portraitLift, sizedView } from './camera';

const W = 390;
const H = 844;
const CLUSTER_TOP = H - 310;

describe('portraitLift', () => {
  it('lifts nothing when the base is already above the wanted line', () => {
    expect(portraitLift(300, CLUSTER_TOP, H)).toBe(0);
  });

  it('lifts the base to clearPx above the cluster top', () => {
    expect(portraitLift(560, CLUSTER_TOP, H)).toBeCloseTo(560 - (CLUSTER_TOP - PORTRAIT_FRAME.clearPx), 5);
  });

  it('long vehicles clear the boost bar by a larger margin (G7 N6)', () => {
    const short = portraitLift(560, CLUSTER_TOP, H, 1.6);
    const long = portraitLift(560, CLUSTER_TOP, H, 3.2);
    expect(long - short).toBeCloseTo(PORTRAIT_FRAME.longClearPx - PORTRAIT_FRAME.clearPx, 5);
  });

  it('caps the lift at maxFrac of the height', () => {
    expect(portraitLift(H, CLUSTER_TOP, H)).toBeCloseTo(PORTRAIT_FRAME.maxFrac * H, 5);
  });
});

describe('portrait drive framing', () => {
  const cases = [
    { name: 'small car', size: { radius: 1.6, height: 1.5 } },
    { name: 'Combine', size: { radius: 3.2, height: 3.6 } },
  ];
  for (const c of cases) {
    it(`${c.name}: the base ends above the cluster`, () => {
      const cam = new THREE.PerspectiveCamera(62, W / H, 0.1, 500);
      const v = sizedView('drive', c.size);
      // Behind the target (at the origin) along -z, looking at the look point, as the chase view does.
      const look = new THREE.Vector3(0, v.lookHeight, 0);
      cam.position.set(0, look.y + Math.sin(v.pitch) * v.dist, -Math.cos(v.pitch) * v.dist);
      cam.lookAt(look);
      cam.updateMatrixWorld(true);
      const screenY = (): number => (1 - new THREE.Vector3(0, 0, 0).project(cam).y) * 0.5 * H;
      const lift = portraitLift(screenY(), CLUSTER_TOP, H);
      cam.setViewOffset(W, H, 0, lift, W, H);
      cam.updateProjectionMatrix();
      expect(screenY()).toBeLessThan(CLUSTER_TOP);
      expect(screenY()).toBeLessThanOrEqual(CLUSTER_TOP - PORTRAIT_FRAME.clearPx + 0.5);
    });
  }
});
