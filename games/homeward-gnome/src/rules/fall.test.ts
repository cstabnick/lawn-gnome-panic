import { describe, expect, it } from 'vitest';
import { MAP } from '../config';
import { GROUND, type HodSlots, type ItemKind, type ItemStack, type Terrain } from '../types';
import { newSim, newWorld } from './save';
import {
  dropLoose, fallIntoWater, looseNear, pickUpLoose, spillSlots, startFall, stepFallModes, stepLoose,
} from './fall';

const ME = { id: 't', name: 'T' };

function terrain(opts: { slope?: number; water?: (x: number, z: number) => { depth: number; current: [number, number]; surfaceY: number } } = {}): Terrain {
  const tan = Math.tan(((opts.slope ?? 0) * Math.PI) / 180);
  const n = Math.hypot(tan, 1);
  return {
    bounds: { minX: MAP.minX, maxX: MAP.maxX, minZ: MAP.minZ, maxZ: MAP.maxZ },
    // a plane rising toward +x at `slope` degrees: downhill is -x
    heightAt: (x) => x * tan,
    normalAt: () => [-tan / n, 1 / n, 0],
    slopeAt: () => [0, 0],
    slopeDeg: () => opts.slope ?? 0,
    groundAt: () => GROUND.grass,
    coverAt: () => 0,
    pitAt: () => false,
    waterAt: (x, z) => {
      const w = opts.water?.(x, z);
      return w ? { depth: w.depth, surfaceY: w.surfaceY, current: w.current } : { depth: 0, surfaceY: 0, current: [0, 0] };
    },
    zoneAt: () => 'soaks',
  };
}

function stack(kind: ItemKind, count = 1, condition = 1): ItemStack {
  return { kind, count, condition, soak: 0 };
}

function loadedSim(t: Terrain) {
  const sim = newSim(newWorld(7), t, ME);
  const hod: HodSlots = {
    low: stack('plank', 1), mid: stack('plank', 1), high: stack('plank', 1),
    hookL: stack('letter', 1), hookR: stack('letter', 1), hands: stack('rope', 1),
  };
  sim.carrier.hod = hod;
  return sim;
}

describe('spillSlots', () => {
  it('spills high, hooks and hands from 0 m, everything from 3.5 m', () => {
    expect(spillSlots(0).sort()).toEqual(['high', 'hookL', 'hookR', 'hands'].sort());
    expect(spillSlots(3.5)).toHaveLength(6);
  });
});

describe('startFall', () => {
  it('from 0 m spills high, hooks and hands but keeps low and mid', () => {
    const t = terrain();
    const sim = loadedSim(t);
    const n = startFall(sim, t, 0);
    expect(n).toBe(4);
    expect(sim.carrier.hod.low).not.toBeNull();
    expect(sim.carrier.hod.mid).not.toBeNull();
    expect(sim.carrier.hod.high).toBeNull();
    expect(sim.carrier.hod.hookL).toBeNull();
    expect(sim.carrier.hod.hookR).toBeNull();
    expect(sim.carrier.hod.hands).toBeNull();
    expect(sim.world.loose).toHaveLength(4);
  });

  it('from 3.5 m spills everything and adds two chips', () => {
    const t = terrain();
    const sim = loadedSim(t);
    const n = startFall(sim, t, 3.5);
    expect(n).toBe(6);
    expect(Object.values(sim.carrier.hod).every((s) => s === null)).toBe(true);
    expect(sim.world.loose).toHaveLength(6);
    expect(sim.carrier.chips).toBe(2);
  });

  it('a clay jar (fragility 1) ends at condition 0.6', () => {
    const t = terrain();
    const sim = loadedSim(t);
    sim.carrier.hod.high = stack('clayJar', 1, 1);
    startFall(sim, t, 0);
    const jar = sim.world.loose.find((l) => l.stack.kind === 'clayJar');
    expect(jar?.stack.condition).toBeCloseTo(0.6, 6);
  });

  it('adds one chip and enters the fall mode from 0 m', () => {
    const t = terrain();
    const sim = loadedSim(t);
    startFall(sim, t, 0);
    expect(sim.carrier.chips).toBe(1);
    expect(sim.carrier.mode).toBe('fall');
    expect(sim.carrier.fallFrom).toBe(0);
    expect(sim.world.stats.falls).toBe(1);
  });

  it('god mode spills nothing and keeps the load', () => {
    const t = terrain();
    const sim = loadedSim(t);
    sim.god = true;
    sim.carrier.tilt = [0.3, 0.2];
    expect(startFall(sim, t, 3.5)).toBe(0);
    expect(sim.carrier.tilt).toEqual([0, 0]);
    expect(Object.values(sim.carrier.hod).every((s) => s !== null)).toBe(true);
    expect(sim.world.loose).toHaveLength(0);
    expect(sim.carrier.chips).toBe(0);
  });

  it('a loose item on a 20 deg slope moves downhill', () => {
    const t = terrain({ slope: 20 });
    const sim = loadedSim(t);
    dropLoose(sim, stack('rope', 1), 0, 0, 0);
    const item = sim.world.loose[0];
    for (let i = 0; i < 60; i++) stepLoose(sim, t, 1 / 60);
    expect(item.pos[0]).toBeLessThan(-0.5);
    expect(item.vel[0]).toBeLessThan(0);
  });

  it('a loose item in a current drifts and stops where the depth falls under 0.05', () => {
    const t = terrain({
      water: (x) => (x < 5 ? { depth: 0.3, current: [0.5, 0], surfaceY: 0.2 } : { depth: 0, current: [0, 0], surfaceY: 0 }),
    });
    const sim = loadedSim(t);
    dropLoose(sim, stack('rope', 1), 0, 0, 0.2);
    const item = sim.world.loose[0];
    for (let i = 0; i < 1200; i++) stepLoose(sim, t, 1 / 60);
    expect(item.pos[0]).toBeGreaterThanOrEqual(5);
    expect(item.pos[0]).toBeLessThan(5.3);
    const stopped = item.pos[0];
    for (let i = 0; i < 300; i++) stepLoose(sim, t, 1 / 60);
    expect(item.pos[0]).toBeCloseTo(stopped, 6);
  });

  it('a loose item that drifts past the far end is lost at the wash-up point', () => {
    const t = terrain({ water: () => ({ depth: 0.3, current: [0, 5], surfaceY: 0.2 }) });
    const sim = loadedSim(t);
    dropLoose(sim, stack('rope', 1), 0, 0, 0.2);
    sim.world.loose[0].pos = [0, 0.2, 107.99];
    stepLoose(sim, t, 1 / 60);
    expect(sim.world.loose[0].lost).toBe(true);
    expect(sim.world.loose[0].pos[0]).toBe(-6);
    expect(sim.world.loose[0].pos[2]).toBe(58);
  });

  it('fall -> getup -> walk takes 2.1 s', () => {
    const t = terrain();
    const sim = loadedSim(t);
    startFall(sim, t, 0);
    let time = 0;
    while (sim.carrier.mode !== 'walk' && time < 10) {
      stepFallModes(sim.carrier, 1 / 60);
      time += 1 / 60;
    }
    expect(sim.carrier.mode).toBe('walk');
    expect(time).toBeGreaterThanOrEqual(2.1 - 1e-6);
    expect(time).toBeLessThan(2.2);
  });

  it('fallIntoWater spills, then moves the carrier to the last safe spot', () => {
    const t = terrain();
    const sim = loadedSim(t);
    sim.carrier.lastSafe = [3, 0, 4];
    const n = fallIntoWater(sim, t);
    expect(n).toBe(4);
    expect(sim.carrier.pos).toEqual([3, 0, 4]);
    expect(sim.carrier.mode).toBe('fall');
  });
});

describe('loose pickup', () => {
  it('finds the nearest loose item in reach and removes it only when it goes into the hod', () => {
    const t = terrain();
    const sim = newSim(newWorld(3), t, ME);
    dropLoose(sim, stack('peg', 2), 0, 0, 0);
    dropLoose(sim, stack('twig', 1), 5, 5, 0);
    const near = looseNear(sim, 0.4, 0, 1.5);
    expect(near?.stack.kind).toBe('peg');
    expect(looseNear(sim, 20, 20, 1.5)).toBeNull();
    const id = near!.id;
    const ok = pickUpLoose(sim, id);
    expect(sim.world.loose.some((l) => l.id === id)).toBe(!ok);
    expect(pickUpLoose(sim, 'nope')).toBe(false);
  });

  it('dropLoose gives every item a unique id', () => {
    const sim = newSim(newWorld(3), terrain(), ME);
    for (let i = 0; i < 20; i++) dropLoose(sim, stack('rope', 1), i, 0, 0);
    const ids = new Set(sim.world.loose.map((l) => l.id));
    expect(ids.size).toBe(20);
  });
});
