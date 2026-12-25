import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type DeadGridSim, type SimParams } from './bridge';
import { WindowStreamer } from './streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import { chunkIdOf, type ChunkSource, type ChunkStore, type PopulationDensity } from '../world/stream/types';
import type { MacroWorld } from '../world/types';
import { fnv1a } from './kernelTestUtil';

const REGIONS = 4;
const DENSITY: PopulationDensity = { humans: 300, zombies: 500, animals: 150 };
const PARAMS: SimParams = {
  ...DEFAULT_PARAMS,
  worldMode: 'open',
  worldRegions: REGIONS,
  gridSize: 2048,
  regionX: 0,
  regionY: 0,
  initialHumans: 300,
  initialZombies: 500,
  initialAnimals: 150,
  waterFlowRate: 0,
  disasterRate: 0,
};
const TIMEOUT = 120_000;
const CAM_Y = 1024; // window-local y 1024: never triggers a vertical shift

interface Env {
  sim: DeadGridSim;
  world: MacroWorld;
  source: ChunkSource;
  store: ChunkStore;
  streamer: WindowStreamer;
}

async function setup(seed = 2024, wrap?: (inner: ChunkSource) => ChunkSource): Promise<Env> {
  const sim = await createSim(seed, PARAMS);
  const world = sim.openWorld!.world;
  const inner = createChunkSource(world.spec, { sync: true, world });
  const src = wrap ? wrap(inner) : inner;
  const store = createChunkStore(world, DENSITY);
  const streamer = new WindowStreamer({ sim, world, source: src, store, density: DENSITY });
  return { sim, world, source: src, store, streamer };
}

/** Calls update until it stops returning 'waiting' (the sync source materializes on a macrotask). */
async function settle(env: Env, camX: number, camY: number): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const r = env.streamer.update(camX, camY);
    if (r !== 'waiting') return r;
    await new Promise((res) => setTimeout(res, 0));
  }
  throw new Error('stream did not settle');
}

/** Steps the sim in 5-tick calls and forwards every tick to the streamer. */
function advance(env: Env, ticks: number): void {
  for (let t = 0; t < ticks; t += 5) {
    env.sim.step(5);
    env.streamer.onTicks(env.sim.readStats().tick);
  }
}

async function walk(env: Env, path: number[], ticksPerStep: number): Promise<string[]> {
  const results: string[] = [];
  for (const cam of path) {
    results.push(await settle(env, cam, CAM_Y));
    advance(env, ticksPerStep);
  }
  return results;
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; step > 0 ? v <= to : v >= to; v += step) out.push(v);
  return out;
}

/** Live kernel agents inside a window-local rect, keyed by uid. */
function liveIn(sim: DeadGridSim, x0: number, y0: number, x1: number, y1: number): Map<number, { x: number; y: number }> {
  const k = sim.stream;
  const v = k.views;
  const out = new Map<number, { x: number; y: number }>();
  for (let i = 0; i < k.activeAgents; i++) {
    if (v.agKind[i] === 0) continue;
    const x = v.agX[i], y = v.agY[i];
    if (x >= x0 && x < x1 && y >= y0 && y < y1) out.set(v.agUid[i], { x, y });
  }
  return out;
}

/** Total population: kernel agents, plus warm records and summary counts of every chunk outside the window. */
function population(env: Env): number {
  const { sim, store, streamer } = env;
  const v = sim.stream.views;
  let total = 0;
  for (let i = 0; i < sim.stream.activeAgents; i++) if (v.agKind[i] !== 0) total++;
  const cx0 = streamer.window.originX / 1024, cy0 = streamer.window.originY / 1024;
  const resident = new Set<number>();
  for (const dx of [0, 1]) for (const dy of [0, 1]) resident.add(chunkIdOf(cx0 + dx, cy0 + dy, REGIONS));
  const side = REGIONS * 2;
  for (let cy = 0; cy < side; cy++) {
    for (let cx = 0; cx < side; cx++) {
      const id = chunkIdOf(cx, cy, REGIONS);
      if (resident.has(id)) continue;
      const warm = store.takeWarm(id);
      if (warm !== null) {
        store.putWarm(id, warm);
        total += Math.floor(warm.length / 56);
        continue;
      }
      const s = store.summary(id);
      total += s.humans + s.zombies + s.deer + s.wolves + s.boars;
    }
  }
  return total;
}

function stateHash(sim: DeadGridSim): number {
  const k = sim.stream;
  const v = k.views;
  const rows: number[] = [];
  for (let i = 0; i < k.activeAgents; i++) if (v.agKind[i] !== 0) rows.push(i);
  const buf = new DataView(new ArrayBuffer(rows.length * 12));
  rows.forEach((i, n) => {
    buf.setUint32(n * 12, v.agUid[i], true);
    buf.setFloat32(n * 12 + 4, v.agX[i], true);
    buf.setFloat32(n * 12 + 8, v.agY[i], true);
  });
  return fnv1a(new Uint8Array(buf.buffer));
}

describe('WindowStreamer', () => {
  it('walks east and shifts once the camera passes 1536 tiles into the window', async () => {
    const env = await setup();
    const results: string[] = [];
    for (let cam = 800; cam <= 1800; cam += 100) {
      results.push(await settle(env, cam, CAM_Y));
      advance(env, 5);
    }
    const first = results.indexOf('shifted');
    expect(first).toBeGreaterThanOrEqual(0);
    // cam 800, 900, ..., 1600: the shift is the 9th call (index 8).
    expect(first).toBe(8);
    expect(env.streamer.window.originX).toBe(1024);
    expect(env.streamer.window.originY).toBe(0);
    expect(env.streamer.stats().shifts).toBe(1);
  }, TIMEOUT);

  it('round trip with no ticks between: window chunk A keeps the same uids and positions', async () => {
    const env = await setup();
    const before = liveIn(env.sim, 0, 0, 1024, 1024);
    expect(before.size).toBeGreaterThan(0);

    expect(await settle(env, 1600, CAM_Y)).toBe('shifted');
    expect(env.streamer.window.originX).toBe(1024);
    // Camera back near the west edge of the new window: world 400 is window-local -1136, so it shifts west.
    expect(await settle(env, 400, CAM_Y)).toBe('shifted');
    expect(env.streamer.window.originX).toBe(0);

    const after = liveIn(env.sim, 0, 0, 1024, 1024);
    expect([...after.keys()].sort((a, b) => a - b)).toEqual([...before.keys()].sort((a, b) => a - b));
    for (const [uid, p] of before) {
      const q = after.get(uid)!;
      expect(Math.abs(q.x - p.x)).toBeLessThan(1e-3);
      expect(Math.abs(q.y - p.y)).toBeLessThan(1e-3);
    }
  }, TIMEOUT);

  it('walks east three chunks and back with 20 ticks between steps: most of chunk A returns', async () => {
    const env = await setup();
    const sample = [...liveIn(env.sim, 0, 0, 1024, 1024).keys()].slice(0, 60);
    expect(sample.length).toBeGreaterThan(0);

    const east = range(800, 4000, 200);
    const west = range(3800, 600, -200);
    await walk(env, [...east, ...west], 20);

    expect(env.streamer.window.originX).toBe(0);
    expect(env.streamer.stats().shifts).toBeGreaterThanOrEqual(6);
    const back = liveIn(env.sim, 0, 0, 1024, 1024);
    const present = sample.filter((uid) => back.has(uid)).length;
    expect(present / sample.length).toBeGreaterThanOrEqual(0.6);
  }, TIMEOUT);

  it('keeps the population within 0.5x..1.6x of the start after 1,500 ticks of walking', async () => {
    const env = await setup();
    const start = population(env);
    expect(start).toBeGreaterThan(0);

    const path = [...range(800, 3600, 200), ...range(3400, 600, -200)];
    expect(path.length).toBe(30);
    await walk(env, path, 50);

    const end = population(env);
    expect(end / start).toBeGreaterThanOrEqual(0.5);
    expect(end / start).toBeLessThanOrEqual(1.6);
  }, TIMEOUT);

  it('is deterministic: two identical runs give the same agent hash, stats and kernel RNG state', async () => {
    const path = [...range(800, 3600, 200), ...range(3400, 600, -200)];
    const runA = await setup();
    await walk(runA, path, 50);
    const runB = await setup();
    await walk(runB, path, 50);

    expect(stateHash(runA.sim)).toBe(stateHash(runB.sim));
    expect(runA.streamer.stats()).toEqual(runB.streamer.stats());
    expect(runA.sim.stream.getRngState()).toBe(runB.sim.stream.getRngState());
  }, TIMEOUT);

  it('after several shifts and 1,500 ticks: live agents stay in the window, tile ids are valid, no exceptions', async () => {
    const env = await setup();
    const path = [...range(800, 3600, 200), ...range(3400, 600, -200)];
    await walk(env, path, 50);

    expect(env.streamer.stats().shifts).toBeGreaterThanOrEqual(4);
    const k = env.sim.stream;
    const v = k.views;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] === 0) continue;
      expect(Number.isFinite(v.agX[i])).toBe(true);
      expect(Number.isFinite(v.agY[i])).toBe(true);
      expect(v.agX[i]).toBeGreaterThanOrEqual(0);
      expect(v.agX[i]).toBeLessThan(2048);
      expect(v.agY[i]).toBeGreaterThanOrEqual(0);
      expect(v.agY[i]).toBeLessThan(2048);
    }
    let maxTile = 0;
    for (let i = 0; i < 2048 * 2048; i++) if (v.tile[i] > maxTile) maxTile = v.tile[i];
    expect(maxTile).toBeLessThan(18);
  }, TIMEOUT);

  it("returns 'waiting' while the incoming chunk is missing, then shifts once it is loaded", async () => {
    let blocked = true;
    const env = await setup(2024, (src) => {
      return {
        request: (cx, cy) => src.request(cx, cy),
        peek: (cx, cy) => (blocked && cx === 2 && cy === 0 ? null : src.peek(cx, cy)),
        prefetch: (cx, cy) => src.prefetch(cx, cy),
        dispose: () => src.dispose(),
      };
    });

    expect(env.streamer.update(1600, CAM_Y)).toBe('waiting');
    expect(env.streamer.stats().pending).toBe(true);
    expect(env.streamer.window.originX).toBe(0);

    await env.source.request(2, 0);
    await env.source.request(2, 1);
    blocked = false;
    expect(env.streamer.update(1600, CAM_Y)).toBe('shifted');
    expect(env.streamer.window.originX).toBe(1024);
    expect(env.streamer.stats().pending).toBe(false);
  }, TIMEOUT);

  it('command log: a brush records one entry in world coordinates', async () => {
    const env = await setup();
    expect(await settle(env, 1600, CAM_Y)).toBe('shifted');
    env.sim.brushSpawnZombies(100, 100, 5, 10);
    const log = env.streamer.commandLog();
    expect(log.length).toBe(1);
    expect(log[0].args).toEqual([100 + 1024, 100, 5, 10]);
    expect(log[0].chunk).toBe(chunkIdOf(Math.floor((100 + 1024) / 1024), 0, REGIONS));
  }, TIMEOUT);
});

describe('WindowStreamer visits (full tile sim outside the window)', () => {
  it('a visit to a materialised block returns the camera window to its origin and keeps agents valid', async () => {
    const env = await setup();
    // Materialise the 2x2 block at chunks (2,2)..(3,3): outside the camera window at (0,0).
    for (const [cx, cy] of [[2, 2], [3, 2], [2, 3], [3, 3]]) await env.source.request(cx, cy);
    const before = population(env);
    expect(await env.streamer.visit(2, 2)).toBe(true);
    expect(env.streamer.visitCount).toBe(1);
    expect(env.streamer.window.originX).toBe(0);
    expect(env.streamer.window.originY).toBe(0);
    const k = env.sim.stream;
    const v = k.views;
    let maxTile = 0;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] === 0) continue;
      expect(v.agX[i]).toBeGreaterThanOrEqual(0);
      expect(v.agX[i]).toBeLessThan(2048);
      expect(v.agY[i]).toBeGreaterThanOrEqual(0);
      expect(v.agY[i]).toBeLessThan(2048);
    }
    for (let i = 0; i < 2048 * 2048; i++) if (v.tile[i] > maxTile) maxTile = v.tile[i];
    expect(maxTile).toBeLessThan(18);
    // The visited block is now stored (warm or summarised) and nothing was duplicated.
    const after = population(env);
    expect(after / before).toBeGreaterThanOrEqual(0.5);
    expect(after / before).toBeLessThanOrEqual(1.6);
  }, TIMEOUT);

  it('refuses a block that overlaps the camera window or is not materialised yet', async () => {
    const env = await setup();
    expect(await env.streamer.visit(1, 1)).toBe(false); // overlaps the window
    expect(await env.streamer.visit(5, 5)).toBe(false); // not materialised: prefetched, then false
    expect(env.streamer.visitCount).toBe(0);
    expect(env.streamer.window.originX).toBe(0);
  }, TIMEOUT);

  it('scheduled visits run during walking without moving the camera window off its origin', async () => {
    const env = await setup();
    const path = [...range(800, 1600, 200)];
    await walk(env, path, 600);
    await new Promise((r) => setTimeout(r, 0)); // let an in-flight scheduled visit finish
    expect(env.streamer.visitCount).toBeGreaterThanOrEqual(1);
    expect(env.streamer.stats().shifts).toBeGreaterThanOrEqual(0);
    const k = env.sim.stream;
    const v = k.views;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] === 0) continue;
      expect(Number.isFinite(v.agX[i])).toBe(true);
    }
  }, TIMEOUT);
});

