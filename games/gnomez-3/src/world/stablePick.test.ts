import { describe, expect, it } from 'vitest';
import { stablePick, stableRank, stableUnit } from './stablePick';

const ids = (n: number): { id: string }[] => Array.from({ length: n }, (_, i) => ({ id: `c${i}` }));

describe('stablePick', () => {
  it('is deterministic and ignores list order', () => {
    const a = ids(12);
    const b = [...a].reverse();
    for (let k = 0; k < 200; k++) expect(stablePick(7, k, a)!.id).toBe(stablePick(7, k, b)!.id);
  });

  it('adding a candidate only moves the slots the new one wins', () => {
    const before = ids(10);
    const after = [...before, { id: 'new' }];
    let moved = 0;
    for (let k = 0; k < 4000; k++) {
      const p = stablePick(99, k, before)!.id;
      const q = stablePick(99, k, after)!.id;
      if (p !== q) { expect(q).toBe('new'); moved++; }
    }
    // About 1 in 11 should move.
    expect(moved).toBeGreaterThan(4000 / 11 * 0.7);
    expect(moved).toBeLessThan(4000 / 11 * 1.3);
  });

  it('follows the weights', () => {
    const c = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }, { id: 'z', weight: 0 }];
    let a = 0;
    for (let k = 0; k < 4000; k++) {
      const p = stablePick(1, k, c)!.id;
      expect(p).not.toBe('z');
      if (p === 'a') a++;
    }
    expect(a / 4000).toBeGreaterThan(0.7);
    expect(a / 4000).toBeLessThan(0.8);
  });

  it('empty and all-zero lists give undefined; rank drops zero weights', () => {
    expect(stablePick(1, 1, [])).toBeUndefined();
    expect(stablePick(1, 1, [{ id: 'x', weight: 0 }])).toBeUndefined();
    expect(stableRank(1, 1, [{ id: 'x', weight: 0 }, { id: 'y' }]).map((c) => c.id)).toEqual(['y']);
  });

  it('stableUnit is in (0, 1]', () => {
    for (let k = 0; k < 1000; k++) {
      const u = stableUnit(k, k * 3, 'id');
      expect(u).toBeGreaterThan(0);
      expect(u).toBeLessThanOrEqual(1);
    }
  });
});
