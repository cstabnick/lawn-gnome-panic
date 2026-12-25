// R1 FX19: the HUD's pure rules: hat pips (G9#16), the minimap's places (G9#15), the region card (G9#31), the legend
// groups (G9#14) and the map's name case (G4#33).
import { describe, expect, it } from 'vitest';
import { HEAT_PIPS, MINIMAP_PLACES, groupLegendRows, heatPips, minimapPlaces, regionCardText } from './hud';
import { labelCase, PLACE_GROUP, PLACE_STYLE, type PlaceKind } from './map/mapIcons';
import type { Blip } from './types';

describe('heatPips', () => {
  it('lights one hat per whole watch level and part-fills the next', () => {
    expect(heatPips(0)).toEqual({ lit: 0, part: 0 });
    expect(heatPips(1)).toEqual({ lit: 1, part: 0 });
    const p = heatPips(2.5);
    expect(p.lit).toBe(2);
    expect(p.part).toBeCloseTo(0.5);
  });
  it('caps at the HOA pip', () => {
    expect(heatPips(99)).toEqual({ lit: HEAT_PIPS, part: 0 });
    expect(heatPips(-3)).toEqual({ lit: 0, part: 0 });
  });
});

describe('minimapPlaces', () => {
  const place = (kind: PlaceKind, x: number, z: number): Blip => ({ x, z, kind, color: '#fff', label: kind });
  it('never draws towers and caps the ordinary places at the nearest few', () => {
    const blips: Blip[] = [place('tower', 5, 5)];
    for (let i = 0; i < 12; i++) blips.push(place('park', 10 + i * 10, 0));
    const shown = minimapPlaces(blips, 0, 0, 150);
    expect(shown.some((s) => s.b.kind === 'tower')).toBe(false);
    expect(shown).toHaveLength(MINIMAP_PLACES);
    expect(shown[0].d).toBe(10);
  });
  it('always keeps the services in range, on top of the cap', () => {
    const blips: Blip[] = [place('hospital', 140, 0), place('glaze', -100, 20)];
    for (let i = 0; i < 10; i++) blips.push(place('town', i, i));
    const kinds = minimapPlaces(blips, 0, 0, 150).map((s) => s.b.kind);
    expect(kinds).toContain('hospital');
    expect(kinds).toContain('glaze');
    expect(kinds.length).toBe(MINIMAP_PLACES + 2);
  });
  it('drops places out of range and quest blips', () => {
    const blips: Blip[] = [place('park', 400, 0), { x: 1, z: 1, color: '#fff', quest: 'Go', kind: 'objective' }];
    expect(minimapPlaces(blips, 0, 0, 150)).toEqual([]);
  });
});

describe('regionCardText', () => {
  it('names the biome once when the district already does', () => {
    expect(regionCardText('Turfton', 'Downtown Turfton')).toBe('Downtown Turfton');
    expect(regionCardText('Turfton', 'Founders’ Green')).toBe('Turfton · Founders’ Green');
    expect(regionCardText('Loch Moss', null)).toBe('Loch Moss');
  });
});

describe('legend groups', () => {
  it('gives every place kind a group', () => {
    for (const k of Object.keys(PLACE_STYLE) as PlaceKind[]) expect(PLACE_GROUP[k]).toBeTruthy();
  });
  it('lists groups in order and drops empty ones', () => {
    const rows = [
      { text: 'b', group: 'places' as const },
      { text: 'a', group: 'quests' as const },
      { text: 'c', group: 'places' as const },
    ];
    const g = groupLegendRows(rows);
    expect(g.map((x) => x.group)).toEqual(['quests', 'places']);
    expect(g[1].rows.map((r) => r.text)).toEqual(['b', 'c']);
  });
  it('marks the Lock-Up as yours, like the hangar and boathouse (G7#25)', () => {
    expect(PLACE_STYLE.lockup.name).toMatch(/\(your vehicles\)/);
    expect(PLACE_GROUP.lockup).toBe('yours');
  });
});

describe('labelCase', () => {
  it('capitalises a leading "the"', () => {
    expect(labelCase('the Capwood Run')).toBe('The Capwood Run');
    expect(labelCase('The Top Hat')).toBe('The Top Hat');
    expect(labelCase('theatre steps')).toBe('theatre steps');
  });
});
