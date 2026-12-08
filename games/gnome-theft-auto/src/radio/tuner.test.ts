import { describe, expect, it } from 'vitest';
import { DETUNE_FULL, DETUNE_START, damageFor } from './tuner';

describe('damageFor', () => {
  it('is 0 when healthy and 1 when nearly dead', () => {
    expect(damageFor(1)).toBe(0);
    expect(damageFor(DETUNE_START)).toBe(0);
    expect(damageFor(DETUNE_FULL)).toBe(1);
    expect(damageFor(0)).toBe(1);
  });
  it('is between 0 and 1 in the band', () => {
    for (const h of [0.3, 0.05001, 0.39]) {
      const d = damageFor(h);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
    }
    expect(damageFor(0.3)).toBeGreaterThan(0);
    expect(damageFor(0.3)).toBeLessThan(1);
    expect(damageFor(0.05)).toBe(1);
  });
  it('treats NaN as 0', () => { expect(damageFor(NaN)).toBe(0); });
  it('never increases as health rises', () => {
    let prev = Infinity;
    for (let i = 0; i <= 100; i++) {
      const d = damageFor(i / 100);
      expect(d).toBeLessThanOrEqual(prev);
      prev = d;
    }
  });
});
