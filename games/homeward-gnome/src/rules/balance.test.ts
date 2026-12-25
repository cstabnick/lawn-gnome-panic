import { describe, expect, it, vi } from 'vitest';
import { FALL, GNOME_COM, STEP, STUMBLE, STUMBLE_T, WOBBLE } from '../config';
import { GROUND, type Builder, type InputState, type Terrain } from '../types';
import type { MoveResult } from './move';
import {
  disturbValues, integrateAxis, rightingK, staticOffset, stepBalance, tippingA, zoneOf,
} from './balance';
import { newSim, newWorld } from './save';

// Fixed load for the stepBalance test, and no wind or sprinkler, so the result only depends on the balance physics.
vi.mock('./load', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./load')>()),
  loadRatio: () => 1,
  centreOfMass: () => ({ side: -0.12, height: 0.4, fore: 0 }),
  stackHeight: () => 0,
}));
vi.mock('./weather', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./weather')>()),
  windAt: () => [0, 0],
}));
vi.mock('./wet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./wet')>()),
  sprinklerAt: () => ({ wet: 0, push: [0, 0] }),
}));

// Deterministic noise in -1..1
function noiseSource(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return (s / 4294967296) * 2 - 1;
  };
}

const flatNoDisturb = {
  slope: [0, 0] as [number, number], accel: 0, speed: 0, yawRate: 0, windSide: 0, windAhead: 0, stackH: 0,
  currentSide: 0, depth: 0, pushSide: 0, pushAhead: 0, bump: 0, slip: 0, slopeDeg: 0, comFore: 0,
  n1: 0, n2: 0, n3: 0, n4: 0,
};

describe('balance physics', () => {
  it('unloaded on flat ground at speed 1 stays steady for 60 s with noise', () => {
    const a = tippingA(0, GNOME_COM);
    const k = rightingK(100, false);
    const off = staticOffset({ side: 0, height: GNOME_COM, fore: 0 });
    const n = noiseSource(7);
    let p = 0, pv = 0, q = 0, qv = 0, worst = 0;
    for (let i = 0; i < 60 / STEP; i++) {
      const d = disturbValues({
        ...flatNoDisturb, speed: 1, bump: 0.2, n1: n(), n2: n(), n3: n(), n4: n(),
      });
      [p, pv] = integrateAxis(p, pv, a, k, off[0], d.pitch, 0, STEP);
      [q, qv] = integrateAxis(q, qv, a, k, off[1], d.roll, 0, STEP);
      worst = Math.max(worst, Math.abs(p), Math.abs(q));
    }
    expect(worst).toBeLessThan(WOBBLE);
    expect(zoneOf([p, q])).toBe('steady');
  });

  it('30 kg fresh and unbraced falls within 10 s', () => {
    const a = tippingA(2, 0.51);
    const k = rightingK(100, false);
    const off = staticOffset({ side: 0, height: 0.51, fore: 0.18 });
    let p = 0, pv = 0, maxP = 0;
    for (let i = 0; i < 10 / STEP; i++) {
      [p, pv] = integrateAxis(p, pv, a, k, off[0], 0, 0, STEP);
      maxP = Math.max(maxP, Math.abs(p));
    }
    expect(maxP).toBeGreaterThan(FALL);
  });

  it('30 kg braced stays under STUMBLE for 30 s', () => {
    const a = tippingA(2, 0.51);
    const k = rightingK(100, true);
    const off = staticOffset({ side: 0, height: 0.51, fore: 0.18 });
    let p = 0, pv = 0, maxP = 0;
    for (let i = 0; i < 30 / STEP; i++) {
      [p, pv] = integrateAxis(p, pv, a, k, off[0], 0, 0, STEP);
      maxP = Math.max(maxP, Math.abs(p));
    }
    expect(maxP).toBeLessThan(STUMBLE);
  });

  it('15 kg fresh settles under WOBBLE', () => {
    const a = tippingA(1, 0.40);
    const k = rightingK(100, false);
    const off = staticOffset({ side: 0, height: 0.40, fore: 0.134 });
    let p = 0, pv = 0;
    for (let i = 0; i < 10 / STEP; i++) {
      [p, pv] = integrateAxis(p, pv, a, k, off[0], 0, 0, STEP);
    }
    expect(Math.abs(p)).toBeLessThan(WOBBLE);
  });

  it('a lopsided roll offset puts the gnome in stumble, and full lean the right way recovers under STUMBLE in 0.6 s', () => {
    const com = { side: -0.12, height: 0.40, fore: 0 };
    const a = tippingA(1, com.height);
    const k = rightingK(100, false);
    const off = staticOffset(com);
    let q = 0, qv = 0;
    for (let i = 0; i < 3 / STEP; i++) {
      [q, qv] = integrateAxis(q, qv, a, k, off[1], 0, 0, STEP);
    }
    expect(zoneOf([0, q])).toBe('stumble');
    let t = 0;
    while (Math.abs(q) >= STUMBLE && t < 2) {
      [q, qv] = integrateAxis(q, qv, a, k, off[1], 0, -1, STEP);
      t += STEP;
    }
    expect(Math.abs(q)).toBeLessThan(STUMBLE);
    expect(t).toBeLessThanOrEqual(0.6);
  });
});

describe('stepBalance', () => {
  it("returns 'stumbled' then 'fell' after STUMBLE_T with no lean", () => {
    const terrain = {
      bounds: { minX: -150, maxX: 150, minZ: -110, maxZ: 110 },
      heightAt: () => 0, normalAt: () => [0, 1, 0], slopeAt: () => [0, 0], slopeDeg: () => 0,
      groundAt: () => GROUND.grass, coverAt: () => 0, pitAt: () => false,
      waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }), zoneAt: () => 'soaks',
    } as unknown as Terrain;
    const me: Builder = { id: 'me', name: 'Me' };
    const sim = newSim(newWorld(1), terrain, me);
    const c = sim.carrier;
    c.tilt = [0, 0];
    c.tiltVel = [0, 0];
    c.mode = 'walk';
    c.stumbleT = 0;
    c.lean = 0;
    c.stamina = 100;
    c.brace = false;
    c.hodOn = true;
    c.zone = 'steady';
    sim.god = false;
    const m: MoveResult = {
      speed: 0, accel: 0, slope: [0, 0], grade: 0, drop: 0, enteredDeep: false, slid: false, pit: false,
      surface: {
        type: GROUND.grass, height: 0, depth: 0, current: [0, 0], wetness: 0,
        speed: 1, drain: 1, bump: 0, slip: 0, pieceId: null,
      },
    };
    const input = {} as InputState;

    let t = 0;
    let stumbledAt = -1;
    while (t < 20 && stumbledAt < 0) {
      const r = stepBalance(sim, m, input, STEP);
      t += STEP;
      if (r === 'stumbled') stumbledAt = t;
      else expect(r).toBe('none');
    }
    expect(stumbledAt).toBeGreaterThan(0);

    let fellAt = -1;
    while (t < 40 && fellAt < 0) {
      const r = stepBalance(sim, m, input, STEP);
      t += STEP;
      if (r === 'fell') fellAt = t;
      else expect(r).toBe('none');
    }
    expect(fellAt).toBeGreaterThan(0);
    expect(fellAt - stumbledAt).toBeGreaterThanOrEqual(STUMBLE_T - 2 * STEP);
    expect(fellAt - stumbledAt).toBeLessThanOrEqual(STUMBLE_T + 2 * STEP);
  });
});
