import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { placeAt, type LandUse } from './landuse';
import { materializeChunk } from './materialize';
import { T } from './tiles';
import type { MacroWorld, RegionTiles, WorldSpec } from './types';

const CHUNK = 1024;
const spec: WorldSpec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' };
const w: MacroWorld = buildMacroWorld(spec);
const WORLD = 16 * 2048;

/** Seed point of the first area of `use` found on a 200-tile scan of the world, or undefined. */
function seedOf(use: LandUse): { x: number; y: number } | undefined {
  for (let y = 400; y < WORLD - 400; y += 200) {
    for (let x = 400; x < WORLD - 400; x += 200) {
      const p = placeAt(w, x, y);
      if (p.use === use) return { x: p.cx, y: p.cy };
    }
  }
  return undefined;
}

/** Tile ids of the chunk at sample points (every `step` tiles) whose land use is `use`. */
function tilesOfUse(r: RegionTiles, use: LandUse, step = 4): number[] {
  const out: number[] = [];
  for (let ly = 0; ly < r.size; ly += step) {
    for (let lx = 0; lx < r.size; lx += step) {
      const wx = r.originX + lx;
      const wy = r.originY + ly;
      if (placeAt(w, wx, wy).use === use) out.push(r.tile[ly * r.size + lx]);
    }
  }
  return out;
}

function chunkOf(p: { x: number; y: number }): { cx: number; cy: number } {
  return { cx: Math.floor(p.x / CHUNK), cy: Math.floor(p.y / CHUNK) };
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

describe('stampLandUse', () => {
  const farm = seedOf('farmland');
  const pasture = seedOf('pasture');
  const golf = seedOf('golf');
  const allot = seedOf('allotments');
  const common = seedOf('common');

  it('finds one area of each stamped use in the shaped world', () => {
    expect(farm).toBeDefined();
    expect(pasture).toBeDefined();
    expect(golf).toBeDefined();
    expect(allot).toBeDefined();
    expect(common).toBeDefined();
  });

  it('farmland has FARM, ROAD and TREE (hedgerow) tiles', () => {
    if (!farm) return;
    const ids = new Set(tilesOfUse(materializeChunk(w, chunkOf(farm).cx, chunkOf(farm).cy), 'farmland'));
    expect(ids.has(T.FARM)).toBe(true);
    expect(ids.has(T.ROAD)).toBe(true);
    expect(ids.has(T.TREE)).toBe(true);
  });

  it('golf has PARK, BEACH and WATER', () => {
    if (!golf) return;
    const r = materializeChunk(w, chunkOf(golf).cx, chunkOf(golf).cy);
    const ids = new Set(tilesOfUse(r, 'golf'));
    expect(ids.has(T.PARK)).toBe(true);
    expect(ids.has(T.BEACH)).toBe(true);
    expect(ids.has(T.WATER)).toBe(true);
  });

  it('allotments have FARM and PARK', () => {
    if (!allot) return;
    const ids = new Set(tilesOfUse(materializeChunk(w, chunkOf(allot).cx, chunkOf(allot).cy), 'allotments'));
    expect(ids.has(T.FARM)).toBe(true);
    expect(ids.has(T.PARK)).toBe(true);
  });

  it('pasture has no FOREST tiles within 40 tiles of its seed point', () => {
    if (!pasture) return;
    const r = materializeChunk(w, chunkOf(pasture).cx, chunkOf(pasture).cy);
    for (let ly = 0; ly < r.size; ly++) {
      for (let lx = 0; lx < r.size; lx++) {
        const wx = r.originX + lx;
        const wy = r.originY + ly;
        if (Math.hypot(wx - pasture.x, wy - pasture.y) > 40) continue;
        if (placeAt(w, wx, wy).use !== 'pasture') continue;
        expect(r.tile[ly * r.size + lx], `tile ${wx},${wy}`).not.toBe(T.FOREST);
      }
    }
  });

  it('commons are mown (PARK) or keep their natural tiles in clumps', () => {
    if (!common) return;
    const ids = new Set(tilesOfUse(materializeChunk(w, chunkOf(common).cx, chunkOf(common).cy), 'common'));
    expect(ids.has(T.PARK)).toBe(true);
  });

  it('every TREE tile is listed in trees', () => {
    if (!farm) return;
    const r = materializeChunk(w, chunkOf(farm).cx, chunkOf(farm).cy);
    let treeTiles = 0;
    for (let i = 0; i < r.tile.length; i++) if (r.tile[i] === T.TREE) treeTiles++;
    expect(treeTiles).toBe(r.trees.length);
  });

  it('materialising a chunk twice is byte-equal', () => {
    if (!farm) return;
    const { cx, cy } = chunkOf(farm);
    const a = materializeChunk(w, cx, cy);
    const b = materializeChunk(w, cx, cy);
    expect(sameBytes(a.tile, b.tile)).toBe(true);
    expect(sameBytes(a.water, b.water)).toBe(true);
    expect(sameBytes(a.roadCond, b.roadCond)).toBe(true);
    expect(a.trees).toEqual(b.trees);
  });

  it('speed: one chunk materialises in under 2500 ms after a warm-up chunk (loose: about 0.3 s under plain node, the parallel suite is several times slower)', () => {
    materializeChunk(w, 0, 0);
    const t0 = performance.now();
    materializeChunk(w, 1, 1);
    expect(performance.now() - t0).toBeLessThan(2500);
  });
});
