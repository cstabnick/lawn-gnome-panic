import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from '../macro';
import { makeRng } from '../rng';
import type { RegionTiles } from '../types';
import { applyDeltaLoot, applyDeltaTiles, encodeDelta, rleDecode, rleEncode } from './delta';
import { LOOT_BLOCK, CHUNK, type ChunkPlanes } from './types';

const N = CHUNK * CHUNK;

function randomBase(seed: number): RegionTiles {
  const r = makeRng(seed);
  const tile = new Uint8Array(N);
  const elevation = new Uint8Array(N);
  const water = new Uint8Array(N);
  const roadCond = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    tile[i] = r.int(18);
    elevation[i] = r.int(256);
    water[i] = r.int(2);
    roadCond[i] = r.int(256);
  }
  return { size: CHUNK, originX: 0, originY: 0, tile, elevation, water, roadCond, lots: [], trees: [], herds: [] };
}

function planesFrom(base: RegionTiles, seed: number): ChunkPlanes {
  const r = makeRng(seed);
  const loot = () => {
    const a = new Uint8Array(N);
    for (let i = 0; i < N; i++) a[i] = r.int(256);
    return a;
  };
  return {
    tile: base.tile.slice(),
    roadCond: base.roadCond.slice(),
    lootFood: loot(),
    lootWater: loot(),
    lootGear: loot(),
    claim: new Uint8Array(N),
  };
}

const identity = (x: number) => x;

/** Byte-wise equality; avoids deep toEqual over 262k-element arrays. */
function sameBytes(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

describe('rle', () => {
  it('round-trips random data', () => {
    const r = makeRng(3);
    const a = new Uint8Array(5000);
    for (let i = 0; i < a.length; i++) a[i] = r.int(3) === 0 ? r.int(256) : 9;
    expect(sameBytes(rleDecode(rleEncode(a), a.length), a)).toBe(true);
  });

  it('round-trips runs over 65535', () => {
    const a = new Uint8Array(200000);
    a.fill(4, 0, 150000);
    a.fill(200, 150000);
    const enc = rleEncode(a);
    expect(sameBytes(rleDecode(enc, a.length), a)).toBe(true);
  });

  it('encodes an all-zero 1024x1024 plane in under 64 bytes', () => {
    const enc = rleEncode(new Uint8Array(N));
    expect(enc.length).toBeLessThan(64);
    expect(sameBytes(rleDecode(enc, N), new Uint8Array(N))).toBe(true);
  });

  it('throws when the decoded length is wrong', () => {
    const enc = rleEncode(new Uint8Array(100));
    expect(() => rleDecode(enc, 99)).toThrow();
  });
});

describe('delta codec', () => {
  const w = buildMacroWorld({ seed: 11, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 });
  void w;
  const base = randomBase(21);

  it('round-trips tiles, road condition and claims with a 3-faction palette', () => {
    const live = planesFrom(base, 5);
    // burn 5000 tiles, claim a run with three factions
    const r = makeRng(9);
    for (let k = 0; k < 5000; k++) live.tile[r.int(N)] = 15;
    const wids = [100, 200, 300];
    for (let i = 0; i < N; i++) {
      const pick = r.int(4);
      live.claim[i] = pick === 0 ? 0 : pick; // slots 0..2 -> bytes 1..3
    }
    const slotToWid = (slot: number) => (slot >= 0 && slot < 3 ? wids[slot] : -1);
    const d = encodeDelta(base, live, { id: 3, tick: 77, slotToWid, bases: new Uint8Array(24), factions: [100, 300] });
    expect(d.claimWids).toEqual([100, 200, 300]);
    expect(d.v).toBe(1);
    expect(d.tick).toBe(77);

    const out: ChunkPlanes = {
      tile: new Uint8Array(N), roadCond: new Uint8Array(N), lootFood: new Uint8Array(N),
      lootWater: new Uint8Array(N), lootGear: new Uint8Array(N), claim: new Uint8Array(N),
    };
    const widToSlot = (wid: number) => wids.indexOf(wid);
    applyDeltaTiles(base, d, out, widToSlot);
    expect(sameBytes(out.tile, live.tile)).toBe(true);
    expect(sameBytes(out.roadCond, live.roadCond)).toBe(true);
    expect(sameBytes(out.claim, live.claim)).toBe(true);
  });

  it('uses identity wid mapping', () => {
    const live = planesFrom(base, 6);
    for (let i = 0; i < N; i++) live.claim[i] = i % 4; // slots 0..2 + unclaimed
    const d = encodeDelta(base, live, { id: 0, tick: 0, slotToWid: identity, bases: new Uint8Array(0), factions: [] });
    const out: ChunkPlanes = {
      tile: new Uint8Array(N), roadCond: new Uint8Array(N), lootFood: new Uint8Array(N),
      lootWater: new Uint8Array(N), lootGear: new Uint8Array(N), claim: new Uint8Array(N),
    };
    applyDeltaTiles(base, d, out, identity);
    expect(sameBytes(out.tile, live.tile)).toBe(true);
    expect(sameBytes(out.claim, live.claim)).toBe(true);
  });

  it('writes sparse road entries only for road and street tiles', () => {
    const live = planesFrom(base, 7);
    const b2 = { ...base, roadCond: new Uint8Array(N) };
    // 100 streets with condition 5; the rest are grass whose condition differs from the base but is not stored
    for (let i = 0; i < N; i++) {
      live.tile[i] = i < 100 ? 16 : 3;
      live.roadCond[i] = i < 100 ? 5 : 0;
    }
    const d = encodeDelta(b2, live, { id: 0, tick: 0, slotToWid: identity, bases: new Uint8Array(0), factions: [] });
    expect(d.roadCond.length).toBe(100 * 5);
    for (let p = 0; p < d.roadCond.length; p += 5) {
      const idx = (d.roadCond[p] | (d.roadCond[p + 1] << 8) | (d.roadCond[p + 2] << 16) | (d.roadCond[p + 3] << 24)) >>> 0;
      expect(idx).toBeLessThan(100);
      expect(d.roadCond[p + 4]).toBe(5);
    }
    const out: ChunkPlanes = {
      tile: new Uint8Array(N), roadCond: new Uint8Array(N), lootFood: new Uint8Array(N),
      lootWater: new Uint8Array(N), lootGear: new Uint8Array(N), claim: new Uint8Array(N),
    };
    applyDeltaTiles(b2, d, out, identity);
    expect(sameBytes(out.roadCond, live.roadCond)).toBe(true);
  });

  it('keeps the delta of an unchanged chunk small (tiles, roads and claims)', () => {
    const live = planesFrom(base, 8);
    const d = encodeDelta(base, live, { id: 0, tick: 0, slotToWid: identity, bases: new Uint8Array(0), factions: [] });
    // loot is always 3*4096 raw bytes by contract; the 2 KB bound covers the rest of the delta
    const rest = d.tileDiff.length + d.roadCond.length + d.claim.length + d.bases.length;
    expect(rest).toBeLessThan(2048);
  });

  it('loot scaling never raises a cell and leaves unchanged blocks alone', () => {
    const seeded = planesFrom(base, 10);
    const live: ChunkPlanes = {
      tile: base.tile, roadCond: base.roadCond, lootFood: seeded.lootFood.slice(),
      lootWater: seeded.lootWater.slice(), lootGear: seeded.lootGear.slice(), claim: new Uint8Array(N),
    };
    // zero out block (2,3) of the food plane; everything else is unchanged
    for (let dy = 0; dy < LOOT_BLOCK; dy++) for (let dx = 0; dx < LOOT_BLOCK; dx++) live.lootFood[(3 * LOOT_BLOCK + dy) * CHUNK + 2 * LOOT_BLOCK + dx] = 0;
    const d = encodeDelta(base, live, { id: 0, tick: 0, slotToWid: identity, bases: new Uint8Array(0), factions: [] });

    const target = {
      lootFood: seeded.lootFood.slice(), lootWater: seeded.lootWater.slice(), lootGear: seeded.lootGear.slice(),
    };
    applyDeltaLoot(target, d);
    // never raised (one aggregate check, not one expect per cell)
    let raised = 0;
    for (let i = 0; i < N; i++) {
      if (target.lootFood[i] > seeded.lootFood[i]) raised++;
      if (target.lootWater[i] > seeded.lootWater[i]) raised++;
      if (target.lootGear[i] > seeded.lootGear[i]) raised++;
    }
    expect(raised).toBe(0);
    // the zeroed block is zero, a block the chunk never touched is unchanged
    const block = (plane: Uint8Array, bx: number, by: number) => {
      const out: number[] = [];
      for (let dy = 0; dy < LOOT_BLOCK; dy++) for (let dx = 0; dx < LOOT_BLOCK; dx++) out.push(plane[(by * LOOT_BLOCK + dy) * CHUNK + bx * LOOT_BLOCK + dx]);
      return out;
    };
    expect(block(target.lootFood, 2, 3).every((v) => v === 0)).toBe(true);
    expect(sameBytes(block(target.lootFood, 5, 5), block(seeded.lootFood, 5, 5))).toBe(true);
    expect(sameBytes(target.lootWater, seeded.lootWater)).toBe(true);
    expect(sameBytes(target.lootGear, seeded.lootGear)).toBe(true);
  });
});
