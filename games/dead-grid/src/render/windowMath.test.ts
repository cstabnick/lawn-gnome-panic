import { describe, expect, it } from 'vitest';
import { clampCameraToWorld, fogRects, rebaseCamera } from './windowMath';

describe('rebaseCamera', () => {
  it('moves cx by -512 when the origin shifts by +512, keeping the world point fixed', () => {
    const before = { cx: 300, cy: 200 };
    const after = rebaseCamera(before.cx, before.cy, 0, 0, 512, 0);
    expect(after.cx).toBe(before.cx - 512);
    expect(after.cy).toBe(before.cy);
    // cameraWorld-equivalent (cx + origin) is unchanged
    expect(after.cx + 512).toBe(before.cx + 0);
  });

  it('keeps world position under camera for arbitrary origin moves', () => {
    const r = rebaseCamera(100, -40, 1024, 512, 0, 1024);
    expect(r.cx + 0).toBe(100 + 1024);
    expect(r.cy + 1024).toBe(-40 + 512);
  });
});

describe('clampCameraToWorld', () => {
  it('clamps to world bounds plus margin', () => {
    // origin (0,0), world 4096, margin 60: x in [-60, 4156]
    expect(clampCameraToWorld(-500, 5000, 0, 0, 4096, 60, null)).toEqual({ cx: -60, cy: 4156 });
    expect(clampCameraToWorld(1000, 1000, 0, 0, 4096, 60, null)).toEqual({ cx: 1000, cy: 1000 });
  });

  it('the box wins over the world bounds', () => {
    const box = { x0: 100, y0: 100, x1: 200, y1: 200 };
    expect(clampCameraToWorld(0, 0, 0, 0, 4096, 60, box)).toEqual({ cx: 100, cy: 100 });
    expect(clampCameraToWorld(900, 900, 0, 0, 4096, 60, box)).toEqual({ cx: 200, cy: 200 });
    expect(clampCameraToWorld(150, 150, 0, 0, 4096, 60, box)).toEqual({ cx: 150, cy: 150 });
  });

  it('uses window-local bounds for a shifted origin', () => {
    // origin 512, world 4096: local x in [-512-60, 4096-512+60]
    expect(clampCameraToWorld(-10000, 0, 512, 0, 4096, 60, null).cx).toBe(-572);
    expect(clampCameraToWorld(10000, 0, 512, 0, 4096, 60, null).cx).toBe(3644);
  });

  it('does not return NaN for non-finite inputs', () => {
    const r = clampCameraToWorld(NaN, Infinity, NaN, -Infinity, 4096, NaN, {
      x0: NaN,
      y0: 0,
      x1: 10,
      y1: 10,
    });
    expect(Number.isNaN(r.cx)).toBe(false);
    expect(Number.isNaN(r.cy)).toBe(false);
    expect(Number.isFinite(r.cx)).toBe(true);
    expect(Number.isFinite(r.cy)).toBe(true);
  });
});

describe('fogRects', () => {
  it('computes world and window rects for origin (512, 0) and world 4096', () => {
    const f = fogRects(512, 0, 4096, 1024, 1024);
    expect(f.world).toEqual({ x0: -512, y0: 0, x1: 3584, y1: 4096 });
    expect(f.window).toEqual({ x0: 0, y0: 0, x1: 1024, y1: 1024 });
  });

  it('does not produce NaN for negative or non-finite inputs', () => {
    const f = fogRects(-100, NaN, -5, Infinity, -1);
    for (const r of [f.world, f.window]) {
      for (const v of Object.values(r)) {
        expect(Number.isNaN(v)).toBe(false);
        expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});
