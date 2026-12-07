// @ts-ignore node types are not installed in this workspace
import { existsSync } from 'node:fs';
// @ts-ignore node types are not installed in this workspace
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SITE_PACKS } from './packs';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

describe('SITE_PACKS', () => {
  it('has the seven ids in kernel order', () => {
    expect(SITE_PACKS.map((p) => p.id)).toEqual([
      'glasshouse', 'shed', 'water-butt', 'kiln', 'mast', 'fence-gate', 'grey-garden',
    ]);
    expect(new Set(SITE_PACKS.map((p) => p.id)).size).toBe(7);
  });

  it('keeps every rule in range', () => {
    for (const p of SITE_PACKS) {
      const r = p.rules;
      expect(p.required).toBe(true);
      expect(r.footprint.w).toBeGreaterThan(0);
      expect(r.footprint.h).toBeGreaterThan(0);
      expect(r.maxSlope).toBeGreaterThan(0);
      expect(r.minSpawnDistTiles).toBeGreaterThanOrEqual(0);
      expect(r.minSiteDistTiles).toBeGreaterThanOrEqual(0);
      if (r.nearWaterTiles !== undefined) expect(r.nearWaterTiles).toBeGreaterThan(0);
      if (r.band) {
        for (const v of [r.band.x0, r.band.y0, r.band.x1, r.band.y1]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        expect(r.band.x0).toBeLessThan(r.band.x1);
        expect(r.band.y0).toBeLessThan(r.band.y1);
      }
    }
  });

  it('keeps bonus, war weight and Hatless pull in range', () => {
    for (const p of SITE_PACKS) {
      expect(p.bonus.perDay).toBeGreaterThanOrEqual(1);
      expect(p.bonus.perDay).toBeLessThanOrEqual(255);
      expect(p.warWeight).toBeGreaterThanOrEqual(0);
      expect(p.warWeight).toBeLessThanOrEqual(255);
      expect(p.hatlessPull).toBeGreaterThanOrEqual(0);
      expect(p.hatlessPull).toBeLessThanOrEqual(255);
      expect(p.hatlessPull === 0).toBe(p.id === 'grey-garden');
    }
  });

  it('has 6 to 10 short unique rumours per site', () => {
    const seen = new Set<string>();
    for (const p of SITE_PACKS) {
      expect(p.rumours.length).toBeGreaterThanOrEqual(6);
      expect(p.rumours.length).toBeLessThanOrEqual(10);
      for (const line of p.rumours) {
        expect(line.length).toBeGreaterThanOrEqual(10);
        expect(line.length).toBeLessThanOrEqual(110);
        expect(seen.has(line)).toBe(false);
        seen.add(line);
      }
    }
  });

  it('has well-formed core prefabs, pools and scripts', () => {
    const core = new Set<string>();
    for (const p of SITE_PACKS) {
      expect(p.fixedCore.length).toBeGreaterThanOrEqual(3);
      expect(p.fixedCore.length).toBeLessThanOrEqual(5);
      for (const id of p.fixedCore) {
        expect(id).toMatch(/^gz3-[a-z-]+-core-[a-z-]+$/);
        expect(core.has(id)).toBe(false);
        core.add(id);
      }
      expect(p.variableParts.length).toBeGreaterThanOrEqual(1);
      expect(p.variableParts.length).toBeLessThanOrEqual(3);
      for (const v of p.variableParts) {
        expect(v.pick).toBeGreaterThanOrEqual(1);
        expect(v.pick).toBeLessThanOrEqual(4);
        expect(v.pool).toMatch(/^gz3-[a-z-]+$/);
      }
      expect(p.script).toBe(p.id);
    }
  });

  it('has a lore entry file for every pack', () => {
    for (const p of SITE_PACKS) {
      const file = `${ROOT}docs/lore/entries/apocrypha/${p.loreId}.md`;
      expect(existsSync(file), file).toBe(true);
    }
  });
});
