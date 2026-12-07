import { describe, expect, it } from 'vitest';
import { CHILD_MATURITY_AGE } from './bridge';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable, TILE_GRASS, TILE_ROAD } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Clock rescale (E2): 1 tick = 1 real second, 1440 ticks per day. Old Dead Grid day = 200 ticks.
const DAY = 1440;
const OLD_DAY = 200;
const KIND_HUMAN = 1;
const N = 256;
const HUMANS = 200;

interface ClockKernel extends Kernel {
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getAgInvFoodPtr(): number;
  getAgInvWaterPtr(): number;
  getAgAgePtr(): number;
}

// Old hunger rule (sim.ts stepHuman): one drop every 8 ticks, amount max(1, trunc(hungerRate * 1.8)).
const HUNGER_RATE_CFG = DEFAULT_CFG[4];
const OLD_HUNGER_DROP = Math.max(1, Math.trunc(HUNGER_RATE_CFG * 1.8));
const OLD_HUNGER_PER_DAY = (OLD_DAY / 8) * OLD_HUNGER_DROP; // 25

async function setupHumans(seed: number): Promise<ClockKernel> {
  const ex = (await instantiate()) as ClockKernel;
  // Humans only: no zombies, animals, disasters, migration or loot respawn to disturb the counts.
  const cfg = [...DEFAULT_CFG.slice(0, 12), HUMANS, 0, 0, ...DEFAULT_CFG.slice(15)];
  cfg[11] = 0; // zombie migration
  cfg[19] = 0; // disaster rate
  setCfg(ex, cfg);
  setLootTable(ex);
  ex.beginImportWorld(N, seed >>> 0);
  const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
  tiles.fill(TILE_GRASS);
  for (let x = 0; x < N; x++) tiles[(N >> 1) * N + x] = TILE_ROAD;
  for (let y = 0; y < N; y++) tiles[y * N + (N >> 1)] = TILE_ROAD;
  ex.finishImportWorld(0);
  return ex;
}

function humanIndices(ex: ClockKernel, limit = 4096): number[] {
  const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), limit);
  const out: number[] = [];
  for (let i = 0; i < limit; i++) if (kind[i] === KIND_HUMAN) out.push(i);
  return out;
}

describe('Clock rescale: 1440-tick day keeps the old per-day rates', () => {
  it('ST_DAY is 1 at tick 1440 and hunger falls about as fast per day as the old 200-tick rule', async () => {
    const ex = await setupHumans(4242);
    const idx = humanIndices(ex);
    expect(idx.length).toBe(HUMANS);

    // Adults (age past maturity), full hunger, food to spare but no eating in day 1 (hunger stays above 38),
    // no water so thirst cannot be relieved either (thirst is not measured here).
    const age = new Uint16Array(ex.memory.buffer, ex.getAgAgePtr(), 262144);
    const hunger = new Uint8Array(ex.memory.buffer, ex.getAgHungerPtr(), 262144);
    const food = new Uint8Array(ex.memory.buffer, ex.getAgInvFoodPtr(), 262144);
    for (const i of idx) {
      age[i] = CHILD_MATURITY_AGE + 100;
      hunger[i] = 100;
      food[i] = 20;
    }

    ex.stepTicks(DAY);

    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    expect(stats[0]).toBe(DAY); // ST_TICK
    expect(stats[1]).toBe(1); // ST_DAY

    const alive = humanIndices(ex);
    // Combat stays per tick (not rescaled), so a 1440-tick day sees ~7x the human-on-human fights of a 200-tick day.
    expect(alive.length).toBeGreaterThan(HUMANS * 0.4);
    let drop = 0;
    for (const i of alive) drop += 100 - hunger[i];
    const avgDrop = drop / alive.length;
    console.log('hunger drop per day', avgDrop, 'old', OLD_HUNGER_PER_DAY);
    expect(Math.abs(avgDrop - OLD_HUNGER_PER_DAY)).toBeLessThanOrEqual(0.2 * OLD_HUNGER_PER_DAY);
  }, 60000);

  it('a child born at day 0 is still a child at day 4 and an adult by day 6', async () => {
    const ex = await setupHumans(777);
    const idx = humanIndices(ex);
    const age = new Uint16Array(ex.memory.buffer, ex.getAgAgePtr(), 262144);
    const food = new Uint8Array(ex.memory.buffer, ex.getAgInvFoodPtr(), 262144);
    const water = new Uint8Array(ex.memory.buffer, ex.getAgInvWaterPtr(), 262144);
    for (const i of idx) {
      age[i] = CHILD_MATURITY_AGE + 100;
      food[i] = 40;
      water[i] = 40;
    }
    const child = idx[0];
    age[child] = 0; // born on day 0

    ex.stepTicks(4 * DAY);
    const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), 262144);
    expect(kind[child]).toBe(KIND_HUMAN);
    expect(age[child]).toBeLessThan(CHILD_MATURITY_AGE);

    ex.stepTicks(2 * DAY);
    expect(kind[child]).toBe(KIND_HUMAN);
    expect(age[child]).toBeGreaterThanOrEqual(CHILD_MATURITY_AGE);
  }, 120000);
});
