import { describe, expect, it } from 'vitest';
import { AWAKE_RANGE, TIER_MID_RANGE } from './summary';
import { VISIT_PATTERN, visitBandOf, visitBlocks } from './visitTiers';

describe('visit bands', () => {
  it('maps distance to near, mid and far at the same ranges as population sweeps', () => {
    expect(visitBandOf(1)).toBe('near');
    expect(visitBandOf(AWAKE_RANGE)).toBe('near');
    expect(visitBandOf(AWAKE_RANGE + 1)).toBe('mid');
    expect(visitBandOf(TIER_MID_RANGE)).toBe('mid');
    expect(visitBandOf(TIER_MID_RANGE + 1)).toBe('far');
  });

  it('gives near blocks half the slots and far blocks a quarter', () => {
    const count = (b: string) => VISIT_PATTERN.filter((x) => x === b).length;
    expect(VISIT_PATTERN.length).toBe(8);
    expect(count('near')).toBe(4);
    expect(count('mid')).toBe(2);
    expect(count('far')).toBe(2);
  });

  it('lists every non-overlapping block exactly once across the three bands', () => {
    const regions = 16; // 32x32 chunks, 31x31 blocks
    const win = { originX: 0, originY: 0 };
    const all = (['near', 'mid', 'far'] as const).flatMap((b) => visitBlocks(regions, win, b));
    // A 2x2 window overlaps four 2x2 blocks (origins 0..1 in each axis); those are never listed.
    expect(all.length).toBe(31 * 31 - 4);
    const keys = new Set(all.map((p) => `${p.cx},${p.cy}`));
    expect(keys.size).toBe(all.length);
    for (const k of ['0,0', '1,0', '0,1', '1,1']) expect(keys.has(k)).toBe(false);
  });

  it('puts each block in the band its distance selects, and far blocks exist on a large world', () => {
    const regions = 16;
    const win = { originX: 0, originY: 0 };
    for (const p of visitBlocks(regions, win, 'near')) expect(Math.max(p.cx - 1, p.cy - 1, 0)).toBeLessThanOrEqual(AWAKE_RANGE);
    expect(visitBlocks(regions, win, 'far').length).toBeGreaterThan(0);
  });
});
