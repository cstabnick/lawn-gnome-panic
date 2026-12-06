import { describe, expect, it } from 'vitest';
import { SHOP_IDS } from './types';
import { SHOP_STREET_LIFE, frontToWorld, streetLifeDefs, streetLifeVan, type FrontSite } from './streetLife';

const sites: Record<'ammu-gnation' | 'pay-n-glaze', FrontSite> = {
  'ammu-gnation': { x: 200, z: -30, yaw: -Math.PI / 2 },
  'pay-n-glaze': { x: 4000, z: 0, yaw: 0 },
};

describe('frontToWorld', () => {
  it('yaw 0 is a plain offset', () => {
    const w = frontToWorld({ x: 10, z: 20, yaw: 0 }, 3, -2);
    expect(w.x).toBeCloseTo(13, 9);
    expect(w.z).toBeCloseTo(18, 9);
  });

  it('yaw PI/2 maps local (dx, dz) to (sx + dz, sz - dx)', () => {
    const w = frontToWorld({ x: 10, z: 20, yaw: Math.PI / 2 }, 3, 5);
    expect(w.x).toBeCloseTo(15, 9);
    expect(w.z).toBeCloseTo(17, 9);
  });
});

describe('street life', () => {
  it('every shop has a queue of 2..4 spots within 4 m of its site', () => {
    for (const id of SHOP_IDS) {
      const life = SHOP_STREET_LIFE[id];
      expect(life.shop).toBe(id);
      expect(life.queue.length).toBeGreaterThanOrEqual(2);
      expect(life.queue.length).toBeLessThanOrEqual(4);
      const defs = streetLifeDefs(id, sites[id]).filter((d) => d.id.startsWith(`shop-queue-${id}-`));
      expect(defs.length).toBe(life.queue.length);
      for (const d of defs) {
        expect(Math.hypot(d.x - sites[id].x, d.z - sites[id].z)).toBeLessThanOrEqual(4);
      }
    }
  });

  it('every def has a unique id and finite world coordinates, with short bubbles', () => {
    const all = SHOP_IDS.flatMap((id) => streetLifeDefs(id, sites[id]));
    const ids = all.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of all) {
      expect(Number.isFinite(d.x)).toBe(true);
      expect(Number.isFinite(d.z)).toBe(true);
      expect(Number.isFinite(d.yaw)).toBe(true);
      expect(d.name.length).toBeGreaterThan(0);
      expect(d.bubble.length).toBeGreaterThan(0);
      expect(d.bubble.length).toBeLessThan(70);
      expect(d.idle).toBeDefined();
    }
  });

  it('ammu-gnation has a loiterer def and no van', () => {
    const defs = streetLifeDefs('ammu-gnation', sites['ammu-gnation']);
    expect(defs.some((d) => d.id === 'shop-loiter-ammu-gnation')).toBe(true);
    expect(SHOP_STREET_LIFE['ammu-gnation'].loiterer).not.toBeNull();
    expect(streetLifeVan('ammu-gnation', sites['ammu-gnation'])).toBeNull();
  });

  it('pay-n-glaze has a parked cone-van and no loiterer', () => {
    const defs = streetLifeDefs('pay-n-glaze', sites['pay-n-glaze']);
    expect(defs.some((d) => d.id.startsWith('shop-loiter-'))).toBe(false);
    const van = streetLifeVan('pay-n-glaze', sites['pay-n-glaze']);
    expect(van).not.toBeNull();
    expect(van!.kind).toBe('cone-van');
    expect(Object.keys(van!)).not.toContain('speed');
    expect(Number.isFinite(van!.x) && Number.isFinite(van!.z) && Number.isFinite(van!.yaw)).toBe(true);
    // Five metres along the kerb from the front, out in the street.
    expect(Math.hypot(van!.x - sites['pay-n-glaze'].x, van!.z - sites['pay-n-glaze'].z)).toBeGreaterThan(4);
  });
});
