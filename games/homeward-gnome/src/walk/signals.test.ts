import { describe, it, expect } from 'vitest';
import type { Sim, Terrain } from '../types';
import { GROUND, MODE_CODE } from '../types';
import { newSim, newWorld } from '../rules/save';
import { toSignals } from './signals';

// Flat or sloped stub terrain: height rises by `slope` per metre toward +z.
function terrain(slope = 0): Terrain {
  return {
    bounds: { minX: -100, maxX: 200, minZ: -100, maxZ: 200 },
    heightAt: (_x: number, z: number) => slope * z,
    normalAt: () => [0, 1, 0],
    slopeAt: () => [0, 0],
    slopeDeg: () => 0,
    groundAt: () => GROUND.grass,
    coverAt: () => 0,
    pitAt: () => false,
    waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
    zoneAt: () => 'soaks',
  } as Terrain;
}

function sim(slope = 0): Sim {
  return newSim(newWorld(1), terrain(slope), { id: 'me', name: 'me' });
}

const NUMBER_KEYS_SCALAR = [
  'speed', 'fwd', 'yawRate', 'load', 'loadHigh', 'front', 'handsFree', 'stumble', 'terrain', 'depth', 'bump',
  'slip', 'sink', 'brace', 'hurry', 'climb', 'climbPhase', 'stamina', 'mode', 'modeT', 'stepUp', 'facing', 'bridgeRoll',
] as const;
const ARRAY_LENGTHS: Record<string, number> = {
  tilt: 2, groundL: 3, groundR: 3, slope: 2, wind: 2, fallDir: 2, pos: 3, vel: 2,
};

describe('toSignals', () => {
  it('gives finite numbers and arrays of the right lengths', () => {
    const s = sim();
    const out = toSignals(s, terrain());
    for (const k of NUMBER_KEYS_SCALAR) expect(Number.isFinite(out[k] as number), k).toBe(true);
    for (const [k, n] of Object.entries(ARRAY_LENGTHS)) {
      const arr = out[k] as number[];
      expect(arr.length, k).toBe(n);
      for (const v of arr) expect(Number.isFinite(v), k).toBe(true);
    }
  });

  it('reports the mode code and an empty hod as hands free', () => {
    const s = sim();
    const out = toSignals(s, terrain());
    expect(out.mode).toBe(MODE_CODE[s.carrier.mode]);
    expect(out.handsFree).toBe(1);
    expect(out.front).toBe(0);
    expect(out.load).toBe(0);
  });

  it('walking uphill on a slope gives groundL[2] > groundL[0]', () => {
    const s = sim(0.5);
    s.carrier.pos = [0, 0, 0];
    s.carrier.facing = 0;                  // forward is +z, uphill
    const out = toSignals(s, terrain(0.5));
    expect(out.groundL[2]).toBeGreaterThan(out.groundL[0]);
    expect(out.groundR[2]).toBeGreaterThan(out.groundR[0]);
  });

  it('sets fwd from the velocity along facing', () => {
    const s = sim();
    s.carrier.facing = 0;
    s.carrier.vel = [0, 0, 1.6];
    const out = toSignals(s, terrain());
    expect(out.fwd).toBeCloseTo(1, 6);
    expect(out.speed).toBeCloseTo(1.6, 6);
  });
});
