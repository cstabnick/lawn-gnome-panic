import { describe, expect, it } from 'vitest';
import { createBus } from '../events';
import { GROUND, type InputState, type Terrain } from '../types';
import { MAP } from '../config';
import { newSim, newWorld, saveWorld } from './save';
import { stepWorld } from './world';

const terrain: Terrain = {
  bounds: { minX: MAP.minX, maxX: MAP.maxX, minZ: MAP.minZ, maxZ: MAP.maxZ },
  heightAt: () => 0,
  normalAt: () => [0, 1, 0],
  slopeAt: () => [0, 0],
  slopeDeg: () => 0,
  groundAt: () => GROUND.grass,
  coverAt: () => 0,
  pitAt: () => false,
  waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
  zoneAt: () => 'soaks',
};

const input: InputState = {
  move: [0, 0], lean: 0, brace: false, hurry: false, interact: 0, setDown: 0, eat: 0,
  build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
};

describe('stepWorld', () => {
  it('runs 600 fixed steps as 10 s without throwing and saves as v1', () => {
    const sim = newSim(newWorld(1), terrain, { id: 't', name: 'T' });
    const bus = createBus();
    for (let i = 0; i < 600; i++) stepWorld(sim, terrain, input, 1 / 60, bus);
    expect(Math.abs(sim.t - 10)).toBeLessThan(1e-6);
    const saved = JSON.parse(saveWorld(sim));
    expect(saved.v).toBe(1);
  });
});
