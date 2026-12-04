// FX10: shops belong on the high streets, homes elsewhere, and no joke name repeats within 150 m.
import { describe, expect, it } from 'vitest';
import { planOldTown, SHOP_NAMES, SIDE_MIX, BACK_MIX } from './oldTown';
import { planLeftBank, PLAQUES, HOME_MIX, ATELIER_MIX, YARD_MIX } from './leftBank';
import { planTeacupQuays } from './teacupQuays';
import { BUILDING_BANNERS, HOUSE_PLAQUES } from './teacupQuays.data';
import type { DistrictPlan } from '../plan';

const SHOPFRONTS = new Set([
  'euro-shopfront-cheese', 'euro-shopfront-chemist', 'euro-shopfront-antiques', 'euro-bakery', 'euro-bistro', 'euro-corner-cafe',
]);

function jokesWithin150(plan: DistrictPlan, jokes: Set<string>): string[] {
  const hits = plan.signs.filter((s) => (s.kind === 'banner' || s.kind === 'plaque') && jokes.has(s.text));
  const bad: string[] = [];
  for (let i = 0; i < hits.length; i++) {
    for (let j = i + 1; j < hits.length; j++) {
      if (hits[i].text === hits[j].text && Math.hypot(hits[i].x - hits[j].x, hits[i].z - hits[j].z) < 150) bad.push(hits[i].text);
    }
  }
  return bad;
}

const flat = (...lists: (readonly string[])[]): Set<string> => new Set(lists.flat());

describe('FX10 shops and names', () => {
  const oldTown = planOldTown();
  const leftBank = planLeftBank();
  const teacup = planTeacupQuays();

  it('prints the building counts per district', () => {
    for (const [n, p] of [['old-town', oldTown], ['left-bank', leftBank], ['teacup', teacup]] as const) {
      const c: Record<string, number> = {};
      for (const b of p.buildings) c[b.id] = (c[b.id] ?? 0) + 1;
      expect(Object.keys(c).length).toBeGreaterThan(3);
      void n;
    }
  });

  it('side, back, yard and atelier mixes hold no shopfronts', () => {
    for (const mix of [SIDE_MIX, BACK_MIX, HOME_MIX, ATELIER_MIX, YARD_MIX]) {
      expect(mix.filter((id) => SHOPFRONTS.has(id))).toEqual([]);
    }
  });

  it('no joke name twice within 150 m', () => {
    expect(jokesWithin150(oldTown, flat(...Object.values(SHOP_NAMES)))).toEqual([]);
    expect(jokesWithin150(leftBank, flat(...Object.values(PLAQUES)))).toEqual([]);
    expect(jokesWithin150(teacup, flat(...Object.values(BUILDING_BANNERS), HOUSE_PLAQUES))).toEqual([]);
  });

  it('the Left Bank has fewer than 40 antiques shops', () => {
    expect(leftBank.buildings.filter((b) => b.id === 'euro-shopfront-antiques').length).toBeLessThan(40);
  });

  it('homes outnumber shopfronts in the Old Town side rows and the Left Bank', () => {
    const shops = (p: DistrictPlan): number => p.buildings.filter((b) => SHOPFRONTS.has(b.id)).length;
    expect(shops(leftBank)).toBeLessThan(leftBank.buildings.length * 0.3);
    expect(shops(oldTown)).toBeLessThan(oldTown.buildings.length * 0.4);
  });
});
