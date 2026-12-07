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
});
