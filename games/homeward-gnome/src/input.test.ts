import { describe, expect, it } from 'vitest';
import { cameraRelative, isDoubleTap } from './input';

describe('cameraRelative', () => {
  it('at yaw 0, forward is +z and right is -x (the gnome’s right)', () => {
    const fwd = cameraRelative([0, 1], 0);
    expect(fwd[0]).toBeCloseTo(0);
    expect(fwd[1]).toBeCloseTo(1);
    const right = cameraRelative([1, 0], 0);
    expect(right[0]).toBeCloseTo(-1);
    expect(right[1]).toBeCloseTo(0);
  });

  it('at yaw PI/2, forward is +x and right is +z', () => {
    const fwd = cameraRelative([0, 1], Math.PI / 2);
    expect(fwd[0]).toBeCloseTo(1);
    expect(fwd[1]).toBeCloseTo(0);
    const right = cameraRelative([1, 0], Math.PI / 2);
    expect(right[0]).toBeCloseTo(0);
    expect(right[1]).toBeCloseTo(1);
  });
});

describe('isDoubleTap', () => {
  it('is true for two presses within 0.3 s', () => {
    expect(isDoubleTap(1000, 1200)).toBe(true);
    expect(isDoubleTap(1000, 1300)).toBe(true);
  });

  it('is false for a slow second press, a first press, or a same-instant repeat', () => {
    expect(isDoubleTap(1000, 1301)).toBe(false);
    expect(isDoubleTap(-Infinity, 1000)).toBe(false);
    expect(isDoubleTap(1000, 1000)).toBe(false);
  });
});
