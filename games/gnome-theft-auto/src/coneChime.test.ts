// The Cone Van chime. Run: npx vitest run games/gnome-theft-auto/src/coneChime.test.ts
import { describe, expect, it } from 'vitest';
import { CONE_CHIME } from './engine/audio';

describe('CONE_CHIME', () => {
  it('is a short, quiet, slightly wrong tune', () => {
    expect(CONE_CHIME.length).toBeGreaterThanOrEqual(4);
    expect(CONE_CHIME.length).toBeLessThanOrEqual(6);
    for (const n of CONE_CHIME) {
      for (const v of [n.freq, n.start, n.dur, n.gain]) expect(Number.isFinite(v)).toBe(true);
      expect(n.gain).toBeLessThanOrEqual(0.35);
    }
    expect(Math.max(...CONE_CHIME.map((n) => n.start + n.dur))).toBeLessThanOrEqual(1.2);
    const cents = (f: number): number => {
      const semis = 12 * Math.log2(f / 440);
      return Math.abs(semis - Math.round(semis)) * 100;
    };
    expect(CONE_CHIME.some((n) => cents(n.freq) > 30)).toBe(true);
  });
});
