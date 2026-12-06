import { describe, expect, it, vi } from 'vitest';
import type { InputState, LooseItem, Piece, Sim, Terrain, Vec3 } from '../types';
import { createBus } from '../events';
import { CLIMB_SPEED, HAUL_T } from '../config';
import { canClimb, startClimb, startHaul, startZip, stepClimb, zipSpeed } from './climb';

// The helpers climb.ts reads from other areas are mocked, so these tests do not depend on their stubs.
const ctl = vi.hoisted(() => ({ ratio: 0 }));
vi.mock('./load', async (importOriginal) => {
  const m = await importOriginal<typeof import('./load')>();
  return { ...m, loadRatio: () => ctl.ratio };
});
vi.mock('./fall', async (importOriginal) => {
  const m = await importOriginal<typeof import('./fall')>();
  return {
    ...m,
    looseNear: (sim: Sim, x: number, z: number, r: number): LooseItem | null =>
      sim.world.loose.find((i) => Math.hypot(i.pos[0] - x, i.pos[2] - z) <= r) ?? null,
  };
});
vi.mock('./pieces', async (importOriginal) => {
  const m = await importOriginal<typeof import('./pieces')>();
  return { ...m, isBroken: (p: Piece) => p.wear <= 0 };
});

const terrain = { heightAt: () => 0 } as unknown as Terrain;
const DT = 1 / 60;

function piece(over: Partial<Piece> & Pick<Piece, 'id' | 'kind' | 'a'>): Piece {
  return { loc: 'soaks', rot: 0, wear: 50, builtDay: 1, by: { id: 'me', name: 'me' }, origin: 'mine', tips: 0, ...over } as Piece;
}

function makeSim(pieces: Piece[], pos: Vec3, loose: LooseItem[] = []): Sim {
  const sim = {
    world: { pieces, loose },
    carrier: {
      pos: [...pos], vel: [0, 0, 0], facing: 0, yawRate: 0, accel: 0, tilt: [0, 0], tiltVel: [0, 0], zone: 'steady',
      stamina: 100, weariness: 0, chips: 0, hod: { low: null, mid: null, high: null, hookL: null, hookR: null, hands: null },
      oilcloth: false, hodOn: true, mode: 'walk', modeT: 0, stumbleT: 0, climb: null, sink: 0, stepUp: null,
      fallDir: [0, 0], fallFrom: 0, lastSafe: [...pos], respawn: null, lean: 0, brace: false, hurry: false, movingS: 0,
    },
  };
  return sim as unknown as Sim;
}

function input(mx = 0, mz = 0): InputState {
  return {
    move: [mx, mz], lean: 0, brace: false, hurry: false, interact: 0, setDown: 0, eat: 0,
    build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
  };
}

/** Steps until the carrier leaves `mode`, or `maxS` seconds pass. Returns the seconds used. */
function runUntilWalk(sim: Sim, bus: ReturnType<typeof createBus>, move: InputState, maxS = 60): number {
  let time = 0;
  while (sim.carrier.mode !== 'walk' && time < maxS) {
    stepClimb(sim, terrain, move, DT, bus);
    time += DT;
  }
  return time;
}

describe('canClimb', () => {
  const ladder = piece({ id: 'L', kind: 'ladder', a: [0, 2, 2], b: [0, 0, 0] });

  it('refuses a ladder at load ratio 1.3 and accepts 1.0', () => {
    const sim = makeSim([ladder], [0, 0, 0.1]);
    ctl.ratio = 1.3;
    expect(canClimb(sim, ladder)).toMatch(/Too heavy for the ladder/);
    ctl.ratio = 1.0;
    expect(canClimb(sim, ladder)).toBeNull();
  });

  it('refuses when something is in the hands', () => {
    const sim = makeSim([ladder], [0, 0, 0.1]);
    ctl.ratio = 0.5;
    sim.carrier.hod.hands = { kind: 'plank', count: 1, condition: 1, soak: 0 };
    expect(canClimb(sim, ladder)).toBe('Hands must be free');
  });

  it('refuses a broken piece', () => {
    const broken = piece({ id: 'B', kind: 'ladder', a: [0, 2, 2], b: [0, 0, 0], wear: 0 });
    ctl.ratio = 0;
    expect(canClimb(makeSim([broken], [0, 0, 0.1]), broken)).toBe('Broken');
  });
});

describe('ladder', () => {
  it('climbs a 2 m ladder in about 2 / CLIMB_SPEED seconds', () => {
    ctl.ratio = 0;
    // 2 m long (a 2 m rise with a 0.3 m lean off the foot), nearer the foot.
    const ladder = piece({ id: 'L', kind: 'ladder', a: [0, 2, 0.3], b: [0, 0, 0] });
    const sim = makeSim([ladder], [0, 0, 0.1]);
    const bus = createBus();
    expect(startClimb(sim, ladder)).toBe(true);
    expect(sim.carrier.mode).toBe('climb');
    expect(sim.carrier.climb?.kind).toBe(1);
    expect(sim.carrier.climb?.from).toEqual([0, 0, 0]);
    const secs = runUntilWalk(sim, bus, input(0, 1));
    expect(secs).toBeCloseTo(2 / CLIMB_SPEED, 0);
    // Steps 0.6 m off the top anchor, away from the ladder.
    expect(sim.carrier.pos[1]).toBeCloseTo(2, 5);
    expect(sim.carrier.pos[2]).toBeCloseTo(0.3 + 0.6, 1);
  });

  it('climbs down from the top anchor when nearer to it', () => {
    ctl.ratio = 0;
    const ladder = piece({ id: 'L', kind: 'ladder', a: [0, 2, 2], b: [0, 0, 0] });
    const sim = makeSim([ladder], [0, 2, 1.9]);
    expect(startClimb(sim, ladder)).toBe(true);
    expect(sim.carrier.climb?.kind).toBe(1);
    expect(sim.carrier.climb?.from).toEqual([0, 2, 2]);
  });

  it('does not move unless the gnome is pushing', () => {
    ctl.ratio = 0;
    const ladder = piece({ id: 'L', kind: 'ladder', a: [0, 2, 2], b: [0, 0, 0] });
    const sim = makeSim([ladder], [0, 0, 0.1]);
    const bus = createBus();
    startClimb(sim, ladder);
    for (let i = 0; i < 120; i++) stepClimb(sim, terrain, input(0, 0), DT, bus);
    expect(sim.carrier.mode).toBe('climb');
    expect(sim.carrier.climb?.t).toBe(0);
  });
});

describe('zip line', () => {
  const zip = piece({ id: 'Z', kind: 'zip', a: [0, 20, 0], b: [38, 14, 0] });

  function runZip(r: number): { secs: number; arrived: number; sim: Sim; pieceUsed: number } {
    ctl.ratio = r;
    const sim = makeSim([zip], [0, 0, 0]);
    const bus = createBus();
    let arrived = 0;
    let pieceUsed = 0;
    bus.on('zipArrived', () => { arrived++; });
    bus.on('pieceUsed', () => { pieceUsed++; });
    expect(startZip(sim, zip)).toBe(true);
    const secs = runUntilWalk(sim, bus, input(0, 0));
    return { secs, arrived, sim, pieceUsed };
  }

  it('reaches the far end and emits zipArrived', () => {
    const run = runZip(0);
    expect(run.arrived).toBe(1);
    expect(run.pieceUsed).toBe(1);
    expect(run.sim.carrier.mode).toBe('walk');
    expect(run.sim.carrier.pos[0]).toBeGreaterThan(38);
  });

  it('arrives sooner with a loaded gnome (r 1) than with r 0', () => {
    expect(zipSpeed(1)).toBeGreaterThan(zipSpeed(0));
    const light = runZip(0);
    const loaded = runZip(1);
    expect(loaded.arrived).toBe(1);
    expect(loaded.secs).toBeLessThan(light.secs);
  });
});

describe('haul', () => {
  it('moves the loose item to the gnome after HAUL_T seconds', () => {
    ctl.ratio = 0;
    const rope = piece({ id: 'R', kind: 'rope', a: [0, 6, 0], b: [10, 0, 0] });
    const item: LooseItem = {
      id: 'i1', stack: { kind: 'stone', count: 1, condition: 1, soak: 0 }, pos: [10.5, 0, 0.5], vel: [0, 0], lost: false,
    };
    const sim = makeSim([rope], [0.2, 6, 0], [item]);
    const bus = createBus();
    expect(startHaul(sim, rope)).toBe(true);
    expect(sim.carrier.mode).toBe('haul');
    const steps = (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) stepClimb(sim, terrain, input(), DT, bus); };
    steps(HAUL_T - 0.1);
    expect(item.pos[0]).toBe(10.5);
    steps(0.2);
    expect(sim.carrier.mode).toBe('walk');
    expect(Math.hypot(item.pos[0] - sim.carrier.pos[0], item.pos[2] - sim.carrier.pos[2])).toBeLessThan(1);
  });

  it('refuses when no loose item is at the foot', () => {
    ctl.ratio = 0;
    const rope = piece({ id: 'R', kind: 'rope', a: [0, 6, 0], b: [10, 0, 0] });
    expect(startHaul(makeSim([rope], [0.2, 6, 0]), rope)).toBe(false);
  });
});
