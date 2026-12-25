// W4-14 regression: Pardonlin has no open area wider than 12 m, at least 40 cyclists ride its streets, and every shop
// front has a bike rack. Regenerate the planting with GEN_FILL=1 (see fill.ts) when a district plan changes.
import { describe, expect, it } from 'vitest';
import { SHOPFRONT_IDS } from './fill';
import { buildingFootprint } from './plan';
import { PARDONLIN_RECT } from './layout';
import { findOpenAreas, OPEN_AREA_LIMIT } from './openAreas';
import { RING_CYCLISTS, STREET_CYCLISTS, streetCycleRoutes } from './life';
import { pardonlinPlans } from './plans';
import { euroBuilding } from '../eurokit/catalog';

const plans = pardonlinPlans();

describe('Pardonlin is filled up', () => {
  it('has no open area wider than 12 m', () => {
    const areas = findOpenAreas(plans, OPEN_AREA_LIMIT);
    const list = areas.slice(0, 10).map((a) => `(${a.x}, ${a.z}) r=${a.r.toFixed(1)}`).join('; ');
    expect(areas.length, `open areas left: ${list}`).toBe(0);
  });

  it('plants more than the town had (the planting is in the plans)', () => {
    const trees = plans.flatMap((p) => p.props).filter((p) => p.id === 'euro-plane-tree');
    expect(trees.length).toBeGreaterThan(1000);
  });

  it('keeps every planted prop inside the town', () => {
    for (const p of plans.flatMap((q) => q.props)) {
      expect(p.x).toBeGreaterThanOrEqual(PARDONLIN_RECT.minX);
      expect(p.x).toBeLessThanOrEqual(PARDONLIN_RECT.maxX);
    }
  });
});

describe('Pardonlin bikes', () => {
  it('has at least 40 cyclists', () => {
    expect(RING_CYCLISTS + STREET_CYCLISTS).toBeGreaterThanOrEqual(40);
  });

  it('has cycle lanes for them to ride, each long enough to be worth a ride', () => {
    const routes = streetCycleRoutes();
    expect(routes.length).toBeGreaterThanOrEqual(8);
    for (const r of routes) expect(r.length).toBeGreaterThanOrEqual(2);
  });

  it('puts a parked-bike rack at each shop front', () => {
    const racks = plans.flatMap((p) => p.props).filter((p) => p.id === 'euro-bike-rack');
    const shops = plans.flatMap((p) => p.buildings).filter((b) => SHOPFRONT_IDS.has(b.id));
    expect(shops.length).toBeGreaterThan(20);
    const bare = shops.filter((b) => {
      const f = buildingFootprint(b)!;
      const def = euroBuilding(b.id)!;
      const reach = def.width / 2 + def.depth / 2 + def.apron + 3.5;
      return !racks.some((r) => Math.hypot(r.x - f.x, r.z - f.z) <= reach);
    });
    expect(bare.map((b) => `${b.id} (${b.x.toFixed(0)}, ${b.z.toFixed(0)})`)).toEqual([]);
  });
});
