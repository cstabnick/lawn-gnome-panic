import { describe, expect, it } from 'vitest';
import type { BiomeId } from '../types';
import type { DistrictId } from '../worldBuild/districts';
import { STREET_EVENTS } from './catalog';
import { LIFE_EVENTS } from './catalog/life';
import type { SpawnContext } from './types';

const CITY_DISTRICTS: DistrictId[] = ['downtown', 'greenhouse', 'patio-heights', 'old-brick', 'park-arts', 'industrial'];

const NON_CITY_BIOMES: BiomeId[] = [
  'desert', 'forest', 'tundra', 'farmland', 'loch', 'parkland',
  'highland', 'coast', 'campus', 'estate', 'continental', 'preserve',
];

/** A spawn context with the player at the origin, calm, on foot. */
function ctx(biome: BiomeId, district: DistrictId | null = null, night = 0): SpawnContext {
  return { px: 0, pz: 0, biome, district, night, heat: 0, inVehicle: false, onQuest: false };
}

/** Whether a life event is eligible in this context (no `when` means always). */
function eligible(d: (typeof LIFE_EVENTS)[number], c: SpawnContext): boolean {
  return !d.when || d.when(c);
}

/** Summed pick weight of the life events eligible in this context. */
function totalWeight(c: SpawnContext): number {
  let sum = 0;
  for (const d of LIFE_EVENTS) if (eligible(d, c)) sum += d.weight;
  return sum;
}

describe('LIFE_EVENTS', () => {
  it('has at least 22 events with unique kebab-case ids', () => {
    expect(LIFE_EVENTS.length).toBeGreaterThanOrEqual(22);
    const ids = LIFE_EVENTS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('every life id appears exactly once in STREET_EVENTS (no collisions)', () => {
    const streetIds = STREET_EVENTS.map((d) => d.id);
    for (const d of LIFE_EVENTS) {
      const count = streetIds.filter((id) => id === d.id).length;
      expect(count, d.id).toBe(1);
    }
  });

  it('each event has a title and hint, a hint of at most 50 characters, and valid fields', () => {
    for (const d of LIFE_EVENTS) {
      expect(d.title.length, `${d.id} title`).toBeGreaterThan(0);
      expect(d.hint.length, `${d.id} hint`).toBeGreaterThan(0);
      expect(d.hint.length, `${d.id} hint length`).toBeLessThanOrEqual(50);
      expect(d.weight, `${d.id} weight`).toBeGreaterThan(0);
      expect(['road', 'walk'], d.id).toContain(d.anchor);
      expect(['scene', 'crime'], d.id).toContain(d.category);
      expect(d.cooldown, `${d.id} cooldown`).toBeGreaterThan(0);
      expect(d.duration, `${d.id} duration`).toBeGreaterThan(0);
    }
  });

  it('the city averages more eligible weight per district than every other biome', () => {
    const cityTotals = CITY_DISTRICTS.map((district) => totalWeight(ctx('city', district)));
    const cityAverage = cityTotals.reduce((a, b) => a + b, 0) / cityTotals.length;
    for (const biome of NON_CITY_BIOMES) {
      expect(cityAverage, `city vs ${biome}`).toBeGreaterThan(totalWeight(ctx(biome)));
    }
  });

  it('at least 6 of the 12 non-city biomes have an eligible life event', () => {
    const withEvents = NON_CITY_BIOMES.filter((biome) => totalWeight(ctx(biome)) > 0);
    expect(withEvents.length).toBeGreaterThanOrEqual(6);
  });

  it('at least 14 life events are eligible in the city in some district', () => {
    const eligibleSomewhere = LIFE_EVENTS.filter((d) =>
      CITY_DISTRICTS.some((district) => eligible(d, ctx('city', district))),
    );
    expect(eligibleSomewhere.length).toBeGreaterThanOrEqual(14);
  });
});
