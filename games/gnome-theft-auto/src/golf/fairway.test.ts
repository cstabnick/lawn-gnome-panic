// The fairway shapes: inside the scenery band, varying width, smooth, reaching the green, and the lie follows them.
import { describe, expect, it } from 'vitest';
import { fairwayAt, fairwaySamples, inFairway } from './fairway';
import { HOLES, distToLine } from './types';

describe('fairway shapes', () => {
  it('keeps every edge inside the band scenery avoids (outside the green zone)', () => {
    for (const h of HOLES) {
      for (const p of fairwaySamples(h)) {
        if (Math.hypot(p.x - h.green.x, p.z - h.green.z) < h.green.r + 3) continue;
        for (const sg of [-1, 1]) {
          const d = distToLine(h.path, p.x + p.nx * p.half * sg, p.z + p.nz * p.half * sg).dist;
          expect(d, `hole ${h.number} s=${p.s}`).toBeLessThanOrEqual(h.fairwayWidth / 2 + 1e-6);
        }
      }
    }
  });

  it('varies in width on every par 4 and 5', () => {
    for (const h of HOLES.filter((x) => x.par >= 4)) {
      const halves = fairwaySamples(h).map((p) => p.half);
      expect(Math.max(...halves) / Math.min(...halves), `hole ${h.number}`).toBeGreaterThan(1.8);
    }
  });

  it('turns smoothly, and reaches the green', () => {
    for (const h of HOLES) {
      const P = fairwaySamples(h);
      for (let i = 2; i < P.length; i++) {
        const a = Math.atan2(P[i - 1].z - P[i - 2].z, P[i - 1].x - P[i - 2].x);
        const b = Math.atan2(P[i].z - P[i - 1].z, P[i].x - P[i - 1].x);
        let d = Math.abs(b - a);
        if (d > Math.PI) d = 2 * Math.PI - d;
        expect((d * 180) / Math.PI, `hole ${h.number} sample ${i}`).toBeLessThan(12);
      }
      const last = P[P.length - 1];
      expect(Math.hypot(last.x - h.green.x, last.z - h.green.z)).toBeLessThanOrEqual(h.green.r + 1.5);
      expect(last.half).toBeGreaterThanOrEqual(h.green.r + 1);
    }
  });

  it('inFairway is true on the centreline and false just outside an edge', () => {
    for (const h of HOLES) {
      const P = fairwaySamples(h);
      for (let i = 1; i < P.length - 1; i += 3) {
        const mx = (P[i].x + P[i + 1].x) / 2, mz = (P[i].z + P[i + 1].z) / 2;
        expect(inFairway(h, mx, mz), `hole ${h.number} mid ${i}`).toBe(true);
        expect(fairwayAt(mx, mz)).toBe(true);
        const out = P[i].half + 1;
        for (const sg of [-1, 1]) {
          const x = P[i].x + P[i].nx * out * sg, z = P[i].z + P[i].nz * out * sg;
          expect(inFairway(h, x, z), `hole ${h.number} outside ${i}`).toBe(false);
        }
      }
    }
  });
});
