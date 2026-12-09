import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { fieldAt, golfCourse, golfPartAt, placeAt, LAND_USES, PLOT_TILES, type LandUse } from './landuse';
import { nodeName, settlementName } from './names';
import { areaAt } from './areas';
import type { WorldSpec } from './types';

const spec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' } as WorldSpec;
const w = buildMacroWorld(spec);

describe('land use', () => {
  it('mixes uses across the world, with plenty of farmland and wild land left', () => {
    const count = new Map<LandUse, number>();
    let n = 0;
    for (let y = 400; y < 16 * 2048 - 400; y += 260) {
      for (let x = 400; x < 16 * 2048 - 400; x += 260) {
        const p = placeAt(w, x, y);
        expect(LAND_USES).toContain(p.use);
        count.set(p.use, (count.get(p.use) ?? 0) + 1);
        n++;
      }
    }
    const share = (u: LandUse): number => (count.get(u) ?? 0) / n;
    expect(share('wild')).toBeGreaterThan(0.3);
    expect(share('farmland')).toBeGreaterThan(0.15);
    expect(share('suburb') + share('allotments') + share('common')).toBeGreaterThan(0.005);
    for (const u of ['pasture', 'golf'] as LandUse[]) expect(count.get(u) ?? 0).toBeGreaterThan(0);
  });

  it('is the same for every tile of one area, and named after it', () => {
    const a = areaAt(spec.seed, 5000, 7000);
    const p = placeAt(w, 5000, 7000);
    expect(placeAt(w, a.cx, a.cy).use).toBe(p.use);
    expect(p.name.split(' ')[0]).toBe(a.name.split(' ')[0]);
  });

  it('suburbs belong to a town or city', () => {
    for (let y = 400; y < 16 * 2048; y += 300) for (let x = 400; x < 16 * 2048; x += 300) {
      const p = placeAt(w, x, y);
      if (p.use === 'suburb') expect(['town', 'city', 'industrial']).toContain(w.nodes[p.nodeId].kind);
    }
  });
});

describe('fields', () => {
  it('a field is one crop, edges are marked, and plots are smaller', () => {
    const ids = new Set<number>();
    let edges = 0;
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
      const f = fieldAt(1, x, y);
      ids.add(f.id);
      if (f.edge) edges++;
      expect(fieldAt(1, x, y).crop).toBe(f.crop);
    }
    expect(ids.size).toBeGreaterThan(20);
    expect(edges / 40000).toBeGreaterThan(0.02);
    expect(edges / 40000).toBeLessThan(0.15);
    const plots = new Set<number>();
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) plots.add(fieldAt(1, x, y, PLOT_TILES).id);
    expect(plots.size).toBeGreaterThan(ids.size * 4);
  });
});

describe('golf', () => {
  it('six holes with greens, tees, fairways and bunkers', () => {
    const a = areaAt(9, 3000, 3000);
    const c = golfCourse(9, a);
    expect(c.holes.length).toBe(6);
    for (const h of c.holes) {
      expect(golfPartAt(c, h.green.x, h.green.y)).toBe('green');
      expect(golfPartAt(c, h.tee.x, h.tee.y)).toBe('tee');
      expect(golfPartAt(c, Math.round((h.tee.x + h.green.x) / 2), Math.round((h.tee.y + h.green.y) / 2))).toMatch(/fairway|bunker|pond|green/);
    }
    expect(golfPartAt(c, a.cx + 5000, a.cy)).toBe('rough');
  });
});

describe('settlement names', () => {
  it('stable per node and kind-shaped', () => {
    expect(settlementName(5, 3, 'town')).toBe(settlementName(5, 3, 'town'));
    expect(settlementName(5, 3, 'city')).toMatch(/^Great /);
    expect(settlementName(5, 3, 'military')).toMatch(/ Garrison$/);
    expect(settlementName(5, 3, 'industrial')).toMatch(/ Works$/);
    const names = new Set(w.nodes.map((n) => nodeName(w, n.id)));
    expect(names.size).toBeGreaterThan(w.nodes.length * 0.6);
  });
});
