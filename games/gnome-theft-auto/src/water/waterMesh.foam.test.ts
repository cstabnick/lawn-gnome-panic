import { describe, expect, it } from 'vitest';
import { shoreFoamProfile } from './waterMesh';

describe('shore foam profile', () => {
  for (const [perimeter, base] of [[11000, 3.2], [900, 2.2], [3000, 2.2]] as const) {
    it(`varies in width and breaks into gaps (perimeter ${perimeter} m)`, () => {
      const prof = shoreFoamProfile(perimeter, base, 5);
      const ratios = prof.map((s) => s.width / base);
      expect(Math.max(...ratios)).toBeGreaterThan(1.35);
      expect(Math.min(...ratios)).toBeLessThan(0.65);
      const gaps = prof.filter((s) => s.alpha === 0).length / prof.length;
      expect(gaps).toBeGreaterThan(0.2);
      expect(gaps).toBeLessThan(0.4);
      for (const s of prof) expect(s.alpha).toBeLessThanOrEqual(1);
    });
  }
  it('clamps the row count', () => {
    expect(shoreFoamProfile(10, 2).length).toBeGreaterThanOrEqual(64);
    expect(shoreFoamProfile(1e6, 2).length).toBeLessThanOrEqual(2401);
  });
});
