import { describe, expect, it } from 'vitest';
import { mownLines, planTallGrass } from './tallGrass';
import { CLEARINGS, LONG_MEADOW, MOWER_STRIPE, MOWN_STRIP, inRect } from './clearings';
import { UNMOWN_HIDES } from '../living/config';

const LOOKS = [[-1160, -1665], [-560, -1640], [-1695, -1400]] as const;

function lineDist(x: number, z: number, pts: readonly (readonly [number, number])[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

describe('planTallGrass', () => {
  const plan = planTallGrass();

  it('is deterministic', () => {
    expect(plan.length).toBeGreaterThan(0);
    expect(plan[0]).toEqual({ ...plan[0] });
    expect(plan.slice(0, 50).map((c) => c.x)).toEqual(planTallGrass().slice(0, 50).map((c) => c.x));
  });
  it('keeps clear of every clearing and the mower stripe', () => {
    for (const c of plan) {
      for (const cl of CLEARINGS) expect(Math.hypot(c.x - cl.x, c.z - cl.z)).toBeGreaterThan(cl.r);
      expect(inRect(MOWER_STRIPE, c.x, c.z)).toBe(false);
    }
  });
  it('leaves each trail a mown band', () => {
    for (const l of mownLines()) {
      for (const c of plan) expect(lineDist(c.x, c.z, l.pts) - l.half).toBeGreaterThanOrEqual(MOWN_STRIP - 1e-6);
    }
  });
  it('keeps each hide view low', () => {
    UNMOWN_HIDES.forEach((h, i) => {
      const dx = LOOKS[i][0] - h.x, dz = LOOKS[i][1] - h.z, len = Math.hypot(dx, dz);
      for (const c of plan) {
        const vx = c.x - h.x, vz = c.z - h.z;
        const along = (vx * dx + vz * dz) / len;
        const perp = Math.abs(vx * dz - vz * dx) / len;
        if (along >= 0 && along <= 30 && perp <= 4) expect(c.h).toBeLessThanOrEqual(0.6);
      }
    });
  });
  it('is dense in the Long Meadow and bounded overall', () => {
    expect(plan.filter((c) => inRect(LONG_MEADOW, c.x, c.z)).length).toBeGreaterThanOrEqual(10000);
    expect(plan.length).toBeLessThan(120000);
  });
});
