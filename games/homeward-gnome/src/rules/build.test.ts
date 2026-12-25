import { describe, expect, it, vi } from 'vitest';
import { createBus } from '../events';
import { GROUND, type HodSlots, type InputState, type ItemStack, type PieceKind, type Terrain, type Vec3 } from '../types';
import { MAP } from '../config';
import { newSim, newWorld } from './save';
import { costOf, missingFor, payCost, stepBuild } from './build';

// Placement rules are R9/R10's job; here a plain stand-in: any spot is valid, spans get a 2 m far end.
vi.mock('./place', () => ({
  placeQuery: () => ({ heightAt: () => 0, slopeDeg: () => 0, depthAt: () => 0, inBounds: () => true }),
  validatePlacement: (_k: PieceKind, a: Vec3, b: Vec3 | undefined, rot: number) => ({
    ok: true, reason: '', a, b: b ?? [a[0] + Math.sin(rot) * 2, a[1], a[2] + Math.cos(rot) * 2],
  }),
  defaultSpanEnd: () => undefined,
}));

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

const stack = (kind: ItemStack['kind'], count: number, jobId?: ItemStack['jobId']): ItemStack =>
  ({ kind, count, condition: 1, soak: 0, jobId });
const hodWith = (over: Partial<HodSlots> = {}): HodSlots => ({
  low: null, mid: null, high: null, hookL: null, hookR: null, hands: null, ...over,
});
const idle = (): InputState => ({
  move: [0, 0], lean: 0, brace: false, hurry: false, interact: 0, setDown: 0, eat: 0,
  build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
});

describe('costOf and missingFor', () => {
  it('path picks planks, then stones, else planks', () => {
    expect(costOf('path', hodWith({ mid: stack('plank', 2) }))).toEqual({ plank: 2 });
    expect(costOf('path', hodWith({ mid: stack('stone', 2) }))).toEqual({ stone: 2 });
    expect(costOf('path', hodWith())).toEqual({ plank: 2 });
  });

  it('missingFor names the first short material, plural with s', () => {
    expect(missingFor('plank', hodWith())).toBe('Need 1 more plank');
    expect(missingFor('zip', hodWith({ low: stack('rope', 1) }))).toBe('Need 2 more ropes');
    expect(missingFor('plank', hodWith({ mid: stack('plank', 1) }))).toBeNull();
  });
});

describe('payCost', () => {
  it('takes non-job planks before job cargo and changes nothing when short', () => {
    const h = hodWith({ mid: stack('plank', 2), low: stack('plank', 2, 'd2') });
    expect(payCost(h, { plank: 2 })).toBe(true);
    expect(h.mid).toBeNull();
    expect(h.low?.count).toBe(2);

    const short = hodWith({ mid: stack('plank', 1) });
    expect(payCost(short, { plank: 2 })).toBe(false);
    expect(short.mid?.count).toBe(1);
  });
});

describe('stepBuild', () => {
  it('open, select a plank, aim, confirm, then 1.5 s later one piece exists and one plank left the hod', () => {
    const sim = newSim(newWorld(1), terrain, { id: 't', name: 'T' });
    sim.carrier.hod = hodWith({ mid: stack('plank', 2) });
    const bus = createBus();
    const built: number[] = [];
    const hammer: boolean[] = [];
    bus.on('built', () => built.push(1));
    bus.on('hammer', (p) => hammer.push(p.on));
    const input = idle();

    input.build = { ...input.build, open: 1, kind: 'plank' };
    stepBuild(sim, terrain, input, 0.5, bus);
    expect(sim.build.open).toBe(true);
    expect(sim.build.ghost?.ok).toBe(true);

    input.build = { ...input.build, aim: [sim.carrier.pos[0], 0, sim.carrier.pos[2] + 2], confirm: 1 };
    stepBuild(sim, terrain, input, 0.5, bus);
    expect(sim.build.progress).toBe(0);
    for (let i = 0; i < 3; i++) stepBuild(sim, terrain, input, 0.5, bus);

    expect(sim.world.pieces).toHaveLength(1);
    expect(sim.world.pieces[0].kind).toBe('plank');
    expect(sim.world.pieces[0].origin).toBe('mine');
    expect(sim.carrier.hod.mid?.count).toBe(1);
    expect(built).toHaveLength(1);
    expect(hammer).toEqual([true, false]);
    expect(sim.world.stats.built).toBe(1);
  });

  it('an invalid ghost never builds', () => {
    const sim = newSim(newWorld(1), terrain, { id: 't', name: 'T' });
    const bus = createBus();
    const input = idle();
    input.build = { ...input.build, open: 1, kind: 'plank' };
    stepBuild(sim, terrain, input, 0.5, bus);
    expect(sim.build.ghost?.ok).toBe(false);
    expect(sim.build.ghost?.reason).toBe('Need 1 more plank');

    input.build = { ...input.build, confirm: 1 };
    for (let i = 0; i < 10; i++) stepBuild(sim, terrain, input, 0.5, bus);
    expect(sim.build.progress).toBe(-1);
    expect(sim.world.pieces).toHaveLength(0);
  });

  it('a path on the middle of bank1 raises pathRepair.bank1 to 0.5', () => {
    const sim = newSim(newWorld(1), terrain, { id: 't', name: 'T' });
    sim.carrier.pos = [-26, 0, 21];
    sim.carrier.hod = hodWith({ mid: stack('plank', 2) });
    const bus = createBus();
    const input = idle();
    input.build = { ...input.build, open: 1, kind: 'path', aim: [-26.5, 0, 21.5] };
    stepBuild(sim, terrain, input, 0.5, bus);
    input.build = { ...input.build, confirm: 1 };
    stepBuild(sim, terrain, input, 0.5, bus);
    for (let i = 0; i < 4; i++) stepBuild(sim, terrain, input, 0.5, bus);

    expect(sim.world.pieces).toHaveLength(1);
    expect(sim.world.pieces[0].variant).toBe('boardwalk');
    expect(sim.world.pathRepair.bank1).toBe(0.5);
  });
});
