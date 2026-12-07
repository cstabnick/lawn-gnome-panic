import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from '../world/macro';
import { baselineSummary } from '../world/stream/summary';
import { createChunkStore } from '../world/stream/store';
import { SWEEP_TICKS, chunksPerSide } from '../world/stream/types';
import type { ChunkStore, PopulationDensity } from '../world/stream/types';
import { catchUp, elapsedTicks } from './catchup';

const SPEC = { seed: 7, regions: 8, regionSize: 2048 as const, metersPerTile: 2 as const, waterStyle: 0 as const };
const DENSITY: PopulationDensity = { humans: 4000, zombies: 8000, animals: 1200 };
const DAY = 1440;

function fresh() {
  const world = buildMacroWorld(SPEC);
  const store: ChunkStore = createChunkStore(world, DENSITY);
  return { world, store };
}

function snapshot(store: ChunkStore, count: number): string {
  const rows: unknown[] = [];
  for (let id = 0; id < count; id++) rows.push(store.summary(id));
  return JSON.stringify(rows);
}

describe('elapsedTicks', () => {
  it('counts whole real seconds as ticks', () => {
    expect(elapsedTicks(0, 5500)).toBe(5);
    expect(elapsedTicks(1000, 1000 + 86_400_000)).toBe(86_400);
  });

  it('is 0 when savedAt is in the future', () => {
    expect(elapsedTicks(10_000, 5_000)).toBe(0);
  });
});

describe('catchUp', () => {
  const count = chunksPerSide(SPEC.regions) ** 2;

  it('runs a 3-day catch-up: changes the store and reports sweeps and ticks', async () => {
    const { world, store } = fresh();
    const before = snapshot(store, count);
    const toTick = 3 * DAY;
    const result = await catchUp({ store, world, regions: SPEC.regions, fromTick: 0, toTick });
    expect(snapshot(store, count)).not.toBe(before);
    expect(store.touchedIds().length).toBeGreaterThan(0);
    expect(result.ticks).toBe(toTick);
    expect(result.days).toBe(3);
    expect(result.capped).toBe(false);
    // sweeps = one per SWEEP_TICKS index from floor(0) through floor(toTick / SWEEP_TICKS), inclusive
    expect(result.sweeps).toBe(Math.floor(toTick / SWEEP_TICKS) + 1);
    expect(Math.abs(result.sweeps - (3 * DAY) / SWEEP_TICKS)).toBeLessThanOrEqual(1);
  });

  it('does not touch chunks listed in skipIds', async () => {
    const { world, store } = fresh();
    const skipIds = new Set([0, 1, 2, 17, 33, 100]);
    const before = new Map([...skipIds].map((id) => [id, JSON.stringify(store.summary(id))]));
    await catchUp({ store, world, regions: SPEC.regions, skipIds, fromTick: 0, toTick: 2 * DAY });
    for (const id of skipIds) {
      expect(JSON.stringify(store.summary(id))).toBe(before.get(id));
      expect(store.touchedIds()).not.toContain(id);
    }
    expect(store.touchedIds().length).toBeGreaterThan(0);
  });

  it('caps a 40-day request at 14 days by default', async () => {
    const { world, store } = fresh();
    const result = await catchUp({ store, world, regions: SPEC.regions, fromTick: 0, toTick: 40 * DAY });
    expect(result.capped).toBe(true);
    expect(result.days).toBeLessThanOrEqual(14);
    expect(result.days).toBe(14);
    expect(result.ticks).toBe(14 * DAY);
  });

  it('is deterministic: the same inputs give identical stores', async () => {
    const a = fresh();
    const b = fresh();
    const opts = { regions: SPEC.regions, fromTick: 5 * SWEEP_TICKS, toTick: 2 * DAY };
    await catchUp({ ...opts, store: a.store, world: a.world });
    await catchUp({ ...opts, store: b.store, world: b.world });
    const x = a.store.serialize();
    const y = b.store.serialize();
    expect(x.length).toBe(y.length);
    expect(x.every((v, i) => v === y[i])).toBe(true);
  });

  it('does nothing for an empty or reversed span', async () => {
    const { world, store } = fresh();
    expect(await catchUp({ store, world, regions: SPEC.regions, fromTick: 500, toTick: 500 }))
      .toEqual({ ticks: 0, days: 0, sweeps: 0, capped: false });
    expect(await catchUp({ store, world, regions: SPEC.regions, fromTick: 500, toTick: 100 }))
      .toEqual({ ticks: 0, days: 0, sweeps: 0, capped: false });
    expect(store.touchedIds()).toEqual([]);
  });

  it('keeps baseline totals readable for untouched chunks', () => {
    const { world, store } = fresh();
    expect(store.summary(0)).toEqual(baselineSummary(world, 0, DENSITY));
  });
});
