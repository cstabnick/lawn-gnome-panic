import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { materializeRegion, pickStartRegion } from './materialize';
import { T, TILE_COUNT } from './tiles';
import type { MacroWorld, RegionTiles, WorldSpec } from './types';

const spec: WorldSpec = { seed: 2024, regions: 8, regionSize: 1024, metersPerTile: 4, waterStyle: 0 };

const WATER_TILES = new Set<number>([T.WATER, T.SWAMP]);

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function tileCount(r: RegionTiles, id: number): number {
  let n = 0;
  for (let i = 0; i < r.tile.length; i++) if (r.tile[i] === id) n++;
  return n;
}

describe('materializeRegion', () => {
  const w: MacroWorld = buildMacroWorld(spec);
  const start = pickStartRegion(w);
  let region: RegionTiles | undefined;
  let elapsed = 0;

  // Materialise the start region once, timed; later tests reuse it.
  region = (() => {
    const t0 = performance.now();
    const r = materializeRegion(w, start.rx, start.ry);
    elapsed = performance.now() - t0;
    return r;
  })();

  it('is deterministic: same region twice gives byte-equal buffers and equal lists', () => {
    const a = region as RegionTiles;
    const b = materializeRegion(w, start.rx, start.ry);
    expect(sameBytes(a.tile, b.tile)).toBe(true);
    expect(sameBytes(a.elevation, b.elevation)).toBe(true);
    expect(sameBytes(a.water, b.water)).toBe(true);
    expect(sameBytes(a.roadCond, b.roadCond)).toBe(true);
    expect(b.lots.length).toBe(a.lots.length);
    expect(b.trees.length).toBe(a.trees.length);
    expect(b.herds.length).toBe(a.herds.length);
  });

  it('has the right shape and origin', () => {
    const r = region as RegionTiles;
    expect(r.size).toBe(1024);
    expect(r.originX).toBe(start.rx * 1024);
    expect(r.originY).toBe(start.ry * 1024);
    expect(r.tile.length).toBe(1024 * 1024);
    expect(r.elevation.length).toBe(1024 * 1024);
    expect(r.water.length).toBe(1024 * 1024);
    expect(r.roadCond.length).toBe(1024 * 1024);
  });

  it('uses only known tile ids, and water is 0 off water/swamp', () => {
    const r = region as RegionTiles;
    for (let i = 0; i < r.tile.length; i++) {
      const t = r.tile[i];
      expect(t).toBeLessThan(TILE_COUNT);
      if (!WATER_TILES.has(t) && r.water[i] !== 0) {
        throw new Error(`water ${r.water[i]} on tile ${t} at index ${i}`);
      }
    }
  });

  it('city region: lots are non-empty, on building/park/farm tiles, disjoint, with streets', () => {
    const r = region as RegionTiles;
    if (w.nodes.length === 0) return; // stubs: no settlements to check
    expect(r.lots.length).toBeGreaterThan(0);
    expect(tileCount(r, T.STREET)).toBeGreaterThan(0);

    const owner = new Int32Array(r.size * r.size).fill(-1);
    for (const lot of r.lots) {
      for (let y = lot.y; y < lot.y + lot.h; y++) {
        for (let x = lot.x; x < lot.x + lot.w; x++) {
          const i = y * r.size + x;
          const t = r.tile[i];
          expect([T.BUILDING, T.PARK, T.FARM]).toContain(t);
          expect(t).not.toBe(T.ROAD);
          expect(t).not.toBe(T.STREET);
          expect(owner[i]).toBe(-1);
          owner[i] = lot.id;
        }
      }
    }
  });

  it('tree tiles equal trees.length', () => {
    const r = region as RegionTiles;
    expect(tileCount(r, T.TREE)).toBe(r.trees.length);
  });

  it('herds are at most 64', () => {
    const r = region as RegionTiles;
    expect(r.herds.length).toBeLessThanOrEqual(64);
  });

  // Loose because terrain (~0.6 s per region) dominates and the full suite runs in parallel.
  it('materialises a region in under 4000 ms', () => {
    expect(elapsed).toBeLessThan(4000);
  });
});
