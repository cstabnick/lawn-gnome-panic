// The Anthill's flanks (FX14 B6): lived in, and clear of the run-up, the landing area, the road and the doors.
import { describe, expect, it } from 'vitest';
import { trails } from '../worldBuild/levels';
import { planMoundDressing } from './moundDressing';
import { OBSERVATORY } from './types';

const plan = planMoundDressing();
const road = (trails().find((t) => t.id === 'trail/anthill-road')?.points ?? []) as readonly (readonly [number, number])[];

function distToLine(pts: readonly (readonly [number, number])[], x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k];
    const vx = pts[k + 1][0] - ax, vz = pts[k + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1e-9)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

const spots: { what: string; x: number; z: number }[] = [
  ...plan.placements.map((p) => ({ what: p.id, x: p.x, z: p.z })),
  ...plan.paths.flatMap((p) => p.runs.flatMap((r) => r.map(([x, z]) => ({ what: `path ${p.id}`, x, z })))),
];
const { leapClear, runUp, site, antDoors } = OBSERVATORY;

describe('the Anthill flanks: dressing', () => {
  it('has at least 12 vents and 5 paths, ants, sugar, tufts and stones', () => {
    expect(plan.vents.length).toBeGreaterThanOrEqual(12);
    expect(plan.paths.filter((p) => p.runs.length > 0).length).toBeGreaterThanOrEqual(5);
    expect(plan.counts['rootwell-ant'] ?? 0).toBeGreaterThan(20);
    expect(plan.counts['sugar-cube'] ?? 0).toBeGreaterThan(2);
    expect(plan.counts['grit-heap'] ?? 0).toBeGreaterThanOrEqual(plan.vents.length);
    expect(plan.counts['grass-tuft'] ?? 0).toBeGreaterThanOrEqual(100);
    expect(plan.counts['garden-rock'] ?? 0).toBeGreaterThanOrEqual(20);
  });

  it('is deterministic', () => {
    const again = planMoundDressing();
    expect(again.placements).toEqual(plan.placements);
  });

  it('stays inside the site', () => {
    for (const s of spots) {
      expect(s.x, s.what).toBeGreaterThan(site.minX);
      expect(s.x, s.what).toBeLessThan(site.maxX);
      expect(s.z, s.what).toBeGreaterThan(site.minZ);
      expect(s.z, s.what).toBeLessThan(site.maxZ);
    }
  });

  it('keeps out of the landing area (leapClear)', () => {
    for (const s of spots) {
      const inside = s.x >= leapClear.minX && s.x <= leapClear.maxX && s.z >= leapClear.minZ && s.z <= leapClear.maxZ;
      expect(inside, `${s.what} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBe(false);
    }
  });

  it('keeps 5 m off the run-up line', () => {
    const line: [number, number][] = [[runUp.from.x, runUp.from.z], [runUp.to.x, runUp.to.z]];
    for (const s of spots) expect(distToLine(line, s.x, s.z), s.what).toBeGreaterThanOrEqual(5);
  });

  it('keeps 6 m off the road centre line', () => {
    for (const s of spots) expect(distToLine(road, s.x, s.z), `${s.what} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBeGreaterThanOrEqual(6);
  });

  it('keeps 4 m off every door', () => {
    for (const s of spots) {
      for (const d of antDoors) expect(Math.hypot(s.x - d.x, s.z - d.z), `${s.what} by ${d.id}`).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps vents off the paths', () => {
    for (const v of plan.vents) {
      for (const p of plan.paths) for (const r of p.runs) expect(distToLine(r, v.x, v.z)).toBeGreaterThan(1.5);
    }
  });
});
