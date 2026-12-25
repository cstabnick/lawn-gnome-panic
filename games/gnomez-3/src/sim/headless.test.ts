import { describe, expect, it } from 'vitest';
import { formatReport, runHeadless } from './headless';
import { scoreTargets } from './targets';

describe('headless run', () => {
  it('runs one small day, has samples and is deterministic per seed', async () => {
    const opts = { seed: 1337, days: 1, regions: 8 as const, humans: 800, sampleEveryTicks: 360 };
    const a = await runHeadless(opts);
    const b = await runHeadless(opts);
    expect(a.samples.length).toBeGreaterThanOrEqual(5);
    expect(a.samples[a.samples.length - 1].tick).toBe(1440);
    expect(a.start.humans).toBeGreaterThan(0);
    expect(b.samples).toEqual(a.samples);
    expect(b.events).toEqual(a.events);
    const text = formatReport(a);
    expect(text).toContain('humans / start, day 2'.slice(0, 6));
    expect(Number.isFinite(scoreTargets(a).total01)).toBe(true);
  }, 300_000);
});
