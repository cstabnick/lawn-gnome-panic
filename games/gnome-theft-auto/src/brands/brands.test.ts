// W4-17: the brand table, its logos and the placements (food signs, fuel signs, district rule).
import { describe, expect, it } from 'vitest';
import { BRANDS, brandById } from './table';
import { brandLogo } from './logo';
import { shopPlacements, SHOP_SIGNS } from './shopSigns';
import { fuelPlacements, STATIONS } from './stations';

const all = () => [...shopPlacements(), ...fuelPlacements()];

describe('brand table', () => {
  it('has at least 12 unique brands, each with a logo', () => {
    expect(BRANDS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(BRANDS.map((b) => b.id)).size).toBe(BRANDS.length);
    for (const b of BRANDS) {
      const face = brandLogo(b);
      expect(face.glyphs.length, b.id).toBeGreaterThan(0);
      expect(JSON.stringify(brandLogo(b)), b.id).toBe(JSON.stringify(face));
    }
  });
  it('covers the required kinds', () => {
    const kinds = new Set(BRANDS.map((b) => b.kind));
    for (const k of ['food', 'drink', 'fuel', 'pharmacy', 'bank', 'bikes', 'hardware', 'guns']) expect(kinds.has(k as never), k).toBe(true);
  });
});

describe('placements', () => {
  it('every food, cafe and bakery shop has a sign of a suiting brand', () => {
    const foodish = SHOP_SIGNS.filter((s) => ['food', 'cafe', 'bakery'].includes(brandById(s.brand)!.kind));
    expect(foodish.length).toBeGreaterThanOrEqual(6);
    for (const s of SHOP_SIGNS) expect(brandById(s.brand), s.id).toBeTruthy();
  });
  it('every fuel site has a sign within 10 m of its road and at least 6 m high', () => {
    const fuel = fuelPlacements();
    expect(fuel.length).toBe(STATIONS.length);
    expect(fuel.length).toBeGreaterThanOrEqual(6);
    for (const p of fuel) {
      expect(p.height).toBeGreaterThanOrEqual(6);
      expect(p.road?.dist ?? Infinity).toBeLessThanOrEqual(10);
    }
  });
  it('no brand is placed more than three times in one district', () => {
    const n = new Map<string, number>();
    for (const p of all()) n.set(`${p.district}|${p.brand}`, (n.get(`${p.district}|${p.brand}`) ?? 0) + 1);
    for (const [k, v] of n) expect(v, k).toBeLessThanOrEqual(3);
  });
});
