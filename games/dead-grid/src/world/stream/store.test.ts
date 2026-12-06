import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from '../macro';
import { makeRng } from '../rng';
import { encodeDelta } from './delta';
import { createChunkStore, deserializeChunkStore } from './store';
import { AGENT_REC_BYTES, CHUNK, FACTION_REC_BYTES, KIND_ANIMAL, KIND_HUMAN, KIND_ZOMBIE, type ChunkPlanes, type ChunkStore, type PopulationDensity } from './types';
import type { RegionTiles } from '../types';

const N = CHUNK * CHUNK;
const world = buildMacroWorld({ seed: 11, regions: 4, regionSize: 1024, metersPerTile: 4, waterStyle: 0 });
const density: PopulationDensity = { humans: 10, zombies: 5, animals: 3 };

/** Builds kernel-style agent records (56 bytes each): kind at 32, subkind at 33, infection at 47. */
/** Byte-wise equality for large arrays. */
function sameBytes(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function recs(list: Array<{ kind: number; sub?: number; infection?: number }>): Uint8Array {
  const out = new Uint8Array(list.length * AGENT_REC_BYTES);
  list.forEach((a, i) => {
    const off = i * AGENT_REC_BYTES;
    out[off + 32] = a.kind;
    out[off + 33] = a.sub ?? 0;
    out[off + 47] = a.infection ?? 0;
  });
  return out;
}

function randomBase(seed: number): RegionTiles {
  const r = makeRng(seed);
  const tile = new Uint8Array(N);
  const roadCond = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    tile[i] = r.int(18);
    roadCond[i] = r.int(256);
  }
  return {
    size: CHUNK, originX: 0, originY: 0, tile, elevation: new Uint8Array(N), water: new Uint8Array(N), roadCond,
    lots: [], trees: [], herds: [],
  };
}

function liveFrom(base: RegionTiles, seed: number): ChunkPlanes {
  const r = makeRng(seed);
  const loot = () => {
    const a = new Uint8Array(N);
    for (let i = 0; i < N; i++) a[i] = r.int(256);
    return a;
  };
  const tile = base.tile.slice();
  for (let k = 0; k < 5000; k++) tile[r.int(N)] = 15;
  return { tile, roadCond: base.roadCond.slice(), lootFood: loot(), lootWater: loot(), lootGear: loot(), claim: new Uint8Array(N) };
}

function fillStore(s: ChunkStore): void {
  const base = randomBase(31);
  const live = liveFrom(base, 32);
  const d = encodeDelta(base, live, { id: 5, tick: 12, slotToWid: (x) => x, bases: new Uint8Array(24 * 2), factions: [4, 9] });
  s.putDelta(d);
  const sum = s.summary(5);
  s.setSummary({ ...sum, humans: 17, food: 99, lastSweep: 12, factions: [{ fid: 4, pop: 8 }, { fid: 9, pop: 2 }] });
  s.putWarm(6, recs([{ kind: KIND_HUMAN, infection: 2 }, { kind: KIND_ZOMBIE }]));
  s.putFaction(4, new Uint8Array(FACTION_REC_BYTES).fill(7));
  s.putAllegiance(1001, 4);
  s.putAllegiance(1002, 9);
}

describe('chunk store: summaries and deltas', () => {
  it('returns the baseline for untouched chunks and a stored copy otherwise', () => {
    const s = createChunkStore(world, density);
    expect(s.touchedIds()).toEqual([]);
    const b = s.baseline(3);
    expect(s.summary(3)).toEqual(b);
    s.setSummary({ ...b, humans: 4 });
    expect(s.summary(3).humans).toBe(4);
    expect(s.summary(3).touched).toBe(true);
    expect(s.touchedIds()).toEqual([3]);
    expect(s.baseline(3).humans).toBe(b.humans);
  });

  it('keeps deltas by id', () => {
    const s = createChunkStore(world, density);
    expect(s.delta(2)).toBeNull();
    const base = randomBase(1);
    const d = encodeDelta(base, liveFrom(base, 2), { id: 2, tick: 1, slotToWid: (x) => x, bases: new Uint8Array(0), factions: [] });
    s.putDelta(d);
    expect(s.delta(2)).toBe(d);
  });
});

describe('chunk store: warm records', () => {
  it('collapses the oldest warm entry into its summary and counts by kind', () => {
    const s = createChunkStore(world, density, { warmChunks: 2 });
    const base2 = s.baseline(2);
    s.putWarm(1, recs([{ kind: KIND_HUMAN }]));
    s.putWarm(2, recs([
      { kind: KIND_HUMAN }, { kind: KIND_HUMAN, infection: 1 }, { kind: KIND_ZOMBIE },
      { kind: KIND_ANIMAL, sub: 1 }, { kind: KIND_ANIMAL, sub: 2 },
    ]));
    s.putWarm(1, recs([{ kind: KIND_HUMAN }, { kind: KIND_ZOMBIE }])); // refresh: 2 is now the oldest
    s.putWarm(3, recs([{ kind: KIND_HUMAN }])); // three entries > 2: chunk 2 collapses
    expect(s.takeWarm(2)).toBeNull();
    const sum2 = s.summary(2);
    expect(sum2.humans).toBe(base2.humans + 2);
    expect(sum2.infected).toBe(base2.infected + 1);
    expect(sum2.zombies).toBe(base2.zombies + 1);
    expect(sum2.wolves).toBe(base2.wolves + 1);
    expect(sum2.boars).toBe(base2.boars + 1);
    expect(s.takeWarm(1)).toEqual(recs([{ kind: KIND_HUMAN }, { kind: KIND_ZOMBIE }]));
    expect(s.takeWarm(3)).not.toBeNull();
  });

  it('adds the counts of an evicted chunk to its summary', () => {
    const s = createChunkStore(world, density, { warmChunks: 1 });
    const b = s.baseline(7);
    s.putWarm(7, recs([
      { kind: KIND_HUMAN }, { kind: KIND_HUMAN, infection: 3 }, { kind: KIND_ZOMBIE }, { kind: KIND_ZOMBIE },
      { kind: KIND_ANIMAL, sub: 0 }, { kind: KIND_ANIMAL, sub: 2 }, { kind: KIND_ANIMAL, sub: 2 },
    ]));
    s.putWarm(8, recs([{ kind: KIND_HUMAN }]));
    expect(s.takeWarm(7)).toBeNull();
    const sum = s.summary(7);
    expect(sum.humans).toBe(b.humans + 2);
    expect(sum.infected).toBe(b.infected + 1);
    expect(sum.zombies).toBe(b.zombies + 2);
    expect(sum.deer).toBe(b.deer + 1);
    expect(sum.wolves).toBe(b.wolves);
    expect(sum.boars).toBe(b.boars + 2);
    expect(sum.touched).toBe(true);
  });

  it('takeWarm removes and returns the records', () => {
    const s = createChunkStore(world, density);
    const r = recs([{ kind: KIND_HUMAN }]);
    s.putWarm(4, r);
    expect(s.takeWarm(4)).toEqual(r);
    expect(s.takeWarm(4)).toBeNull();
  });

  it('keeps bytes() under a small cap after many puts', () => {
    const cap = 200_000;
    const s = createChunkStore(world, density, { capBytes: cap, warmChunks: 1000 });
    for (let id = 0; id < 300; id++) {
      s.putWarm(id, recs(Array.from({ length: 50 }, () => ({ kind: KIND_HUMAN }))));
      expect(s.bytes()).toBeLessThanOrEqual(cap);
    }
    expect(s.touchedIds().length).toBeGreaterThan(0);
  });
});

describe('chunk store: factions, allegiances and serialization', () => {
  it('round-trips allegiances and faction records', () => {
    const s = createChunkStore(world, density);
    const rec = new Uint8Array(FACTION_REC_BYTES).map((_, i) => i & 0xff);
    s.putFaction(12, rec);
    expect(s.faction(12)).toEqual(rec);
    s.dropFaction(12);
    expect(s.faction(12)).toBeNull();
    s.putFaction(12, rec);
    s.putAllegiance(55, 12);
    const bytes = s.serialize();
    const back = deserializeChunkStore(bytes, world, density);
    expect(back.faction(12)).toEqual(rec);
    expect(back.takeAllegiance(55)).toBe(12);
    expect(back.takeAllegiance(55)).toBeUndefined();
  });

  it('serializes, deserializes and re-serializes to identical bytes', () => {
    const s = createChunkStore(world, density);
    fillStore(s);
    const bytes = s.serialize();
    const back = deserializeChunkStore(bytes, world, density);
    expect(sameBytes(back.serialize(), bytes)).toBe(true);
    expect(back.touchedIds()).toEqual([5]);
    expect(back.summary(5).humans).toBe(17);
    expect(back.summary(5).factions).toEqual([{ fid: 4, pop: 8 }, { fid: 9, pop: 2 }]);
    expect(back.delta(5)?.claimWids).toEqual([]);
    expect(back.delta(5)?.tick).toBe(12);
    expect(back.takeWarm(6)).toEqual(recs([{ kind: KIND_HUMAN, infection: 2 }, { kind: KIND_ZOMBIE }]));
  });

  it('throws on a wrong magic and on a wrong version', () => {
    const s = createChunkStore(world, density);
    const bytes = s.serialize();
    const badMagic = bytes.slice();
    badMagic[0] ^= 0xff;
    expect(() => deserializeChunkStore(badMagic, world, density)).toThrow();
    const badVersion = bytes.slice();
    badVersion[4] = 2;
    expect(() => deserializeChunkStore(badVersion, world, density)).toThrow();
  });
});
