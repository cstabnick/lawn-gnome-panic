import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type SimParams } from './bridge';
import { emigrate, immigrate, synthesizeRecords, type SynthCounts } from './streamBand';
import type { StreamKernel } from './kernelStream';
import { createChunkStore } from '../world/stream/store';
import {
  AGENT_REC_BYTES,
  BAND,
  CHUNK,
  WINDOW,
  chunkIdOf,
  type ChunkStore,
  type PopulationDensity,
  type WindowState,
} from '../world/stream/types';

const REGIONS = 4;
const OPEN_PARAMS: SimParams = {
  ...DEFAULT_PARAMS,
  worldMode: 'open',
  worldRegions: REGIONS,
  regionX: 1,
  regionY: 1,
  gridSize: 1024,
  initialHumans: 600,
  initialZombies: 1500,
  initialAnimals: 300,
  waterFlowRate: 0,
  disasterRate: 0,
};
const DENSITY: PopulationDensity = { humans: 10, zombies: 5, animals: 3 };
const KEYS = ['humans', 'zombies', 'infected', 'deer', 'wolves', 'boars'] as const;
type Key = (typeof KEYS)[number];

interface Live { slot: number; uid: number; x: number; y: number; kind: number; sub: number; infection: number }

function liveAgents(k: StreamKernel): Live[] {
  const v = k.views;
  const out: Live[] = [];
  for (let i = 0; i < v.agKind.length; i++) {
    if (v.agKind[i] === 0) continue;
    out.push({ slot: i, uid: v.agUid[i], x: v.agX[i], y: v.agY[i], kind: v.agKind[i], sub: v.agSubkind[i], infection: v.agInfection[i] });
  }
  return out;
}

function keyOf(a: Live): Key {
  if (a.kind === 1) return a.infection > 0 ? 'infected' : 'humans';
  if (a.kind === 2) return 'zombies';
  return a.sub === 1 ? 'wolves' : a.sub === 2 ? 'boars' : 'deer';
}

function neighbourIds(win: WindowState): number[] {
  const cx = win.originX / CHUNK;
  const cy = win.originY / CHUNK;
  const ids: number[] = [];
  for (let h = 0; h < 2; h++) {
    ids.push(chunkIdOf(cx + h, cy - 1, REGIONS), chunkIdOf(cx + h, cy + 2, REGIONS));
    ids.push(chunkIdOf(cx - 1, cy + h, REGIONS), chunkIdOf(cx + 2, cy + h, REGIONS));
  }
  return ids;
}

function totals(store: ChunkStore, ids: number[]): Record<Key, number> {
  const t = { humans: 0, zombies: 0, infected: 0, deer: 0, wolves: 0, boars: 0 };
  for (const id of ids) {
    const s = store.summary(id);
    for (const key of KEYS) t[key] += s[key];
  }
  return t;
}

function seedSummaries(store: ChunkStore, ids: number[]): void {
  for (const id of ids) {
    const s = store.summary(id);
    Object.assign(s, { humans: 640, zombies: 320, infected: 64, deer: 640, wolves: 320, boars: 320 });
    store.setSummary(s);
  }
}

function inFourBands(x: number, y: number): boolean {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  return fx < BAND || fx >= WINDOW - BAND || fy < BAND || fy >= WINDOW - BAND;
}

function readRecs(bytes: Uint8Array) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = bytes.length / AGENT_REC_BYTES;
  const rows: Array<{ uid: number; x: number; y: number; kind: number; sub: number; infection: number }> = [];
  for (let i = 0; i < n; i++) {
    const off = i * AGENT_REC_BYTES;
    rows.push({
      uid: dv.getUint32(off, true),
      x: dv.getFloat32(off + 4, true),
      y: dv.getFloat32(off + 8, true),
      kind: bytes[off + 32],
      sub: bytes[off + 33],
      infection: bytes[off + 47],
    });
  }
  return rows;
}

async function setup() {
  const sim = await createSim(2024, OPEN_PARAMS);
  const ow = sim.openWorld!;
  const store = createChunkStore(ow.world, DENSITY);
  return { sim, k: sim.stream, win: ow.window, store };
}

describe('streamBand: synthesizeRecords', () => {
  it('is deterministic, counts by kind, has increasing unique uids inside the rect', async () => {
    const { sim, k } = await setup();
    sim.step(4);
    const counts: SynthCounts = { humans: 5, zombies: 7, infected: 3, deer: 4, wolves: 2, boars: 1 };
    const rng0 = k.getRngState();
    const u0 = k.getUidCounter();
    const a = synthesizeRecords(k, counts, 100, 200, 300, 50, 9, 3, 2);
    const u1 = k.getUidCounter();
    expect(u1 - u0).toBe(22);
    expect(a.length).toBe(22 * AGENT_REC_BYTES);
    expect(k.getRngState()).toBe(rng0);

    k.setUidCounter(u0);
    const b = synthesizeRecords(k, counts, 100, 200, 300, 50, 9, 3, 2);
    expect(b).toEqual(a);
    k.setUidCounter(u1);

    const rows = readRecs(a);
    for (let i = 1; i < rows.length; i++) expect(rows[i].uid).toBeGreaterThan(rows[i - 1].uid);
    expect(new Set(rows.map((r) => r.uid)).size).toBe(rows.length);
    for (const r of rows) {
      expect(r.x).toBeGreaterThanOrEqual(100);
      expect(r.x).toBeLessThan(400);
      expect(r.y).toBeGreaterThanOrEqual(200);
      expect(r.y).toBeLessThan(250);
    }
    const got: Record<string, number> = {};
    for (const r of rows) {
      const key = r.kind === 1 ? (r.infection > 0 ? 'infected' : 'humans') : r.kind === 2 ? 'zombies' : r.sub === 1 ? 'wolves' : r.sub === 2 ? 'boars' : 'deer';
      got[key] = (got[key] ?? 0) + 1;
    }
    expect(got).toEqual({ humans: 5, zombies: 7, infected: 3, deer: 4, wolves: 2, boars: 1 });
  });

  it('a different epoch gives different records', async () => {
    const { k } = await setup();
    const counts: SynthCounts = { humans: 4, zombies: 4, infected: 0, deer: 0, wolves: 0, boars: 0 };
    const u0 = k.getUidCounter();
    const a = synthesizeRecords(k, counts, 0, 0, 512, 512, 9, 3, 1);
    k.setUidCounter(u0);
    const b = synthesizeRecords(k, counts, 0, 0, 512, 512, 9, 3, 2);
    expect(b).not.toEqual(a);
  });
});

describe('streamBand: emigrate', () => {
  it('removes band agents from the kernel and adds their counts to the beyond summaries', async () => {
    const { sim, k, win, store } = await setup();
    for (let t = 0; t < 25; t++) sim.step(4);
    const ids = neighbourIds(win);
    const before = liveAgents(k);
    const inBand = before.filter((a) => inFourBands(a.x, a.y));
    const perKey: Record<Key, number> = { humans: 0, zombies: 0, infected: 0, deer: 0, wolves: 0, boars: 0 };
    for (const a of inBand) perKey[keyOf(a)]++;
    const tBefore = totals(store, ids);
    const rng0 = k.getRngState();

    emigrate(k, store, REGIONS, win, sim.readStats().tick);

    const after = liveAgents(k);
    expect(before.length - after.length).toBe(inBand.length);
    expect(k.getRngState()).toBe(rng0);
    const tAfter = totals(store, ids);
    for (const key of KEYS) expect(tAfter[key] - tBefore[key]).toBe(perKey[key]);

    emigrate(k, store, REGIONS, win, sim.readStats().tick);
    expect(liveAgents(k).length).toBe(after.length);
    expect(totals(store, ids)).toEqual(tAfter);
  });

  it('at the world origin no north or west band is exported', async () => {
    const { sim, k } = await setup();
    const store = createChunkStore(sim.openWorld!.world, DENSITY);
    for (let t = 0; t < 25; t++) sim.step(4);
    const origin: WindowState = { originX: 0, originY: 0 };
    const inRect = (x0: number, y0: number, x1: number, y1: number) =>
      liveAgents(k).filter((a) => {
        const fx = Math.floor(a.x);
        const fy = Math.floor(a.y);
        return fx >= x0 && fx < x1 && fy >= y0 && fy < y1;
      }).length;
    const northBefore = inRect(0, 0, WINDOW - BAND, BAND);
    const westBefore = inRect(0, 0, BAND, WINDOW - BAND);
    emigrate(k, store, REGIONS, origin, sim.readStats().tick);
    expect(inRect(0, 0, WINDOW - BAND, BAND)).toBe(northBefore);
    expect(inRect(0, 0, BAND, WINDOW - BAND)).toBe(westBefore);
  });
});

describe('streamBand: immigrate', () => {
  it('takes shifted shares from the summaries and imports them inside the bands', async () => {
    const { sim, k, win, store } = await setup();
    const ids = neighbourIds(win);
    seedSummaries(store, ids);
    const tick = sim.readStats().tick;
    const liveBefore = liveAgents(k);
    const uidsBefore = new Set(liveBefore.map((a) => a.uid));
    const tBefore = totals(store, ids);
    const rng0 = k.getRngState();
    // The kernel moves an agent off an impassable tile when it imports it; make the window all grass
    // (TILE_GRASS = 3) so the band check is exact.
    k.views.tile.fill(3);

    immigrate(k, store, REGIONS, win, tick, 77);

    const after = liveAgents(k);
    const gained = after.filter((a) => !uidsBefore.has(a.uid));
    // 8 chunks, each: humans 20, zombies 10, infected 2, deer 10, wolves 5, boars 5.
    expect(gained.length).toBe(8 * 52);
    expect(k.getRngState()).toBe(rng0);
    const tAfter = totals(store, ids);
    const drop: Record<Key, number> = { humans: 20, zombies: 10, infected: 2, deer: 10, wolves: 5, boars: 5 };
    for (const key of KEYS) expect(tBefore[key] - tAfter[key]).toBe(drop[key] * 8);

    const bands: Array<[number, number, number, number]> = [
      [0, 0, WINDOW, BAND],
      [0, WINDOW - BAND, WINDOW, WINDOW],
      [0, 0, BAND, WINDOW],
      [WINDOW - BAND, 0, WINDOW, WINDOW],
    ];
    for (const g of gained) {
      const ok = bands.some(([x0, y0, x1, y1]) => g.x >= x0 - 1 && g.x < x1 + 1 && g.y >= y0 - 1 && g.y < y1 + 1);
      expect(ok).toBe(true);
    }
  });

  it('emigrate then immigrate repeated keeps kernel plus summaries constant', async () => {
    const { sim, k, win, store } = await setup();
    const ids = neighbourIds(win);
    seedSummaries(store, ids);
    const total = (): number => {
      const t = totals(store, ids);
      return liveAgents(k).length + KEYS.reduce((acc, key) => acc + t[key], 0);
    };
    const start = total();
    for (let i = 0; i < 30; i++) {
      const tick = sim.readStats().tick;
      emigrate(k, store, REGIONS, win, tick);
      immigrate(k, store, REGIONS, win, tick, 77);
      expect(total()).toBe(start);
    }
  });
});

describe('streamBand: synthesizeRecords folk (goblinShare)', () => {
  it('goblinShare 0 gives the same records as the call without the argument', async () => {
    const { sim, k } = await setup();
    sim.step(4);
    const counts: SynthCounts = { humans: 30, zombies: 7, infected: 3, deer: 4, wolves: 2, boars: 1 };
    const u0 = k.getUidCounter();
    const a = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, 9, 3, 2);
    k.setUidCounter(u0);
    const b = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, 9, 3, 2, 0);
    expect(b).toEqual(a);
    expect(a.some((_, i) => i % AGENT_REC_BYTES === 55 && a[i] !== 0)).toBe(false);
  });

  it('goblinShare 0.4 marks only humans as goblins, roughly 40% of them, deterministically', async () => {
    const { sim, k } = await setup();
    sim.step(4);
    const counts: SynthCounts = { humans: 400, zombies: 30, infected: 0, deer: 20, wolves: 0, boars: 0 };
    const u0 = k.getUidCounter();
    const a = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, 9, 3, 2, 0.4);
    const u1 = k.getUidCounter();
    k.setUidCounter(u0);
    const b = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, 9, 3, 2, 0.4);
    k.setUidCounter(u1);
    expect(b).toEqual(a);

    const n = a.length / AGENT_REC_BYTES;
    let goblins = 0;
    for (let i = 0; i < n; i++) {
      const off = i * AGENT_REC_BYTES;
      if (a[off + 55] !== 1) continue;
      goblins++;
      expect(a[off + 32]).toBe(1); // kind human
    }
    expect(goblins).toBeGreaterThanOrEqual(120);
    expect(goblins).toBeLessThanOrEqual(200);
  });
});
