import { describe, expect, it } from 'vitest';
import { REGIONS, REGION_IDS, regionAt } from '../worldBuild/levels';
import { BLEND_BAND, blendedRegionAt, regionBlendAt } from './regionBlend';

// A straight stretch of the Turfton / Dust Flats border: find an x on a row where regionAt flips.
function findBorder(z: number): number {
  let lo = 0, hi = 1700;
  const startRegion = regionAt(lo, z);
  for (let step = 8; step < 1800; step += 8) {
    if (regionAt(step, z) !== startRegion) { hi = step; lo = step - 8; break; }
  }
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (regionAt(mid, z) === startRegion) lo = mid; else hi = mid;
  }
  return lo;
}

describe('regionBlendAt', () => {
  const z = 0;
  const bx = findBorder(z);

  it('is deterministic', () => {
    for (let k = 0; k < 20; k++) {
      const x = bx - 30 + k * 3;
      expect(regionBlendAt(x, z)).toEqual(regionBlendAt(x, z));
      expect(blendedRegionAt(x, z)).toBe(blendedRegionAt(x, z));
    }
  });

  it('weight rises from 0 to 1 across the band, 0.5 on the border', () => {
    const ws: number[] = [];
    for (let d = -BLEND_BAND; d <= BLEND_BAND; d += BLEND_BAND / 4) {
      const r = regionBlendAt(bx + d, z);
      // Express as the share of the region on the +x side.
      ws.push(regionAt(bx + 1, z) === r.b ? r.w : 1 - r.w);
    }
    for (let i = 1; i < ws.length; i++) expect(ws[i]).toBeGreaterThanOrEqual(ws[i - 1] - 1e-9);
    expect(ws[0]).toBeLessThan(0.05);
    expect(ws[ws.length - 1]).toBeGreaterThan(0.95);
    expect(ws[ws.length / 2 | 0]).toBeCloseTo(0.5, 1);
  });

  it('is the plain region far from any border', () => {
    for (const id of REGION_IDS) {
      const [ox, oz] = [REGIONS[id].origin.x, REGIONS[id].origin.z];
      const r = regionBlendAt(ox, oz);
      if (regionAt(ox, oz) === id && r.a === r.b) expect(r).toEqual({ a: id, b: id, w: 0 });
    }
    const far = regionBlendAt(bx + BLEND_BAND * 3, z);
    expect(far.a).toBe(far.b);
    expect(far.w).toBe(0);
  });

  it('a border pair is symmetric', () => {
    for (const d of [2, 10, 25]) {
      const left = regionBlendAt(bx - d, z), right = regionBlendAt(bx + d, z);
      expect(left.a).toBe(right.a);
      expect(left.b).toBe(right.b);
      expect(left.w + right.w).toBeCloseTo(1, 1);
    }
  });

  it('the hard regionAt answer is untouched', () => {
    expect(regionAt(bx - 5, z)).not.toBe(regionAt(bx + 5, z));
  });
});
