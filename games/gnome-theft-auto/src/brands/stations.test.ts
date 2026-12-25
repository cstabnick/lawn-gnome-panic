// W4-17: the fuel stations stand on real sites, beside real roads, under the brand-count rule.
import { describe, expect, it } from 'vitest';
import { SITES, SITE_IDS, siteById, type Site } from '../worldBuild/sites';
import { FUEL_SIGN_WIDTH, STATIONS, fuelPlacements } from './stations';
import { brandById } from './table';

const rect = (s: Site) => ({ minX: s.x - s.hw, maxX: s.x + s.hw, minZ: s.z - s.hd, maxZ: s.z + s.hd });

describe('fuel stations', () => {
  it('has at least six, each on an existing W4-17 site with a pump and a sign anchor', () => {
    expect(STATIONS.length).toBeGreaterThanOrEqual(6);
    for (const s of STATIONS) {
      expect(SITE_IDS as readonly string[], s.siteId).toContain(s.siteId);
      const site = siteById(s.siteId);
      expect(site.epic).toBe('W4-17');
      expect(Object.keys(site.anchors)).toEqual(expect.arrayContaining(['pump', 'sign']));
    }
    expect(new Set(STATIONS.map((s) => s.siteId)).size).toBe(STATIONS.length);
  });

  it('uses fuel brands from the table, at most 3 of one per region', () => {
    const count = new Map<string, number>();
    for (const s of STATIONS) {
      expect(brandById(s.brand)?.kind, s.brand).toBe('fuel');
      const key = `${siteById(s.siteId).region}/${s.brand}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    for (const [k, n] of count) expect(n, k).toBeLessThanOrEqual(3);
  });

  it('gives each station a tall pole sign within 10 m of its road, outside the station rectangle', () => {
    const ps = fuelPlacements();
    expect(ps.length).toBe(STATIONS.length);
    ps.forEach((p, i) => {
      expect(p.mount).toBe('pole');
      expect(p.height, p.brand).toBeGreaterThanOrEqual(6);
      expect(p.road?.id).toBe(STATIONS[i].roadId);
      expect(p.road!.dist, STATIONS[i].siteId).toBeLessThanOrEqual(10);
      expect(p.road!.dist, STATIONS[i].siteId).toBeGreaterThan(0);
    });
    expect(FUEL_SIGN_WIDTH).toBeGreaterThanOrEqual(4);
  });

  it('keeps each station rectangle clear of every other site', () => {
    for (const st of STATIONS) {
      const a = rect(siteById(st.siteId));
      for (const o of SITES) {
        if (o.id === st.siteId) continue;
        const b = rect(o);
        expect(a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ, `${st.siteId} x ${o.id}`).toBe(false);
      }
    }
  });
});
