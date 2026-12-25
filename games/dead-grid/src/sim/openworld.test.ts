import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type SimParams } from './bridge';
import { importScenarioJson } from './scenarios';

const WATER = 0;
const OPEN_PARAMS: SimParams = {
  ...DEFAULT_PARAMS,
  worldMode: 'open',
  worldRegions: 4,
  gridSize: 2048,
  initialHumans: 600,
  initialZombies: 1500,
  initialAnimals: 300,
  waterFlowRate: 0,
  disasterRate: 0,
};

function countWater(tiles: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === WATER) n++;
  return n;
}

describe('open world: classic mode untouched', () => {
  it('classic params keep the 512 grid and no open world', async () => {
    const sim = await createSim(4242, {
      ...DEFAULT_PARAMS,
      initialHumans: 200,
      initialZombies: 200,
      initialAnimals: 100,
    });
    expect(sim.openWorld).toBeNull();
    expect(sim.isOpenWorld).toBe(false);
    expect(sim.gridW).toBe(512);
  });
});

describe('open world: scenario import compatibility', () => {
  it('an old-style scenario imports without the new fields', () => {
    const old = JSON.stringify({
      format: 'dead-grid.scenario/v1',
      name: 'Old',
      seed: 99,
      params: { ...DEFAULT_PARAMS },
    });
    const { params } = importScenarioJson(old);
    expect('worldMode' in params).toBe(false);
    expect('worldRegions' in params).toBe(false);
    expect('regionX' in params).toBe(false);
    expect('regionY' in params).toBe(false);
  });

  it('an open scenario clamps worldRegions and regionX and forces gridSize 2048', () => {
    const json = JSON.stringify({
      format: 'dead-grid.scenario/v1',
      name: 'Open',
      seed: 5,
      params: { ...DEFAULT_PARAMS, worldMode: 'open', worldRegions: 99, regionX: -3, regionY: 2 },
    });
    const { params } = importScenarioJson(json);
    expect(params.worldMode).toBe('open');
    expect(params.worldRegions).toBe(64);
    expect(params.regionX).toBe(0);
    expect(params.regionY).toBe(2);
    expect(params.gridSize).toBe(2048);
  });

  it('a classic scenario with a bogus worldMode loses the key', () => {
    const json = JSON.stringify({
      format: 'dead-grid.scenario/v1',
      name: 'Bogus',
      seed: 5,
      params: { ...DEFAULT_PARAMS, worldMode: 'bogus' },
    });
    const { params } = importScenarioJson(json);
    expect('worldMode' in params).toBe(false);
  });
});

describe('open world: loading a region', () => {
  it('builds a 2048 region that matches the materialized tiles', async () => {
    const sim = await createSim(2024, OPEN_PARAMS);
    expect(sim.gridW).toBe(2048);
    expect(sim.gridH).toBe(2048);
    expect(sim.openWorld).not.toBeNull();
    const ow = sim.openWorld!;
    const n = 2048 * 2048;
    for (let k = 0; k < 50; k++) {
      const i = (k * 20011 + 7) % n;
      expect(sim.tileType[i]).toBe(ow.region.tile[i]);
    }
    let max = 0;
    for (let i = 0; i < n; i++) if (sim.tileType[i] > max) max = sim.tileType[i];
    expect(max).toBeLessThanOrEqual(18); // 18 = BRIDGE (open world)
  });

  it('runs 1500 ticks in the open world with valid tiles and agents', async () => {
    const sim = await createSim(2024, OPEN_PARAMS);
    const waterBefore = countWater(sim.tileType);

    for (let t = 0; t < 375; t++) sim.step(4);

    const stats = sim.readStats();
    expect(stats.tick).toBe(1500);

    let maxTile = 0;
    for (let i = 0; i < 2048 * 2048; i++) if (sim.tileType[i] > maxTile) maxTile = sim.tileType[i];
    expect(maxTile).toBeLessThanOrEqual(18); // 18 = BRIDGE (open world)
    expect(countWater(sim.tileType)).toBe(waterBefore);

    for (let i = 0; i < stats.activeAgents; i++) {
      if (sim.agKind[i] === 0) continue;
      expect(Number.isFinite(sim.agX[i])).toBe(true);
      expect(Number.isFinite(sim.agY[i])).toBe(true);
      expect(sim.agX[i]).toBeGreaterThanOrEqual(0);
      expect(sim.agX[i]).toBeLessThanOrEqual(2048);
      expect(sim.agY[i]).toBeGreaterThanOrEqual(0);
      expect(sim.agY[i]).toBeLessThanOrEqual(2048);
    }
  });

  it('is deterministic for the same params', async () => {
    const a = await createSim(2024, OPEN_PARAMS);
    const b = await createSim(2024, OPEN_PARAMS);
    expect(a.tileType.length).toBe(b.tileType.length);
    let same = true;
    for (let i = 0; i < a.tileType.length; i++) {
      if (a.tileType[i] !== b.tileType[i]) {
        same = false;
        break;
      }
    }
    expect(same).toBe(true);
    for (let i = 0; i < 200; i++) expect(a.agX[i]).toBe(b.agX[i]);
  });

  it('reset with another regionX/regionY moves to that region', async () => {
    const sim = await createSim(2024, OPEN_PARAMS);
    sim.reset(2024, { ...OPEN_PARAMS, regionX: 1, regionY: 1 });
    expect(sim.openWorld).not.toBeNull();
    expect(sim.openWorld!.rx).toBe(1);
    expect(sim.openWorld!.ry).toBe(1);
  });
});

describe('open world: streaming hooks', () => {
  it('a worldRegions 8 reset records the window origin of the loaded region', async () => {
    const sim = await createSim(2024, { ...OPEN_PARAMS, worldRegions: 8, regionX: 3, regionY: 5 });
    expect(sim.openWorld!.window).toEqual({ originX: 3 * 2048, originY: 5 * 2048 });
  });

  it('every brush and disaster method fires onCommand once with its name and numbers', async () => {
    const sim = await createSim(2024, OPEN_PARAMS);
    const calls: Array<{ kind: string; args: number[] }> = [];
    sim.onCommand = (kind, args) => calls.push({ kind, args });
    const expected: Array<[string, () => void, number[]]> = [
      ['brushSpawnZombies', () => sim.brushSpawnZombies(10, 11, 12, 13), [10, 11, 12, 13]],
      ['brushSpawnHumans', () => sim.brushSpawnHumans(20, 21, 22, 23), [20, 21, 22, 23]],
      ['brushSpawnAnimals', () => sim.brushSpawnAnimals(30, 31, 32, 33), [30, 31, 32, 33]],
      ['brushAirdrop', () => sim.brushAirdrop(40, 41, 42), [40, 41, 42]],
      ['brushClear', () => sim.brushClear(50, 51, 52), [50, 51, 52]],
      ['disasterWildfire', () => sim.disasterWildfire(60, 61, 62), [60, 61, 62]],
      ['brushExtinguish', () => sim.brushExtinguish(70, 71, 72), [70, 71, 72]],
      ['disasterFlood', () => sim.disasterFlood(80, 81, 82), [80, 81, 82]],
      ['disasterQuake', () => sim.disasterQuake(90, 91, 92), [90, 91, 92]],
      ['disasterPlague', () => sim.disasterPlague(100, 101, 102), [100, 101, 102]],
      ['disasterDrought', () => sim.disasterDrought(110, 111, 112), [110, 111, 112]],
      ['brushPaintZone', () => sim.brushPaintZone(120, 121, 122, 9), [120, 121, 122, 9]],
    ];
    for (const [, call] of expected) call();
    expect(calls.length).toBe(expected.length);
    expected.forEach(([kind, , args], i) => {
      expect(calls[i]).toEqual({ kind, args });
    });
  });

  it('density reports the initial counts of the applied params', async () => {
    const sim = await createSim(2024, OPEN_PARAMS);
    expect(sim.density).toEqual({ humans: 600, zombies: 1500, animals: 300 });
  });

  it('a worldRegions 64 reset completes with a populated macro world', async () => {
    const sim = await createSim(2024, { ...OPEN_PARAMS, worldRegions: 64, regionX: 0, regionY: 0 });
    expect(sim.openWorld).not.toBeNull();
    expect(sim.openWorld!.world.nodes.length).toBeGreaterThan(400);
  }, 90000);
});
