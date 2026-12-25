import { describe, expect, it } from 'vitest';
import { renderAttack, renderFinisher, renderHeavyHit, renderHeavySwing, renderHurtHit } from './synth';

const SR = 44100;

const renders: Array<[string, (sr: number) => Float32Array]> = [
  ['renderHeavySwing', renderHeavySwing],
  ['renderHeavyHit', renderHeavyHit],
  ['renderFinisher', renderFinisher],
  ['renderHurtHit', renderHurtHit],
];

describe('combat sound recipes', () => {
  for (const [name, render] of renders) {
    it(`${name}: non-empty, finite, within -1..1`, () => {
      const s = render(SR);
      expect(s.length).toBeGreaterThan(0);
      for (const v of s) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(-1);
        expect(v).toBeLessThanOrEqual(1);
      }
    });

    it(`${name}: deterministic across two calls`, () => {
      const a = render(SR);
      const b = render(SR);
      expect(a.length).toBe(b.length);
      for (let i = 0; i < a.length; i++) expect(a[i]).toBe(b[i]);
    });
  }

  it('renderHeavyHit is longer than renderAttack(true)', () => {
    expect(renderHeavyHit(SR).length).toBeGreaterThan(renderAttack(true, SR).length);
  });
});
