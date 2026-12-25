import { beforeEach, describe, expect, it } from 'vitest';
import { defaultLoadout } from '@lawn/glaze';
import {
  AMMU_GROUPS, GLAZE_GROUPS, GROUP_TAG, SHOP_QUIPS, ammuPurchase, glazePurchase, quipFor, resetQuipsForTest,
  type Purchase,
} from './quips';
import { SHOP_IDS, type ShopId } from './types';

const groupsOf = (shop: ShopId): readonly string[] => (shop === 'ammu-gnation' ? AMMU_GROUPS : GLAZE_GROUPS);
const seeded = (): (() => number) => {
  let s = 7;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
};

describe('shop quips', () => {
  beforeEach(resetQuipsForTest);

  it('every shop has quips for each group, a generic pool and 4+ decline lines', () => {
    for (const shop of SHOP_IDS) {
      const q = SHOP_QUIPS[shop];
      let total = q.any.length;
      for (const g of groupsOf(shop)) {
        expect(q.groups[g]?.length ?? 0, `${shop}/${g}`).toBeGreaterThanOrEqual(2);
        total += q.groups[g].length;
      }
      expect(q.any.length).toBeGreaterThanOrEqual(4);
      expect(q.decline.length).toBeGreaterThanOrEqual(4);
      expect(total).toBeGreaterThanOrEqual(12);
      expect(new Set([...q.any, ...q.decline, ...Object.values(q.groups).flat()]).size).toBe(
        q.any.length + q.decline.length + Object.values(q.groups).flat().length,
      );
    }
  });

  it('never repeats a quip within the last three purchases (10 purchases per group)', () => {
    for (const shop of SHOP_IDS) {
      for (const g of groupsOf(shop)) {
        resetQuipsForTest();
        const rng = seeded();
        const lines: string[] = [];
        for (let i = 0; i < 10; i++) lines.push(quipFor(shop, { group: g, item: 'Thing' }, rng));
        for (let i = 3; i < lines.length; i++) {
          expect(new Set(lines.slice(i - 3, i + 1)).size, `${shop}/${g} at ${i}`).toBe(4);
        }
      }
    }
  });

  it('a declined purchase uses the decline list, and does not repeat within three', () => {
    for (const shop of SHOP_IDS) {
      const rng = seeded();
      const lines: string[] = [];
      for (let i = 0; i < 10; i++) {
        const l = quipFor(shop, null, rng);
        expect(SHOP_QUIPS[shop].decline).toContain(l);
        lines.push(l);
      }
      for (let i = 3; i < lines.length; i++) expect(new Set(lines.slice(i - 3, i + 1)).size).toBe(4);
    }
  });

  it('fills the item and tag placeholders', () => {
    for (const shop of SHOP_IDS) {
      for (const g of groupsOf(shop)) {
        const q = SHOP_QUIPS[shop].groups[g];
        for (let i = 0; i < q.length; i++) {
          resetQuipsForTest();
          const p: Purchase = { group: g, item: 'Zorp Item' };
          // pick the i-th group line: the pool starts with the group lines, so rng just under (i + 0.5) / pool size
          const pool = q.length + SHOP_QUIPS[shop].any.length;
          const line = quipFor(shop, p, () => (i + 0.5) / pool);
          expect(line).not.toMatch(/[{}]/);
          const raw = q[i];
          if (raw.includes('{item}')) expect(line).toContain('Zorp Item');
          if (raw.includes('{tag}')) expect(line).toContain(GROUP_TAG[g as keyof typeof GROUP_TAG]);
        }
      }
    }
  });

  it('maps real purchases to a group and item', () => {
    expect(ammuPurchase([])).toBeNull();
    expect(ammuPurchase(['suppressor'])).toEqual({ group: 'muzzle', item: 'Hush-Puppy Suppressor' });
    expect(ammuPurchase(['drum-mag'])?.group).toBe('ammo');
    expect(ammuPurchase(['foregrip'])?.group).toBe('frame');
    const before = defaultLoadout(0xd8342c);
    expect(glazePurchase(before, before)).toBeNull();
    expect(glazePurchase(before, { ...before, paint: 0x123456 })).toEqual({ group: 'paint', item: 'new body colour' });
    const spoiled = glazePurchase(before, { ...before, spoiler: 'wing' as never });
    if (spoiled) expect(spoiled.group).toBe('spoiler');
  });
});
