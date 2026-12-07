import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS } from './bridge';

describe('Dead Grid Caravans, Next-Tier Industry, Seasons & Faction Wars', () => {
  it('dispatches physical trader caravans and builds next-tier survival industry', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 6000,
      initialZombies: 2000,
      cooperationBias: 0.85,
      banditry: 0.15,
      disasterRate: 0,
    });

    sim.step(800);
    const stats = sim.readStats();
    console.log(
      `[Features] caravansDone=${stats.caravansCompleted} active=${stats.caravansActive} ambushed=${stats.caravansAmbushed} | ` +
        `towers=${stats.indTowers} radios=${stats.indRadios} greenhouses=${stats.indGreenhouses}`,
    );

    expect(stats.caravansCompleted + stats.caravansActive).toBeGreaterThan(0);
    expect(stats.indTowers).toBeGreaterThan(0);
    expect(stats.indRadios).toBeGreaterThan(0);
    expect(stats.indGreenhouses).toBeGreaterThan(0);

    sim.renderFrame(7, true);
    expect(sim.frameRgba[0]).not.toBe(0);
  });

  it('cycles seasons when seasonStrength > 0 and disables them when 0', async () => {
    const simOn = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 200,
      initialZombies: 200,
      initialAnimals: 100,
      seasonStrength: 1.0,
      disasterRate: 0,
    });
    const seen = new Set<number>();
    for (let k = 0; k < 4; k++) {
      simOn.step(10080); // 7-day seasons = 10080 ticks
      seen.add(simOn.readStats().season);
    }
    expect(seen.size).toBe(4);

    const simOff = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 200,
      initialZombies: 200,
      initialAnimals: 100,
      seasonStrength: 0.0,
      disasterRate: 0,
    });
    simOff.step(3600);
    expect(simOff.readStats().season).toBe(0);
  });

  it('triggers faction wars and battles when warIntensity > 0', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 5500,
      initialZombies: 1500,
      banditry: 0.45,
      warIntensity: 1.5,
      disasterRate: 0,
    });
    sim.step(1000);
    const stats = sim.readStats();
    console.log(
      `[Wars] active=${stats.warsActive} battlesWon=${stats.battlesWon} alliesSent=${stats.alliedDispatches} ambushed=${stats.caravansAmbushed}`,
    );
    expect(stats.warsActive + stats.battlesWon).toBeGreaterThan(0);
  });
});
