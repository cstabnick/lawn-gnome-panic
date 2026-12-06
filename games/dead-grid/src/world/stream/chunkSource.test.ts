import { describe, it, expect, vi } from 'vitest';
import { createChunkSource } from './chunkSource';
import { buildMacroWorld } from '../macro';
import { materializeChunk } from '../materialize';
import type { MacroWorld, RegionTiles, WorldSpec } from '../types';

const spec: WorldSpec = { seed: 5, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function expectSameChunk(a: RegionTiles, b: RegionTiles): void {
  expect(a.size).toBe(b.size);
  expect(bytesEqual(a.tile, b.tile)).toBe(true);
  expect(bytesEqual(a.elevation, b.elevation)).toBe(true);
  expect(bytesEqual(a.water, b.water)).toBe(true);
  expect(bytesEqual(a.roadCond, b.roadCond)).toBe(true);
  expect(a.lots).toEqual(b.lots);
  expect(a.trees).toEqual(b.trees);
  expect(a.herds).toEqual(b.herds);
}

describe('chunk source (sync mode)', () => {
  it('peek is null before a request and the chunk after', async () => {
    const src = createChunkSource(spec, { sync: true });
    expect(src.peek(0, 0)).toBeNull();
    const chunk = await src.request(0, 0);
    expect(src.peek(0, 0)).toBe(chunk);
    src.dispose();
  });

  it('request equals materializeChunk for several chunks', async () => {
    const world: MacroWorld = buildMacroWorld(spec);
    const src = createChunkSource(spec, { sync: true, world });
    for (const [cx, cy] of [
      [0, 0],
      [3, 2],
      [7, 7],
    ] as const) {
      const got = await src.request(cx, cy);
      expectSameChunk(got, materializeChunk(world, cx, cy));
      expect(got.size).toBe(1024);
    }
    src.dispose();
  });

  it('two concurrent requests share one object and materialize once', async () => {
    const onMaterialize = vi.fn();
    const src = createChunkSource(spec, { sync: true, onMaterialize });
    const [a, b] = await Promise.all([src.request(2, 1), src.request(2, 1)]);
    expect(a).toBe(b);
    expect(onMaterialize).toHaveBeenCalledTimes(1);
    expect(onMaterialize).toHaveBeenCalledWith(2, 1);
    src.dispose();
  });

  it('LRU evicts the oldest chunks beyond maxCached', async () => {
    const src = createChunkSource(spec, { sync: true, maxCached: 3 });
    const coords: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ];
    await Promise.all(coords.map(([cx, cy]) => src.request(cx, cy)));
    expect(src.peek(0, 0)).toBeNull();
    expect(src.peek(1, 0)).toBeNull();
    expect(src.peek(2, 0)).not.toBeNull();
    expect(src.peek(3, 0)).not.toBeNull();
    expect(src.peek(4, 0)).not.toBeNull();
    src.dispose();
  });

  it('prefetch then request reuses the work', async () => {
    const onMaterialize = vi.fn();
    const src = createChunkSource(spec, { sync: true, onMaterialize });
    src.prefetch(4, 4);
    src.prefetch(4, 4);
    const chunk = await src.request(4, 4);
    expect(chunk.size).toBe(1024);
    expect(onMaterialize).toHaveBeenCalledTimes(1);
    await expect(src.request(4, 4)).resolves.toBe(chunk);
    expect(onMaterialize).toHaveBeenCalledTimes(1);
    src.dispose();
  });

  it('dispose clears the cache', async () => {
    const src = createChunkSource(spec, { sync: true });
    await src.request(1, 1);
    expect(src.peek(1, 1)).not.toBeNull();
    src.dispose();
    expect(src.peek(1, 1)).toBeNull();
  });

  it('chunks outside the world reject with an Error', async () => {
    const src = createChunkSource(spec, { sync: true });
    await expect(src.request(-1, 0)).rejects.toThrow(Error);
    await expect(src.request(0, -1)).rejects.toThrow(Error);
    await expect(src.request(8, 0)).rejects.toThrow(Error);
    await expect(src.request(0, 8)).rejects.toThrow(Error);
    src.dispose();
  });
});
