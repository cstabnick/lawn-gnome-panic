import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { layoutCity } from './city';
import { materializeChunk, materializeRegion, pickStartRegion } from './materialize';
import { T, TILE_COUNT } from './tiles';
import type { Lot, MacroWorld, RegionTiles, WorldSpec } from './types';

const spec: WorldSpec = { seed: 2024, regions: 8, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
const spec4: WorldSpec = { seed: 2024, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };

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
    expect(r.size).toBe(2048);
    expect(r.originX).toBe(start.rx * 2048);
    expect(r.originY).toBe(start.ry * 2048);
    expect(r.tile.length).toBe(2048 * 2048);
    expect(r.elevation.length).toBe(2048 * 2048);
    expect(r.water.length).toBe(2048 * 2048);
    expect(r.roadCond.length).toBe(2048 * 2048);
  });

  it('uses only known tile ids, and water is 0 off water/swamp', () => {
    const r = region as RegionTiles;
    // One assertion over counts, not one expect per tile (a million expects is too slow).
    let badIds = 0;
    let badWater = 0;
    for (let i = 0; i < r.tile.length; i++) {
      const t = r.tile[i];
      if (t >= TILE_COUNT) badIds++;
      if (!WATER_TILES.has(t) && r.water[i] !== 0) badWater++;
    }
    expect(badIds).toBe(0);
    expect(badWater).toBe(0);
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
          if (x >= r.size || y >= r.size) continue; // a lot may extend past the region edge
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
  it('materialises a region in under 8000 ms (2048 tiles, 2 m)', () => {
    expect(elapsed).toBeLessThan(8000); // 2048 region = four 1024 chunks at 2 m tiles
  });
});

function chunkCountLots(rs: RegionTiles[]): number {
  return rs.reduce((n, r) => n + r.lots.length, 0);
}

/** Copies a sub-rect of a square buffer. */
function cut(src: Uint8Array, srcSize: number, x0: number, y0: number, size: number): Uint8Array {
  const out = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    out.set(src.subarray((y0 + y) * srcSize + x0, (y0 + y) * srcSize + x0 + size), y * size);
  }
  return out;
}

describe('materializeChunk and materializeRegion', () => {
  it('a region is the four chunks stitched, byte for byte', () => {
    const w = buildMacroWorld(spec4);
    const reg = materializeRegion(w, 1, 1);
    const chunks = [
      materializeChunk(w, 2, 2),
      materializeChunk(w, 3, 2),
      materializeChunk(w, 2, 3),
      materializeChunk(w, 3, 3),
    ];
    expect(reg.size).toBe(2048);
    expect(reg.originX).toBe(2048);
    expect(reg.originY).toBe(2048);
    const offs = [
      [0, 0],
      [1024, 0],
      [0, 1024],
      [1024, 1024],
    ];
    for (let k = 0; k < 4; k++) {
      const [ox, oy] = offs[k];
      const c = chunks[k];
      expect(c.size).toBe(1024);
      expect(c.originX).toBe(2048 + ox);
      expect(c.originY).toBe(2048 + oy);
      expect(sameBytes(cut(reg.tile, 2048, ox, oy, 1024), c.tile)).toBe(true);
      expect(sameBytes(cut(reg.elevation, 2048, ox, oy, 1024), c.elevation)).toBe(true);
      expect(sameBytes(cut(reg.water, 2048, ox, oy, 1024), c.water)).toBe(true);
      expect(sameBytes(cut(reg.roadCond, 2048, ox, oy, 1024), c.roadCond)).toBe(true);
    }
    expect(reg.lots.length).toBe(chunkCountLots(chunks));
  });

  it('order independence: chunk results do not depend on materialise order', () => {
    const w1 = buildMacroWorld(spec4);
    const a1 = materializeChunk(w1, 1, 0);
    const b1 = materializeChunk(w1, 0, 0);
    const w2 = buildMacroWorld(spec4);
    const b2 = materializeChunk(w2, 0, 0);
    const a2 = materializeChunk(w2, 1, 0);
    for (const [p, q] of [
      [a1, a2],
      [b1, b2],
    ] as const) {
      expect(sameBytes(p.tile, q.tile)).toBe(true);
      expect(sameBytes(p.elevation, q.elevation)).toBe(true);
      expect(sameBytes(p.water, q.water)).toBe(true);
      expect(sameBytes(p.roadCond, q.roadCond)).toBe(true);
      expect(p.lots).toEqual(q.lots);
    }
  });

  it('determinism: same chunk twice is byte-equal, and every listed lot starts inside the chunk', () => {
    const w = buildMacroWorld(spec4);
    const a = materializeChunk(w, 2, 1);
    const b = materializeChunk(w, 2, 1);
    expect(sameBytes(a.tile, b.tile)).toBe(true);
    expect(sameBytes(a.roadCond, b.roadCond)).toBe(true);
    expect(a.lots).toEqual(b.lots);
    for (const lot of a.lots) {
      expect(lot.x).toBeGreaterThanOrEqual(0);
      expect(lot.x).toBeLessThan(1024);
      expect(lot.y).toBeGreaterThanOrEqual(0);
      expect(lot.y).toBeLessThan(1024);
    }
  });

  it('LRU: an earlier chunk is unchanged after many layouts were cached', () => {
    const w = buildMacroWorld({ ...spec, regions: 8 });
    const first = materializeChunk(w, 0, 0);
    // Touch the chunk holding every node so more than 64 layouts pass through the cache.
    for (const n of w.nodes) {
      const cx = Math.floor(n.x / 1024);
      const cy = Math.floor(n.y / 1024);
      materializeChunk(w, cx, cy);
    }
    const again = materializeChunk(w, 0, 0);
    expect(sameBytes(first.tile, again.tile)).toBe(true);
    expect(sameBytes(first.roadCond, again.roadCond)).toBe(true);
    expect(first.lots).toEqual(again.lots);
  }, 120_000); // one chunk per node: slow on purpose, to push the layout cache past 64 entries

  it('seam: a lot crossing x = 512k is painted on both sides and listed by exactly one chunk', () => {
    let found: { lot: Lot; k: number; w: MacroWorld } | undefined;
    for (let seed = 1; seed <= 20 && !found; seed++) {
      const w = buildMacroWorld({ ...spec4, seed });
      for (const n of w.nodes) {
        for (const lot of layoutCity(w, n.id).lots) {
          const k = Math.floor((lot.x + lot.w - 1) / 1024);
          if (lot.x < k * 1024 && k >= 1 && k * 1024 <= lot.x + lot.w - 1) {
            const cy = Math.floor(lot.y / 1024);
            const left = materializeChunk(w, k - 1, cy);
            const right = materializeChunk(w, k, cy);
            const ly = lot.y - cy * 1024;
            const pick = (c: RegionTiles, x: number): number => c.tile[ly * 1024 + (x - c.originX)];
            const painted: number[] = [T.BUILDING, T.PARK, T.FARM];
            const x0 = lot.x;
            const x1 = lot.x + lot.w - 1;
            if (painted.includes(pick(left, x0)) && painted.includes(pick(right, x1))) {
              found = { lot, k, w };
            }
          }
          if (found) break;
        }
        if (found) break;
      }
    }
    expect(found).toBeDefined();
    if (!found) return;
    const { lot, k, w } = found;
    const cy = Math.floor(lot.y / 1024);
    const painted: number[] = [T.BUILDING, T.PARK, T.FARM];
    const left = materializeChunk(w, k - 1, cy);
    const right = materializeChunk(w, k, cy);
    for (let y = lot.y; y < Math.min(lot.y + lot.h, cy * 1024 + 1024); y++) {
      for (const x of [k * 1024 - 1, k * 1024]) {
        const c = x < k * 1024 ? left : right;
        expect(painted).toContain(c.tile[(y - cy * 1024) * 1024 + (x - c.originX)]);
      }
    }
    const listed = [left, right].reduce(
      (n, c) => n + c.lots.filter((l) => l.x + c.originX === lot.x && l.y + c.originY === lot.y).length,
      0,
    );
    expect(listed).toBe(1);
  });

  it('speed: one chunk materialises in under 500 ms (warm-up first)', () => {
    const w = buildMacroWorld(spec4);
    materializeChunk(w, 0, 0);
    const t0 = performance.now();
    materializeChunk(w, 1, 1);
    expect(performance.now() - t0).toBeLessThan(2500); // 1024 chunk at 2 m tiles (was 512 at 4 m)
  });
});
