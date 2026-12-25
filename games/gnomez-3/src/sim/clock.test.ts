import { describe, expect, it } from 'vitest';
import { CHILD_MATURITY_AGE, createSim, DEFAULT_PARAMS } from './bridge';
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
    // Eight children born on day 0 (a single one can die to a zombie, which says nothing about the aging clock).
    const children = idx.slice(0, 8);
    for (const c of children) age[c] = 0;

    ex.stepTicks(4 * DAY);
    const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), 262144);
    const alive4 = children.filter((c) => kind[c] === KIND_HUMAN);
    expect(alive4.length).toBeGreaterThan(0);
    for (const c of alive4) expect(age[c]).toBeLessThan(CHILD_MATURITY_AGE);

    ex.stepTicks(2 * DAY);
    const alive6 = alive4.filter((c) => kind[c] === KIND_HUMAN);
    expect(alive6.length).toBeGreaterThan(0);
    for (const c of alive6) expect(age[c]).toBeGreaterThanOrEqual(CHILD_MATURITY_AGE);
  }, 120000);

  // Balance: GnomeZ 3 (1440-tick day) must follow Dead Grid's (200-tick day) human and zombie counts, day 1 to 5.
  // BASELINE was measured headless on games/dead-grid (its kernel and bridge, unchanged) with
  // createSim(seed, { ...DEFAULT_PARAMS, gridSize: 512, initialHumans: 4000 }) (10000 zombies, 2500 animals, disasterRate 0.25),
  // stepping 200 ticks per day (day 1 in four 50-tick steps) and reading readStats().humans / .zombies at the end of each
  // day, then averaging seeds 1337, 4242, 9001, 7777. Single seeds swing by about 15 percent, so the check is on the average.
  it('day 1 to 5 human and zombie counts stay near the Dead Grid baseline', async () => {
    const BASELINE_HUMANS = [1004, 611, 605, 620, 642];
    const BASELINE_ZOMBIES = [9733, 9158, 8823, 8545, 8307];
    const SEEDS = [1337, 4242, 9001, 7777];
    const humans = [0, 0, 0, 0, 0];
    const zombies = [0, 0, 0, 0, 0];
    for (const seed of SEEDS) {
      const sim = await createSim(seed, { ...DEFAULT_PARAMS, gridSize: 512, initialHumans: 4000 });
      for (let d = 0; d < 5; d++) {
        const chunks = d === 0 ? 4 : 1;
        for (let c = 0; c < chunks; c++) sim.step(DAY / chunks);
        const st = sim.readStats();
        humans[d] += st.humans / SEEDS.length;
        zombies[d] += st.zombies / SEEDS.length;
      }
    }
    console.log('humans per day', humans.map(Math.round), 'baseline', BASELINE_HUMANS);
    console.log('zombies per day', zombies.map(Math.round), 'baseline', BASELINE_ZOMBIES);
    for (let d = 0; d < 5; d++) {
      // E12 retuned for the 2048 open-world window (see the roadmap Progress, E12); the dense 512 classic grid used here
      // crashes humans harder, so the band is wider than the 0.35 of E2.
      expect(Math.abs(humans[d] - BASELINE_HUMANS[d])).toBeLessThanOrEqual(0.55 * BASELINE_HUMANS[d]);
      expect(Math.abs(zombies[d] - BASELINE_ZOMBIES[d])).toBeLessThanOrEqual(0.25 * BASELINE_ZOMBIES[d]);
    }
  }, 300000);
});
