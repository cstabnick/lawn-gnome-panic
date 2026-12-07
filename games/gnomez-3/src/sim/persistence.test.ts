// Persistence harness (E0 of docs/roadmaps/dead-grid-features.md): population in unloaded chunks must
// survive window moves and visits. Later epics add their own state (territory, herds, industry) here.
import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type DeadGridSim, type SimParams } from './bridge';
import { WindowStreamer } from './streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import { chunkIdOf, type ChunkSource, type ChunkStore, type PopulationDensity } from '../world/stream/types';
import type { MacroWorld } from '../world/types';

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
const CAM_Y = 1024; // window-local y 1024: never triggers a vertical shift
const TIMEOUT = 120_000;

interface Env {
  sim: DeadGridSim;
  world: MacroWorld;
  source: ChunkSource;
  store: ChunkStore;
  streamer: WindowStreamer;
}

async function setup(): Promise<Env> {
  const sim = await createSim(2024, PARAMS);
  const world = sim.openWorld!.world;
  const source = createChunkSource(world.spec, { sync: true, world, maxCached: 32 });
  const store = createChunkStore(world, DENSITY);
  const streamer = new WindowStreamer({ sim, world, source, store, density: DENSITY });
  return { sim, world, source, store, streamer };
}

/** Calls update until it stops returning 'waiting' (the sync source materialises on a macrotask). */
async function settle(env: Env, camX: number, camY: number): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const r = env.streamer.update(camX, camY);
    if (r !== 'waiting') return r;
    await new Promise((res) => setTimeout(res, 0));
  }
  throw new Error('stream did not settle');
}

/**
 * Total population: live kernel agents, plus every non-resident chunk's warm records or summary counts.
 * Covers the whole world, so it is the same number whether a chunk is loaded, warm or cold.
 */
export function totalPopulation(env: Env): number {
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
        total += Math.floor(warm.length / 64);
        continue;
      }
      const s = store.summary(id);
      total += s.humans + s.zombies + s.deer + s.wolves + s.boars;
    }
  }
  return total;
}

describe('persistence: population in unloaded chunks', () => {
  it('moving the window east and back again conserves total population exactly', async () => {
    const env = await setup();
    await settle(env, 0, CAM_Y);
    const before = totalPopulation(env);
    expect(before).toBeGreaterThan(0);
    expect(await settle(env, 1600, CAM_Y)).toBe('shifted');
    expect(await settle(env, 0, CAM_Y)).toBe('shifted');
    expect(totalPopulation(env)).toBe(before);
  }, TIMEOUT);

  it('a visit keeps total population within 10% (the visit steps 8 ticks, so exact equality is not expected)', async () => {
    const env = await setup();
    await settle(env, 0, CAM_Y);
    for (const [cx, cy] of [[2, 2], [3, 2], [2, 3], [3, 3]]) await env.source.request(cx, cy);
    const before = totalPopulation(env);
    expect(await env.streamer.visit(2, 2)).toBe(true);
    const after = totalPopulation(env);
    expect(Math.abs(after - before) / before).toBeLessThanOrEqual(0.1);
  }, TIMEOUT);

  it('a controlled agent (ctrl 2) survives a shift, a visit and the restore: same uid, folk, standing and serum, exactly once', async () => {
    const env = await setup();
    await settle(env, 0, CAM_Y);
    const v = env.sim.stream.views;
    let i = 0;
    while (i < env.sim.stream.activeAgents && v.agKind[i] === 0) i++;
    expect(i).toBeLessThan(env.sim.stream.activeAgents);
    // Inside the window, away from the strip a shift east would evict (x < 1024).
    v.agX[i] = 1200;
    v.agY[i] = 1000;
    const uid = v.agUid[i] >>> 0;
    v.ctrl[i] = 2;
    v.folk[i] = 1;
    v.standing[i] = 3;
    v.serum[i] = 5;
    expect(await settle(env, 1600, CAM_Y)).toBe('shifted');
    for (const [cx, cy] of [[2, 2], [3, 2], [2, 3], [3, 3]]) await env.source.request(cx, cy);
    expect(await env.streamer.visit(2, 2)).toBe(true);
    const k = env.sim.stream;
    const found: number[] = [];
    for (let j = 0; j < k.activeAgents; j++) if (k.views.agKind[j] !== 0 && (k.views.agUid[j] >>> 0) === uid) found.push(j);
    expect(found).toHaveLength(1);
    const f = found[0];
    expect(k.views.ctrl[f]).toBe(2);
    expect(k.views.folk[f]).toBe(1);
    expect(k.views.standing[f]).toBe(3);
    expect(k.views.serum[f]).toBe(5);
  }, TIMEOUT);
});
