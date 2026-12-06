import { describe, it, expect } from 'vitest';
import { DRIFTERS, ECONOMY, TOWERS, WAVE_COUNT } from '../config';
import { PATH_LENGTH } from './path';
import {
  createWorld, placeTower, startWave, step, upgradeTower, sellTower, sellValue, canPlace,
} from './sim';
import type { Drifter, World } from './types';

function drifter(world: World, tier: 0 | 1 | 2 | 3 | 4 | 5 | 6, dist: number): Drifter {
  const d: Drifter = {
    id: world.nextId++, tier, hp: DRIFTERS[tier].hp, dist, slowFactor: 1, slowUntilMs: 0,
  };
  world.drifters.push(d);
  return d;
}

/** A started wave with no scheduled spawns, so tests control exactly what is on the map. */
function quietWave(): World {
  const world = createWorld();
  startWave(world);
  world.spawnQueue = [];
  return world;
}

describe('placeTower', () => {
  it('pays the cost and adds the tower', () => {
    const world = createWorld();
    const events = placeTower(world, 'flicker', 300, 160);
    expect(events).toEqual([{ type: 'place', towerId: expect.any(Number), kind: 'flicker' }]);
    expect(world.acorns).toBe(ECONOMY.startAcorns - TOWERS.flicker.cost);
    expect(world.towers).toHaveLength(1);
  });

  it('rejects a spot on the path', () => {
    const world = createWorld();
    expect(placeTower(world, 'flicker', 300, 110)).toEqual([]);
    expect(world.towers).toHaveLength(0);
    expect(world.acorns).toBe(ECONOMY.startAcorns);
  });

  it('rejects an overlapping tower', () => {
    const world = createWorld();
    placeTower(world, 'flicker', 300, 160);
    expect(placeTower(world, 'thorn', 330, 160)).toEqual([]);
    expect(world.towers).toHaveLength(1);
  });

  it('rejects when too poor', () => {
    const world = createWorld();
    world.acorns = TOWERS.flicker.cost - 1;
    expect(canPlace(world, 'flicker', 300, 160)).toBe(false);
    expect(placeTower(world, 'flicker', 300, 160)).toEqual([]);
    expect(world.towers).toHaveLength(0);
  });
});

describe('leaks and lives', () => {
  it('a red drifter walked with no towers leaks and costs one life', () => {
    const world = quietWave();
    drifter(world, 0, 0);
    const events: ReturnType<typeof step> = [];
    for (let i = 0; i < 100 && world.phase === 'wave'; i++) events.push(...step(world, 1000));
    expect(events).toContainEqual({ type: 'leak', tier: 0, livesLost: 1 });
    expect(world.lives).toBe(ECONOMY.startLives - 1);
    expect(world.drifters).toHaveLength(0);
  });

  it('lives reaching 0 set the phase to lost', () => {
    const world = quietWave();
    world.lives = 1;
    drifter(world, 0, PATH_LENGTH - 0.5);
    const events = step(world, 100);
    expect(world.lives).toBe(0);
    expect(world.phase).toBe('lost');
    expect(events).toContainEqual({ type: 'lost' });
    expect(step(world, 100)).toEqual([]);
  });
});

describe('popping', () => {
  it('a flicker pops a red drifter in range', () => {
    const world = quietWave();
    placeTower(world, 'flicker', 300, 160);
    const acornsBefore = world.acorns;
    // The blocker sits far back on the path, out of range, so the wave stays alive after the pop.
    drifter(world, 0, 0);
    drifter(world, 0, 330);
    const events = step(world, 200);
    expect(events.some(e => e.type === 'pop' && e.tier === 0)).toBe(true);
    expect(world.pops).toBe(1);
    expect(world.acorns).toBe(acornsBefore + 1);
  });

  it('a blue drifter hit once becomes a red one in the same place', () => {
    const world = quietWave();
    placeTower(world, 'sprinkler', 300, 160);
    world.towers[0].level = 2; // hose blast: 1 damage, so one hit pops a blue layer
    const blue = drifter(world, 1, 330);
    step(world, 20);
    expect(world.drifters).toHaveLength(1);
    const red = world.drifters[0];
    expect(red.tier).toBe(0);
    expect(red.id).not.toBe(blue.id);
    expect(Math.abs(red.dist - 330)).toBeLessThanOrEqual(12);
  });
});

describe('waves', () => {
  it('clearing a wave gives the bonus and returns to build', () => {
    const world = quietWave();
    const acornsBefore = world.acorns;
    const events = step(world, 20);
    expect(events).toContainEqual({ type: 'waveEnd', wave: 1, bonus: ECONOMY.waveBonusBase + 1, leaks: 0 });
    expect(world.acorns).toBe(acornsBefore + ECONOMY.waveBonusBase + 1);
    expect(world.phase).toBe('build');
  });

  it('clearing wave 20 wins the game', () => {
    const world = createWorld();
    world.wave = WAVE_COUNT - 1;
    startWave(world);
    world.spawnQueue = [];
    const events = step(world, 20);
    expect(world.phase).toBe('won');
    expect(events).toContainEqual({ type: 'won' });
  });

  it('startWave does nothing outside the build phase', () => {
    const world = quietWave();
    expect(startWave(world)).toEqual([]);
    expect(world.wave).toBe(1);
  });
});

describe('upgrade and sell', () => {
  it('upgradeTower raises the level and spends the cost', () => {
    const world = createWorld();
    placeTower(world, 'flicker', 300, 160);
    const id = world.towers[0].id;
    const acornsBefore = world.acorns;
    const events = upgradeTower(world, id);
    expect(events).toEqual([{ type: 'upgrade', towerId: id, kind: 'flicker', level: 1 }]);
    expect(world.towers[0].level).toBe(1);
    expect(world.towers[0].spent).toBe(TOWERS.flicker.cost + TOWERS.flicker.upgradeCosts[0]);
    expect(world.acorns).toBe(acornsBefore - TOWERS.flicker.upgradeCosts[0]);
  });

  it('sellTower refunds floor(0.7 * spent) and removes the tower', () => {
    const world = createWorld();
    placeTower(world, 'flicker', 300, 160);
    upgradeTower(world, world.towers[0].id);
    const tower = world.towers[0];
    const id = tower.id;
    const acornsBefore = world.acorns;
    const refund = sellValue(tower);
    expect(refund).toBe(Math.floor(0.7 * tower.spent));
    const events = sellTower(world, id);
    expect(events).toEqual([{ type: 'sell', towerId: id, refund }]);
    expect(world.acorns).toBe(acornsBefore + refund);
    expect(world.towers).toHaveLength(0);
  });
});
