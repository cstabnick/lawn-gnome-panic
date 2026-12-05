import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WORLD_HALF } from '../config';
import { euroBuilding } from '../eurokit/catalog';
import { planTeacupQuays } from '../pardonlin/districts/teacupQuays';
import { local } from '../pardonlin/plan';
import { SHOP_SIGNS, shopPlacements } from './shopSigns';
import { buildShopSigns } from './shopSignsBuild';
import { brandById } from './table';

const FOOD_KINDS = ['food', 'cafe', 'bakery', 'drink', 'hardware', 'fuel'];

describe('shop signs', () => {
  it('ids are unique and every brand exists with a kind that suits a shop', () => {
    expect(new Set(SHOP_SIGNS.map((s) => s.id)).size).toBe(SHOP_SIGNS.length);
    for (const s of SHOP_SIGNS) {
      const b = brandById(s.brand);
      expect(b, s.id).toBeDefined();
      expect(FOOD_KINDS, s.id).toContain(b!.kind);
    }
  });

  it('cafes get cafe brands, bakeries bakery brands, bistros cafe or food brands', () => {
    for (const s of SHOP_SIGNS) {
      const kind = brandById(s.brand)!.kind;
      if (s.shop.includes('euro-corner-cafe')) expect(kind, s.id).toBe('cafe');
      if (s.shop.includes('euro-bakery')) expect(kind, s.id).toBe('bakery');
      if (s.shop.includes('euro-bistro')) expect(['cafe', 'food'], s.id).toContain(kind);
    }
  });

  it('every food shop, cafe and bakery of the audit has a sign', () => {
    const shops = SHOP_SIGNS.map((s) => s.shop).join('|');
    for (const name of ['Route South Acorn Diner', 'The Dry Spoon', "Twine's General", "Ratchet's Mower", 'Cafe Pardon', 'euro-bakery', 'euro-bistro', 'Bodega & Sons', 'Plank & Pickle', 'Scoop & Spade', "Spun Sugar Sal's"]) {
      expect(shops, name).toContain(name);
    }
  });

  it('a brand appears at most 3 times per district', () => {
    const n = new Map<string, number>();
    for (const s of SHOP_SIGNS) n.set(`${s.district}/${s.brand}`, (n.get(`${s.district}/${s.brand}`) ?? 0) + 1);
    for (const [k, c] of n) expect(c, k).toBeLessThanOrEqual(3);
  });

  it('roadside and outer-region signs stand 6 m or more tall within 10 m of their road', () => {
    for (const s of SHOP_SIGNS.filter((q) => q.mount === 'pole' && brandById(q.brand)!.place === 'outer')) {
      expect(s.height, s.id).toBeGreaterThanOrEqual(6);
      expect(s.road, s.id).toBeDefined();
      expect(s.road!.dist, s.id).toBeLessThanOrEqual(10);
    }
  });

  it('positions are finite and in the world', () => {
    for (const s of SHOP_SIGNS) {
      for (const v of [s.x, s.z, s.yaw, s.height, s.width]) expect(Number.isFinite(v), s.id).toBe(true);
      expect(Math.abs(s.x), s.id).toBeLessThanOrEqual(WORLD_HALF + 700);
      expect(Math.abs(s.z), s.id).toBeLessThanOrEqual(WORLD_HALF + 700);
    }
    expect(shopPlacements()).toHaveLength(SHOP_SIGNS.length);
  });

  it('Pardonlin signs sit on the front wall of a real cafe, bakery or bistro of the plan', () => {
    const plan = planTeacupQuays();
    for (const s of SHOP_SIGNS.filter((q) => q.district === 'teacup-quays')) {
      const want = s.shop.match(/euro-[a-z-]+/)![0];
      const hit = plan.buildings.some((b) => {
        if (b.id !== want) return false;
        const e = euroBuilding(b.id)!;
        const [dx, dz] = local(b.x, b.z, b.yaw, 0, e.depth / 2 + 0.05);
        return Math.hypot(dx - s.x, dz - s.z) < 0.5 && Math.abs(Math.sin((b.yaw - s.yaw) / 2)) < 0.1;
      });
      expect(hit, s.id).toBe(true);
    }
  });

  it('builds a mesh group without a DOM', () => {
    const scene = new THREE.Group();
    const g = buildShopSigns(scene);
    expect(g.children).toHaveLength(SHOP_SIGNS.length);
    expect(scene.children).toContain(g);
  });
});
