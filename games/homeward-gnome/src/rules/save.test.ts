import { describe, expect, it } from 'vitest';
import type { Piece, Sim, Terrain, WorldState } from '../types';
import { DAY_LEN, WET_D, WET_W } from '../config';
import { loadWorld, mergeWorlds, newWorld, saveWorld } from './save';
import { emptyWetness } from './wet';

const flat: Terrain = {
  bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
  heightAt: () => 0,
  slopeDeg: () => 0,
  waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
} as unknown as Terrain;

function simOf(world: WorldState): Sim {
  return { world, carrier: { pos: [...world.carrier.pos], stamina: 80, weariness: 3, chips: 2, hod: world.carrier.hod, oilcloth: true } } as unknown as Sim;
}

function plank(id: string, x: number, z: number, tips = 0): Piece {
  return { id, kind: 'plank', loc: 'soaks', a: [x, 0, z], b: [x + 2, 0, z], rot: 0, wear: 10, builtDay: 1, by: { id: 'me', name: 'me' }, origin: 'mine', tips };
}

describe('save and load', () => {
  it('round-trips a world apart from wetness quantising', () => {
    const world = newWorld(7);
    world.wetness = emptyWetness().map((_, i) => (i % 7) * 0.33);
    world.pieces = [plank('p1', 10, 10, 2)];
    world.story = { flag: 1 };
    const sim = simOf(world);
    const text = saveWorld(sim);
    const loaded = loadWorld(text, flat);
    expect(loaded).not.toBeNull();
    const quantised = world.wetness.map((v) => Math.round(v * 20) / 20);
    expect({ ...loaded!, wetness: [] }).toEqual({ ...world, wetness: [] });
    expect(loaded!.wetness).toEqual(quantised);
    expect(loaded!.carrier.stamina).toBe(80);
    expect(loaded!.carrier.oilcloth).toBe(true);
    expect(loaded!.pieces).toEqual(world.pieces);
  });

  it('returns null for null, bad JSON or a wrong version', () => {
    expect(loadWorld(null, flat)).toBeNull();
    expect(loadWorld('{nope', flat)).toBeNull();
    expect(loadWorld(JSON.stringify({ v: 2, seed: 1 }), flat)).toBeNull();
  });

  it('fills missing fields and resets a bad wetness length', () => {
    const loaded = loadWorld(JSON.stringify({ v: 1, seed: 9, day: 3, wetness: [1, 2] }), flat);
    expect(loaded).not.toBeNull();
    expect(loaded!.day).toBe(3);
    expect(loaded!.wetness).toHaveLength(WET_W * WET_D);
    expect(loaded!.wetness.every((v) => v === 0)).toBe(true);
    expect(loaded!.trust.pothouse).toBe(1);
    expect(loaded!.carrier.pos).toHaveLength(3);
  });

  it('drops a piece that floats in the air on load', () => {
    const world = newWorld(1);
    const good = plank('good', 0, 0);
    const floating = { ...plank('air', 20, 0), a: [20, 6, 0], b: [22, 6, 0] } as Piece;
    world.pieces = [good, floating];
    const loaded = loadWorld(JSON.stringify(world), flat);
    expect(loaded!.pieces.map((p) => p.id)).toEqual(['good']);
  });

  it('a world with 40 pieces and 30 loose items saves under 64 KB', () => {
    const world = newWorld(2);
    world.pieces = Array.from({ length: 40 }, (_, i) => plank(`p${i}`, i * 3, 0, i % 4));
    world.loose = Array.from({ length: 30 }, (_, i) => ({
      id: `l${i}`, stack: { kind: 'letter' as const, count: 1, condition: 1, soak: 0.2, jobId: 'd1' as const },
      pos: [i, 0, i] as [number, number, number], vel: [0.1, 0] as [number, number], lost: false,
    }));
    const text = saveWorld(simOf(world));
    expect(text.length).toBeLessThan(64 * 1024);
  });
});

describe('merge', () => {
  it('keeps pieces from both sides with tips at the max', () => {
    const a = newWorld(1);
    const b = newWorld(1);
    a.pieces = [plank('shared', 0, 0, 1), plank('onlyA', 4, 0)];
    b.pieces = [plank('shared', 0, 0, 5), plank('onlyB', 8, 0)];
    const m = mergeWorlds(a, b);
    const ids = m.pieces.map((p) => p.id).sort();
    expect(ids).toEqual(['onlyA', 'onlyB', 'shared']);
    expect(m.pieces.find((p) => p.id === 'shared')!.tips).toBe(5);
  });

  it('is idempotent: merge(a, merge(a, b)) equals merge(a, b)', () => {
    const a = newWorld(1);
    const b = newWorld(1);
    a.day = 2;
    a.pieces = [plank('x', 0, 0, 2), plank('y', 4, 0)];
    b.day = 1;
    b.clock = 500;
    b.pieces = [plank('x', 0, 0, 1), plank('z', 8, 0, 3)];
    b.trust = { pothouse: 1, sodbrush: 2, spillford: 0, cobblestair: 0 };
    b.jobs.done = { d1: 'manyThanks' };
    a.jobs.done = { d1: 'thanks', d2: 'hatOff' };
    const once = mergeWorlds(a, b);
    expect(mergeWorlds(a, once)).toEqual(once);
    expect(once.trust.sodbrush).toBe(2);
    expect(once.jobs.done).toEqual({ d1: 'manyThanks', d2: 'hatOff' });
    expect(once.day * DAY_LEN + once.clock).toBe(2 * DAY_LEN);
  });

  it('takes the later world as base, local on a tie', () => {
    const a = newWorld(1);
    const b = newWorld(1);
    a.stats.built = 4;
    b.stats.built = 9;
    expect(mergeWorlds(a, b).stats.built).toBe(4);
    b.day = 2;
    expect(mergeWorlds(a, b).stats.built).toBe(9);
  });
});
