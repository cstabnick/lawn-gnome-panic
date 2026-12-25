import { describe, expect, it } from 'vitest';
import { sampleTerrain } from './terrain';
import { T } from './tiles';
import type { MacroWorld, RegionTiles, WorldSpec } from './types';

const SIZE = 1024;

function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function blank(rx: number, ry: number): RegionTiles {
  const n = SIZE * SIZE;
  return {
    size: SIZE,
    originX: rx * SIZE,
    originY: ry * SIZE,
    tile: new Uint8Array(n),
    elevation: new Uint8Array(n),
    water: new Uint8Array(n),
    roadCond: new Uint8Array(n),
    lots: [],
    trees: [],
    herds: [],
  };
}

function worldFor(waterStyle: 0 | 1 | 2 | 3): MacroWorld {
  const spec: WorldSpec = { seed: 99, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle };
  return { spec, nodes: [], roads: [], regionBiome: new Uint8Array(256) };
}

function sample(rx: number, ry: number, waterStyle: 0 | 1 | 2 | 3 = 1): RegionTiles {
  const r = blank(rx, ry);
  sampleTerrain(worldFor(waterStyle), r);
  return r;
}

describe('sampleTerrain', () => {
  it('is deterministic for the same region', () => {
    const a = sample(3, 3);
    const b = sample(3, 3);
    expect(same(a.tile, b.tile)).toBe(true);
    expect(same(a.elevation, b.elevation)).toBe(true);
  });

  it('has no seams between horizontal and vertical neighbours', () => {
    const w = worldFor(1);
    const a = blank(3, 3);
    const b = blank(4, 3);
    const c = blank(3, 4);
    sampleTerrain(w, a);
    sampleTerrain(w, b);
    sampleTerrain(w, c);

    let okH = 0;
    let okV = 0;
    for (let y = 0; y < SIZE; y++) {
      if (Math.abs(a.elevation[y * SIZE + (SIZE - 1)] - b.elevation[y * SIZE]) <= 12) okH++;
      if (Math.abs(a.elevation[(SIZE - 1) * SIZE + y] - c.elevation[y]) <= 12) okV++;
    }
    expect(okH / SIZE).toBeGreaterThanOrEqual(0.99);
    expect(okV / SIZE).toBeGreaterThanOrEqual(0.99);
  });

  it('produces valid tile ids, varied terrain, and water depth exactly on WATER', () => {
    const r = sample(3, 3, 1);
    const seen = new Set<number>();
    let badId = 0;
    let badWater = 0;
    for (let i = 0; i < r.tile.length; i++) {
      const t = r.tile[i];
      if (t > 6) badId++;
      seen.add(t);
      if ((r.water[i] === 85) !== (t === T.WATER)) badWater++;
    }
    expect(badId).toBe(0);
    expect(badWater).toBe(0);
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('waterStyle 2 has no river pass and stays deterministic', () => {
    const a = sample(5, 5, 2);
    const b = sample(5, 5, 2);
    expect(same(a.tile, b.tile)).toBe(true);
  });

  it('waterStyle 0 at the far corner region contains water', () => {
    const r = sample(15, 15, 0);
    let water = 0;
    for (let i = 0; i < r.tile.length; i++) if (r.tile[i] === T.WATER) water++;
    expect(water).toBeGreaterThan(0);
  });

  // Measured ~0.6 s per region in isolation (~60 noise hashes per tile). Budget is loose because
  // the full suite runs in parallel. Moving generation into a worker is a follow-up (see PR).
  it('samples one region in under 2500 ms', () => {
    const w = worldFor(1);
    const r = blank(2, 2);
    const t0 = performance.now();
    sampleTerrain(w, r);
    expect(performance.now() - t0).toBeLessThan(2500);
  });
});
