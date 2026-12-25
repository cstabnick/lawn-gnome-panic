import { describe, expect, it } from 'vitest';
import { CHILD_MATURITY_AGE, createSim, DEFAULT_PARAMS } from './bridge';

describe('Dead Grid Non-City Bases, Child Births & Reduced Edge Migration', () => {
  it('establishes non-city solo stashes, hideouts, and small group bases with supplies', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 4000,
      initialZombies: 800,
      initialAnimals: 1200,
      cooperationBias: 0.75,
      banditry: 0.1,
      disasterRate: 0,
    });

    sim.step(350);
    const stats = sim.readStats();
    const bases = sim.readBases();

    expect(stats.stashes).toBeGreaterThan(0);
    expect(stats.groupBases).toBeGreaterThan(0);
    expect(bases.length).toBe(stats.stashes + stats.groupBases);

    // Every base must sit on a valid non-city passable tile
    for (const b of bases) {
      const tile = sim.inspectTile(b.x, b.y);
      // Excluded: 0=Water, 6=Mountain, 7=Road, 8=Town, 9=City, 10=Military, 12=Industrial, 13=Wall
      expect([1, 2, 3, 4, 5, 11]).toContain(tile.tileType);
    }

    const withSupplies = bases.filter((b) => b.food + b.water + b.gear + b.mats > 0);
    expect(withSupplies.length).toBeGreaterThan(0);
  });

  it('births children in societies and small groups/pairs and matures them into adults', async () => {
    const sim = await createSim(4242, {
      ...DEFAULT_PARAMS,
      initialHumans: 5000,
      initialZombies: 600,
      initialAnimals: 1500,
      cooperationBias: 0.85,
      banditry: 0.05,
      birthRate: 1.5,
      disasterRate: 0,
    });

    // Starting humans are all adults
    expect(sim.readStats().children).toBe(0);
    expect(sim.readStats().totalBirths).toBe(0);

    sim.step(400);
    const mid = sim.readStats();
    expect(mid.totalBirths).toBeGreaterThan(0);
    expect(mid.children).toBeGreaterThan(0);

    // Step another 1,050 ticks (> CHILD_MATURITY_AGE * 4 = 1,000 ticks) so early children mature
    sim.step(1050);
    const late = sim.readStats();
    let maturedAdults = 0;
    for (let i = 0; i < late.activeAgents; i++) {
      if (sim.agKind[i] === 1 && sim.agAge[i] >= CHILD_MATURITY_AGE) maturedAdults++;
    }
    expect(maturedAdults).toBeGreaterThan(0);
    expect(late.totalBirths).toBeGreaterThan(mid.totalBirths);
  });

  it('drastically reduces edge zombie migration and spawns none when disabled', async () => {
    const simZero = await createSim(777, {
      ...DEFAULT_PARAMS,
      initialHumans: 100,
      initialZombies: 0,
      initialAnimals: 100,
      zombieMigration: 0.0,
      disasterRate: 0,
    });
    simZero.step(400);
    expect(simZero.readStats().zombies).toBe(0);

    const simDefault = await createSim(777, {
      ...DEFAULT_PARAMS,
      initialHumans: 100,
      initialZombies: 0,
      initialAnimals: 100,
      disasterRate: 0,
    });
    expect(DEFAULT_PARAMS.zombieMigration).toBeLessThanOrEqual(0.05);
    simDefault.step(400);
    // 400 ticks / 128-tick cadence = 3 triggers, expected 0.1 each -> < 6 stragglers total
    expect(simDefault.readStats().zombies).toBeLessThan(6);
  });
});
