import { describe, expect, it, vi } from 'vitest';
import type { CarrierState, InputState, Sim, Surface, Terrain, Vec2, Vec3 } from '../types';
import { GROUND } from '../types';
import { TERRAIN_PROPS, WALK_SPEED } from '../config';
import { emptyHod } from './load';
import { approachVelocity, slopeClass, speedFor, stepMove, turnToward } from './move';

// Surfaces come from the stub terrain: deep, wetness and type are read from optional test hooks.
interface Hooks { wet?: (x: number, z: number) => number; deep?: (x: number, z: number) => boolean; mud?: boolean }
vi.mock('./surface', async () => {
  const { GROUND: G } = await import('../types');
  const { TERRAIN_PROPS: P } = await import('../config');
  return {
    surfaceAt: (t: Terrain & Hooks, _sim: unknown, x: number, z: number): Surface => {
      const type = t.deep?.(x, z) ? G.deep : t.mud ? G.mud : G.grass;
      const p = P.grass;
      return {
        type, height: t.heightAt(x, z), depth: 0, current: [0, 0], wetness: t.wet?.(x, z) ?? 0,
        speed: p.speed, drain: p.drain, bump: p.bump, slip: p.slip, pieceId: null,
      };
    },
  };
});

const DEG = Math.PI / 180;

function makeTerrain(h: (x: number, z: number) => number, hooks: Hooks & { pit?: (x: number, z: number) => boolean } = {}): Terrain & Hooks {
  const grad = (x: number, z: number): Vec2 => {
    const e = 1e-3;
    return [(h(x + e, z) - h(x - e, z)) / (2 * e), (h(x, z + e) - h(x, z - e)) / (2 * e)];
  };
  return {
    ...hooks,
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    heightAt: h,
    normalAt: (): Vec3 => [0, 1, 0],
    slopeAt(x, z, f) {
      const g = grad(x, z);
      const fw = [Math.sin(f), Math.cos(f)];
      const rt = [-Math.cos(f), Math.sin(f)];
      return [Math.atan(g[0] * fw[0] + g[1] * fw[1]), Math.atan(g[0] * rt[0] + g[1] * rt[1])];
    },
    slopeDeg: (x, z) => {
      const g = grad(x, z);
      return Math.atan(Math.hypot(g[0], g[1])) / DEG;
    },
    groundAt: () => GROUND.grass,
    coverAt: () => 0,
    pitAt: hooks.pit ?? (() => false),
    waterAt: (x, z) => ({ depth: 0, surfaceY: h(x, z), current: [0, 0] }),
    zoneAt: () => 'soaks',
  };
}

function makeSim(pos: Vec3): Sim {
  const carrier: CarrierState = {
    pos, vel: [0, 0, 0], facing: 0, yawRate: 0, accel: 0, tilt: [0, 0], tiltVel: [0, 0], zone: 'steady',
    stamina: 100, weariness: 0, chips: 0, hod: emptyHod(), oilcloth: false, hodOn: true,
    mode: 'walk', modeT: 0, stumbleT: 0, climb: null, sink: 0, stepUp: null, fallDir: [0, 0], fallFrom: 0,
    lastSafe: [pos[0], pos[1], pos[2]], respawn: null, lean: 0, brace: false, hurry: false, movingS: 0,
  };
  // move.ts only reads sim.carrier and sim.world.pieces (the stubbed surfaceAt ignores sim).
  return { carrier, world: { pieces: [] } } as unknown as Sim;
}

function input(move: Vec2 = [0, 0], extra: Partial<InputState> = {}): InputState {
  return {
    move, lean: 0, brace: false, hurry: false, interact: 0, setDown: 0, eat: 0,
    build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
    ...extra,
  };
}

const DT = 1 / 60;
const flat: Surface = {
  type: GROUND.grass, height: 0, depth: 0, current: [0, 0], wetness: 0,
  speed: TERRAIN_PROPS.grass.speed, drain: 1, bump: 0.1, slip: 0.1, pieceId: null,
};

describe('speedFor', () => {
  it('grass flat is walk speed', () => {
    expect(speedFor(flat, 0, 0, 'walk', false, false)).toBeCloseTo(1.6);
  });
  it('long grass is 0.8 of walk speed', () => {
    expect(speedFor({ ...flat, speed: 0.8 }, 0, 0, 'walk', false, false)).toBeCloseTo(1.28);
  });
  it('load ratio 1.5 cuts speed to 0.75', () => {
    expect(speedFor(flat, 0, 1.5, 'walk', false, false)).toBeCloseTo(1.2);
  });
  it('brace halves speed and hurry multiplies by 1.4', () => {
    expect(speedFor(flat, 0, 0, 'brace', false, false)).toBeCloseTo(0.8);
    expect(speedFor(flat, 0, 0, 'hurry', false, false)).toBeCloseTo(2.24);
  });
  it('15 degrees is x0.825', () => {
    expect(speedFor(flat, 15, 0, 'walk', false, false)).toBeCloseTo(1.32);
  });
  it('25 degrees dry is steep x0.4', () => {
    expect(speedFor(flat, 25, 0, 'walk', false, false)).toBeCloseTo(0.64);
  });
  it('tired halves speed and gives no hurry', () => {
    expect(speedFor(flat, 0, 0, 'walk', true, false)).toBeCloseTo(0.8);
    expect(speedFor(flat, 0, 0, 'hurry', true, false)).toBeCloseTo(0.8);
  });
  it('wobble is x0.8', () => {
    expect(speedFor(flat, 0, 0, 'walk', false, true)).toBeCloseTo(1.28);
  });
});

describe('slopeClass', () => {
  it('classes dry and wet slopes', () => {
    expect(slopeClass(30, false)).toBe('steep');
    expect(slopeClass(30, true)).toBe('tooSteep');
    expect(slopeClass(5, false)).toBe('ok');
    expect(slopeClass(10, false)).toBe('slow');
    expect(slopeClass(21, true)).toBe('steep');
    expect(slopeClass(26, true)).toBe('tooSteep');
    expect(slopeClass(21, false)).toBe('steep');
  });
});

describe('approachVelocity and turnToward', () => {
  it('speeds up at 4 m/s^2', () => {
    const r = approachVelocity([0, 0], [1.6, 0], 0.1);
    expect(r.accel).toBeCloseTo(4);
    expect(r.vel[0]).toBeCloseTo(0.4);
  });
  it('turns at 4 rad/s, 2.5 when loaded', () => {
    expect(turnToward(0, [1, 0], 0.1, 0).yawRate).toBeCloseTo(4);
    expect(turnToward(0, [1, 0], 0.1, 1.5).yawRate).toBeCloseTo(2.5);
  });
});

describe('stepMove', () => {
  it('a 0.3 m step-up unloaded is allowed and eases up', () => {
    const t = makeTerrain((x) => (x >= 0 ? 0.3 : 0));
    const sim = makeSim([-0.02, 0, 0]);
    sim.carrier.vel = [1.6, 0, 0];
    const m = stepMove(sim, t, input([1, 0]), DT);
    expect(sim.carrier.mode).toBe('stepup');
    expect(sim.carrier.stepUp).toEqual({ from: 0, to: 0.3 });
    expect(sim.carrier.pos[0]).toBeGreaterThan(0);
    expect(m.drop).toBe(0);
    expect(sim.carrier.stamina).toBeCloseTo(98);
  });

  it('a 0.4 m step with an item in the hands is refused', () => {
    const t = makeTerrain((x) => (x >= 0 ? 0.4 : 0));
    const sim = makeSim([-0.02, 0, 0]);
    sim.carrier.vel = [1.6, 0, 0];
    sim.carrier.hod.hands = { kind: 'plank', count: 1, condition: 1, soak: 0 };
    stepMove(sim, t, input([1, 0]), DT);
    expect(sim.carrier.pos[0]).toBeCloseTo(-0.02);
    expect(sim.carrier.mode).toBe('walk');
  });

  it('walking off a 1.5 m ledge returns drop 1.5', () => {
    const t = makeTerrain((x) => (x >= 0 ? 0 : 1.5));
    const sim = makeSim([-0.02, 1.5, 0]);
    sim.carrier.vel = [1.6, 0, 0];
    const m = stepMove(sim, t, input([1, 0]), DT);
    expect(m.drop).toBeCloseTo(1.5);
    expect(sim.carrier.pos[0]).toBeGreaterThan(0);
  });

  it('a 30 degree wet slope slides back to the last safe spot', () => {
    const k = Math.tan(30 * DEG);
    const t = makeTerrain((x) => k * x, { wet: () => 0.6 });
    const sim = makeSim([2, k * 2, 0]);
    sim.carrier.lastSafe = [1, k, 0];
    sim.carrier.vel = [1.6, 0, 0];
    const m = stepMove(sim, t, input([1, 0]), DT);
    expect(m.slid).toBe(true);
    expect(sim.carrier.pos[0]).toBeCloseTo(1);
  });

  it('stepping into deep water reports enteredDeep and does not move', () => {
    const t = makeTerrain(() => 0, { deep: (x) => x > 0 });
    const sim = makeSim([-0.02, 0, 0]);
    sim.carrier.vel = [1.6, 0, 0];
    const m = stepMove(sim, t, input([1, 0]), DT);
    expect(m.enteredDeep).toBe(true);
    expect(sim.carrier.pos[0]).toBeCloseTo(-0.02);
  });

  it('standing still in mud sinks 0.05 m/s (capped at 0.12)', () => {
    const t = makeTerrain(() => 0, { mud: true });
    const sim = makeSim([0, 0, 0]);
    for (let i = 0; i < 120; i++) stepMove(sim, t, input([0, 0]), DT);
    expect(sim.carrier.sink).toBeCloseTo(0.1);
    expect(sim.carrier.pos[1]).toBeCloseTo(-0.1);
    for (let i = 0; i < 600; i++) stepMove(sim, t, input([0, 0]), DT);
    expect(sim.carrier.sink).toBeCloseTo(0.12);
  });
});
