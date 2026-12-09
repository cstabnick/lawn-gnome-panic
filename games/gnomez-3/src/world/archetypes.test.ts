import { describe, expect, it } from 'vitest';
import {
  BUILDING_ARCHETYPES, DISTRICT_STYLES, archetypeForLot, coloursFor, districtStyleFor, roofFor, storeysFor, styleById,
} from './archetypes';
import type { Lot, Zone } from './types';

const lot = (zone: Zone, w: number, h: number, seed: number): Lot => ({ id: seed, x: 0, y: 0, w, h, zone, door: 0, seed });

describe('archetypes', () => {
  it('ids are unique and every field is sane', () => {
    expect(new Set(BUILDING_ARCHETYPES.map((a) => a.id)).size).toBe(BUILDING_ARCHETYPES.length);
    expect(new Set(DISTRICT_STYLES.map((s) => s.id)).size).toBe(DISTRICT_STYLES.length);
    for (const a of BUILDING_ARCHETYPES) {
      expect(a.fill[0]).toBeLessThanOrEqual(a.fill[1]);
      expect(a.minTiles).toBeLessThanOrEqual(a.maxTiles);
      expect(a.storeys[0]).toBeLessThanOrEqual(a.storeys[1]);
      expect(a.rooms.length).toBeGreaterThan(0);
      expect(a.roofs.length).toBeGreaterThan(0);
    }
  });

  it('every zone gets a varied, deterministic pick', () => {
    for (const zone of ['res', 'com', 'ind', 'mil', 'park', 'farm'] as Zone[]) {
      const seen = new Set<string>();
      for (let s = 0; s < 300; s++) {
        const l = lot(zone, 10 + (s % 17), 10 + ((s * 7) % 17), s * 7919);
        const a = archetypeForLot(l);
        expect(archetypeForLot(l).id).toBe(a.id);
        seen.add(a.id);
        const st = styleById(districtStyleFor(1, s, 'town'));
        expect(['flat', 'gable', 'hip', 'shed', 'none']).toContain(roofFor(l, a, st));
        const n = storeysFor(l, a);
        expect(n).toBeGreaterThanOrEqual(a.storeys[0]);
        expect(n).toBeLessThanOrEqual(a.storeys[1]);
        const c = coloursFor(l, st);
        expect(st!.walls).toContain(c.wall);
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('lot.arch wins; wild settings pick wild archetypes', () => {
    expect(archetypeForLot({ ...lot('res', 12, 12, 5), arch: 'barn' }).id).toBe('barn');
    for (let s = 0; s < 100; s++) expect(archetypeForLot(lot('farm', 14, 14, s), 'forest').wild).toContain('forest');
  });

  it('every settlement kind and wild has styles, and towns differ', () => {
    const seen = new Set<string>();
    for (let n = 0; n < 50; n++) seen.add(districtStyleFor(42, n, 'town'));
    expect(seen.size).toBeGreaterThan(2);
    for (const k of ['hamlet', 'town', 'city', 'military', 'industrial', 'wild'] as const) {
      expect(DISTRICT_STYLES.some((s) => s.kinds.includes(k))).toBe(true);
    }
  });
});
