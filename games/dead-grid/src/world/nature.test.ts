import { describe, it, expect } from 'vitest';
import type { MacroWorld, RegionTiles } from './types';
import { T } from './tiles';
import { placeTrees } from './flora';
import { placeHerds } from './fauna';
import { sampleTerrain } from './terrain';

const SIZE = 1024;
const ELIGIBLE = new Set<number>([T.GRASS, T.FOREST, T.HILL, T.SWAMP]);
const CELL = 16;

const w: MacroWorld = {
  spec: { seed: 5, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 },
  nodes: [],
  roads: [],
  regionBiome: new Uint8Array(16),
};

/** Left half FOREST, right half GRASS, a WATER stripe, a few ROAD rows and a 20x20 BUILDING. */
function makeRegion(): RegionTiles {
  const tile = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      tile[y * SIZE + x] = x < SIZE / 2 ? T.FOREST : T.GRASS;
    }
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 700; x < 704; x++) tile[y * SIZE + x] = T.WATER;
  }
  for (const ry of [100, 101, 102]) {
    for (let x = 0; x < SIZE; x++) tile[ry * SIZE + x] = T.ROAD;
  }
  for (let y = 800; y < 820; y++) {
    for (let x = 800; x < 820; x++) tile[y * SIZE + x] = T.BUILDING;
  }
  return {
    size: SIZE,
    originX: 0,
    originY: 0,
    tile,
    elevation: new Uint8Array(SIZE * SIZE),
    water: new Uint8Array(SIZE * SIZE),
    roadCond: new Uint8Array(SIZE * SIZE),
    lots: [],
    trees: [],
    herds: [],
  };
}

function cellForest(tile: Uint8Array, cx: number, cy: number): number {
  let n = 0;
  for (let y = cy * CELL; y < cy * CELL + CELL; y++) {
    for (let x = cx * CELL; x < cx * CELL + CELL; x++) {
      const t = tile[y * SIZE + x];
      if (t === T.FOREST || t === T.TREE) n++;
    }
  }
  return n / (CELL * CELL);
}

describe('placeTrees', () => {
  it('never replaces non-eligible tiles', () => {
    const r = makeRegion();
    const before = r.tile.slice();
    placeTrees(w, r);
    for (let i = 0; i < before.length; i++) {
      if (r.tile[i] !== before[i]) {
        expect(ELIGIBLE.has(before[i])).toBe(true);
        expect(r.tile[i]).toBe(T.TREE);
      }
      if (!ELIGIBLE.has(before[i])) expect(r.tile[i]).toBe(before[i]);
    }
  });

  it('every TreeInst sits on a TREE tile and none overlap', () => {
    const r = makeRegion();
    placeTrees(w, r);
    expect(r.trees.length).toBeGreaterThan(0);
    const seen = new Set<number>();
    for (const t of r.trees) {
      expect(r.tile[t.y * SIZE + t.x]).toBe(T.TREE);
      const key = t.y * SIZE + t.x;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect([0, 1, 2, 3]).toContain(t.species);
    }
  });

  it('forest half is much denser than the grass half', () => {
    const r = makeRegion();
    placeTrees(w, r);
    const forestHalf = r.trees.filter((t) => t.x < SIZE / 2).length;
    const grassHalf = r.trees.length - forestHalf;
    expect(forestHalf).toBeGreaterThan(grassHalf * 5);
  });

  it('is deterministic', () => {
    const a = makeRegion();
    const b = makeRegion();
    placeTrees(w, a);
    placeTrees(w, b);
    expect(b.trees).toEqual(a.trees);
    expect(b.tile).toEqual(a.tile);
  });

  it('caps at 90,000 trees', () => {
    const r = makeRegion();
    r.tile.fill(T.FOREST);
    placeTrees(w, r);
    expect(r.trees.length).toBeLessThanOrEqual(90000);
  });
});

describe('placeHerds', () => {
  it('produces valid herd hints', () => {
    const r = makeRegion();
    placeTrees(w, r);
    const tileBefore = r.tile.slice();
    placeHerds(w, r);
    expect(r.tile).toEqual(tileBefore);

    expect(r.herds.length).toBeGreaterThan(0);
    expect(r.herds.length).toBeLessThanOrEqual(64);
    const range: Record<number, [number, number]> = { 0: [3, 8], 1: [3, 6], 2: [2, 5] };
    for (const h of r.herds) {
      expect(h.x).toBeGreaterThanOrEqual(0);
      expect(h.x).toBeLessThanOrEqual(1023);
      expect(h.y).toBeGreaterThanOrEqual(0);
      expect(h.y).toBeLessThanOrEqual(1023);
      expect([0, 1, 2]).toContain(h.species);
      expect(h.count).toBeGreaterThanOrEqual(range[h.species][0]);
      expect(h.count).toBeLessThanOrEqual(range[h.species][1]);
      const t = r.tile[h.y * SIZE + h.x];
      expect(t).not.toBe(T.WATER);
      expect(t).not.toBe(T.MOUNTAIN);
    }
  });

  it('places wolves only where forest is dense, and keeps herds apart', () => {
    const r = makeRegion();
    placeTrees(w, r);
    placeHerds(w, r);
    const wolves = r.herds.filter((h) => h.species === 1);
    expect(wolves.length).toBeGreaterThan(0);
    for (const h of wolves) {
      expect(cellForest(r.tile, Math.floor(h.x / CELL), Math.floor(h.y / CELL))).toBeGreaterThanOrEqual(0.7);
    }
    for (let i = 0; i < r.herds.length; i++) {
      for (let j = i + 1; j < r.herds.length; j++) {
        const a = r.herds[i], b = r.herds[j];
        const dc = Math.max(
          Math.abs(Math.floor(a.x / CELL) - Math.floor(b.x / CELL)),
          Math.abs(Math.floor(a.y / CELL) - Math.floor(b.y / CELL)),
        );
        expect(dc).toBeGreaterThan(3);
      }
    }
  });

  it('is deterministic', () => {
    const a = makeRegion();
    const b = makeRegion();
    placeTrees(w, a);
    placeTrees(w, b);
    placeHerds(w, a);
    placeHerds(w, b);
    expect(b.herds).toEqual(a.herds);
  });

  it('both generators together run under 400 ms', () => {
    const r = makeRegion();
    const t0 = performance.now();
    placeTrees(w, r);
    placeHerds(w, r);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});

describe('chunk-sized nature (512 tiles)', () => {
  const CHUNK = 512;
  const cw: MacroWorld = {
    spec: { seed: 77, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 },
    nodes: [],
    roads: [],
    regionBiome: new Uint8Array(16),
  };

  function makeChunk(originX: number, originY: number): RegionTiles {
    const r: RegionTiles = {
      size: CHUNK,
      originX,
      originY,
      tile: new Uint8Array(CHUNK * CHUNK),
      elevation: new Uint8Array(CHUNK * CHUNK),
      water: new Uint8Array(CHUNK * CHUNK),
      roadCond: new Uint8Array(CHUNK * CHUNK),
      lots: [],
      trees: [],
      herds: [],
    };
    sampleTerrain(cw, r);
    return r;
  }

  it('places at most 16 herds on a 512 chunk', () => {
    const r = makeChunk(512, 0);
    placeTrees(cw, r);
    placeHerds(cw, r);
    expect(r.herds.length).toBeLessThanOrEqual(16);
  });

  it('is deterministic: two runs give deep-equal trees and herds', () => {
    const a = makeChunk(512, 0);
    const b = makeChunk(512, 0);
    placeTrees(cw, a);
    placeTrees(cw, b);
    placeHerds(cw, a);
    placeHerds(cw, b);
    expect(b.trees).toEqual(a.trees);
    expect(b.herds).toEqual(a.herds);
  });

  it('keeps every tree and herd inside [0,512)', () => {
    const r = makeChunk(512, 0);
    placeTrees(cw, r);
    placeHerds(cw, r);
    expect(r.trees.length).toBeGreaterThan(0);
    for (const t of r.trees) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThan(CHUNK);
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeLessThan(CHUNK);
    }
    for (const h of r.herds) {
      expect(h.x).toBeGreaterThanOrEqual(0);
      expect(h.x).toBeLessThan(CHUNK);
      expect(h.y).toBeGreaterThanOrEqual(0);
      expect(h.y).toBeLessThan(CHUNK);
    }
  });

  it('different origins give different trees on the same tile pattern', () => {
    const a = makeChunk(0, 0);
    const b = makeChunk(512, 0);
    a.tile.fill(T.FOREST);
    b.tile.fill(T.FOREST);
    placeTrees(cw, a);
    placeTrees(cw, b);
    expect(a.trees.length).toBeGreaterThan(0);
    expect(b.trees).not.toEqual(a.trees);
  });
});
