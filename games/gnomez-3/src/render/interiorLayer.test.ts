import { describe, expect, it } from 'vitest';
import { ZONE_OUTLINE, lotCacheKey, visibleLots } from './interiorLayer';
import type { Lot } from '../world/types';

function lot(id: number, x: number, y: number, w: number, h: number, seed = 1): Lot {
  return { id, x, y, w, h, zone: 'res', door: 0, seed };
}

describe('visibleLots', () => {
  const lots = [lot(1, 0, 0, 10, 10), lot(2, 20, 20, 5, 5), lot(3, 8, 8, 4, 4), lot(4, 100, 100, 3, 3)];

  it('returns only lots whose rect intersects the rect', () => {
    const ids = visibleLots(lots, 5, 5, 25, 25).map((l) => l.id);
    expect(ids).toEqual([1, 2, 3]);
  });

  it('treats edge touching as not intersecting', () => {
    // lot 1 spans x 0..10; a rect starting at x=10 only touches its right edge
    expect(visibleLots([lot(1, 0, 0, 10, 10)], 10, 0, 20, 10)).toEqual([]);
    expect(visibleLots([lot(1, 0, 0, 10, 10)], -5, 10, 5, 20)).toEqual([]);
    expect(visibleLots([lot(1, 0, 0, 10, 10)], 9, 9, 20, 20)).toHaveLength(1);
  });

  it('preserves input order', () => {
    const ids = visibleLots(lots, -1000, -1000, 1000, 1000).map((l) => l.id);
    expect(ids).toEqual([1, 2, 3, 4]);
  });
});

describe('visibleLots past the window edge', () => {
  it('keeps a lot that sticks out past x=1024 when the view covers its inside', () => {
    const edge = lot(5, 1000, 100, 60, 20);
    expect(visibleLots([edge], 900, 0, 1024, 300).map((l) => l.id)).toEqual([5]);
  });

  it('skips lots entirely outside the view and never throws on them', () => {
    const outside = lot(6, 1100, 100, 40, 40);
    const inside = lot(7, 10, 10, 20, 20);
    expect(() => visibleLots([outside, inside], 0, 0, 1024, 1024)).not.toThrow();
    expect(visibleLots([outside, inside], 0, 0, 1024, 1024).map((l) => l.id)).toEqual([7]);
  });
});

describe('lotCacheKey', () => {
  it('is stable for the same lot', () => {
    expect(lotCacheKey(lot(7, 0, 0, 2, 2, 99))).toBe(lotCacheKey(lot(7, 5, 5, 3, 3, 99)));
    expect(lotCacheKey(lot(7, 0, 0, 2, 2, 99))).toBe('7:99');
  });

  it('differs by id and by seed', () => {
    expect(lotCacheKey(lot(7, 0, 0, 2, 2, 99))).not.toBe(lotCacheKey(lot(8, 0, 0, 2, 2, 99)));
    expect(lotCacheKey(lot(7, 0, 0, 2, 2, 99))).not.toBe(lotCacheKey(lot(7, 0, 0, 2, 2, 100)));
  });
});

describe('ZONE_OUTLINE', () => {
  it('has a colour for all six zones', () => {
    expect(Object.keys(ZONE_OUTLINE).sort()).toEqual(['com', 'farm', 'ind', 'mil', 'park', 'res']);
    for (const c of Object.values(ZONE_OUTLINE)) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
