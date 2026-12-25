import { describe, expect, it } from 'vitest';
import { createWater } from './water';
import type { FarBedsLevel, PaintDoc } from './index';
import { CREEK_RISE, SHALLOW_MAX, WADE_MAX } from '../config';
import levelJson from '../data/far-beds-1.level.json';

const level = levelJson as unknown as FarBedsLevel;
const rows = level.data.creek;

// Channel formula from E1-areas.md "Shared facts": ground = bedY(zc) + depth0 * (d / hw)^2 in the channel, 4 outside.
const bedY = (z: number) => 0.5 - 0.5 * (z + 90) / 200;
function channelHeight(x: number, z: number): number {
  let best = { d: Infinity, zc: z, hw: 1, depth0: 0 };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [ax, az, ahw, ad] = rows[i];
    const [bx, bz, bhw, bd] = rows[i + 1];
    const abx = bx - ax, abz = bz - az;
    const len2 = abx * abx + abz * abz;
    const t = Math.min(1, Math.max(0, ((x - ax) * abx + (z - az) * abz) / len2));
    const qx = ax + t * abx, qz = az + t * abz;
    const d = Math.hypot(x - qx, z - qz);
    if (d < best.d) best = { d, zc: qz, hw: ahw + (bhw - ahw) * t, depth0: ad + (bd - ad) * t };
  }
  if (best.d > best.hw) return 4;
  return bedY(best.zc) + best.depth0 * (best.d / best.hw) ** 2;
}

const paint: PaintDoc = {
  ground: [], cover: [], pits: [], props: [],
  puddles: [[-85, -10, 2, 0.2]],
};

const water = createWater(level, paint, channelHeight);

describe('creek depth', () => {
  it('ford is shallow at level 0 and wades then deep as the creek rises', () => {
    const d0 = water.waterAt(0, 0, 0).depth;
    expect(d0).toBeCloseTo(0.10, 2);
    expect(d0).toBeLessThan(SHALLOW_MAX);
    expect(water.waterAt(0, 0, 0.15).depth).toBeCloseTo(0.25, 2);
    expect(water.waterAt(0, 0, 0.15).depth).toBeGreaterThan(SHALLOW_MAX);
    expect(water.waterAt(0, 0, 0.15).depth).toBeLessThan(WADE_MAX);
    expect(water.waterAt(0, 0, 0.18).depth).toBeCloseTo(0.28, 2);
    expect(water.waterAt(0, 0, 0.26).depth).toBeCloseTo(0.36, 2);
    expect(water.waterAt(0, 0, 0.26).depth).toBeGreaterThan(WADE_MAX);
  });

  it('narrows is deep at level 0', () => {
    expect(water.waterAt(5, -45, 0).depth).toBeCloseTo(0.8, 2);
  });

  it('spillford is dry with no current', () => {
    const s = water.waterAt(30, 5, 0);
    expect(s.depth).toBe(0);
    expect(s.current).toEqual([0, 0]);
  });
});

describe('creek current', () => {
  it('points mostly downstream (+z) and grows with the rise', () => {
    const c0 = water.waterAt(0, 0, 0).current;
    const c1 = water.waterAt(0, 0, 0.18).current;
    expect(c0[1]).toBeGreaterThan(0.9 * Math.hypot(c0[0], c0[1]));
    expect(Math.hypot(c1[0], c1[1])).toBeGreaterThan(Math.hypot(c0[0], c0[1]));
    expect(Math.hypot(c1[0], c1[1])).toBeCloseTo(Math.hypot(c0[0], c0[1]) * (1 + 0.18 / CREEK_RISE), 5);
  });
});

describe('puddles', () => {
  it('returns the puddle depth at its centre, flat current', () => {
    const s = water.waterAt(-85, -10, 0);
    expect(s.depth).toBeCloseTo(0.2, 6);
    expect(s.current).toEqual([0, 0]);
    expect(s.surfaceY).toBeCloseTo(channelHeight(-85, -10) + 0.2, 6);
  });

  it('a puddle rises with the creek', () => {
    expect(water.waterAt(-85, -10, 0.18).depth).toBeCloseTo(0.2 + 0.09, 6);
  });
});
