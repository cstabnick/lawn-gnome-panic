import { describe, expect, it } from 'vitest';
import { TARGETS, rangeScore, scoreTargets, type HeadlessReport, type HeadlessSample } from './targets';
import { FITNESS_OBJECTIVES, computeFitness } from './optimizer';
import { createSim, DEFAULT_PARAMS } from './bridge';

const sample = (day: number, humans: number, zombies: number, animals: number, factions: number): HeadlessSample => ({
  tick: day * 1440, day, humans, zombies, animals, factions, wars: 0, republics: 0, settlements: 0, children: 0,
  warStarts: 0, siteChanges: 0, dangerous: 0.3,
});

function report(over: Partial<HeadlessReport> = {}): HeadlessReport {
  const days = [2, 5, 6, 10, 30];
  return {
    seed: 1, days: 30, regions: 16, politics: true, start: { humans: 1000, zombies: 10000, animals: 1000 },
    samples: days.map((d) => sample(d, 500, 3000, 1000, 8)), events: { 'war-start': 8, 'site-change': 3, succession: 6, coup: 3 },
    factionLifetimes: [20, 30], dangerousShare: 0.1, siteCount: 7, wallSeconds: 1, ...over,
  };
}

describe('targets', () => {
  it('scores a healthy report as in range', () => {
    const s = scoreTargets(report());
    expect(s.rows.length).toBe(TARGETS.length);
    for (const r of s.rows) expect(r.ok, r.id).toBe(true);
    expect(s.total01).toBe(1);
  });
  it('misses out-of-range values and keeps total01 in 0..1', () => {
    const s = scoreTargets(report({ samples: [sample(2, 0, 0, 0, 0), sample(30, 0, 0, 0, 0)], events: { 'war-start': 0 }, dangerousShare: 1 }));
    expect(s.rows.some((r) => !r.ok)).toBe(true);
    expect(s.total01).toBeGreaterThanOrEqual(0);
    expect(s.total01).toBeLessThanOrEqual(1);
    expect(s.rows.find((r) => r.id === 'wars.season')!.ok).toBe(false);
  });
  it('omits metrics a short run cannot answer', () => {
    const s = scoreTargets(report({ days: 3, samples: [sample(2, 140, 9000, 300, 8)], siteCount: 0 }));
    expect(s.rows.find((r) => r.id === 'danger.d30')).toBeUndefined();
    expect(s.rows.find((r) => r.id === 'sites')).toBeUndefined();
  });
  it('rangeScore falls off linearly', () => {
    expect(rangeScore(5, 0, 10)).toBe(1);
    expect(rangeScore(15, 0, 10)).toBe(0.5);
    expect(rangeScore(-100, 0, 10)).toBe(0);
  });
});

describe('gz3-targets objective', () => {
  it('is selectable and finite for a fake run', async () => {
    expect(FITNESS_OBJECTIVES.some((o) => o.id === 'gz3-targets')).toBe(true);
    const sim = await createSim(5, { ...DEFAULT_PARAMS, initialHumans: 300, initialZombies: 300, initialAnimals: 100 });
    sim.step(60);
    const v = computeFitness(sim.readStats(), 'gz3-targets');
    expect(Number.isFinite(v)).toBe(true);
  });
});
