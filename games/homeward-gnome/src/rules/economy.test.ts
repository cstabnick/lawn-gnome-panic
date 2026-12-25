import { describe, expect, it } from 'vitest';
import type { Sim, Terrain } from '../types';
import { buy, canBuy, claimRation, priceOf, stallKinds } from './economy';
import { newSim, newWorld } from './save';
import { PLACES } from '../world/locations';
import { emptyHod, hodMass } from './load';

const flat: Terrain = {
  bounds: { minX: -150, maxX: 150, minZ: -110, maxZ: 110 },
  heightAt: () => 0, normalAt: () => [0, 1, 0], slopeAt: () => [0, 0], slopeDeg: () => 0,
  groundAt: () => 'grass', coverAt: () => 0, pitAt: () => false, waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
  zoneAt: () => 'soaks',
} as unknown as Terrain;

const ME = { id: 't', name: 'T' };

function makeSim(): Sim {
  return newSim(newWorld(1), flat, ME);
}

function standAt(sim: Sim, x: number, z: number): void {
  sim.carrier.pos = [x, 0, z];
}

describe('economy', () => {
  it('prices follow mechanics §8', () => {
    expect(priceOf('plank')).toBe(3);
    expect(priceOf('rope')).toBe(4);
    expect(priceOf('peg')).toBe(2);
    expect(priceOf('stone')).toBe(2);
    expect(priceOf('twig')).toBe(1);
    expect(priceOf('seedCake')).toBe(2);
    expect(priceOf('oilcloth')).toBe(10);
    expect(priceOf('letter')).toBe(0);
  });

  it('the Pothouse depot is always open', () => {
    const sim = makeSim();
    expect(stallKinds(sim.world, 'pothouse')).toContain('oilcloth');
    expect(canBuy(sim, 'pothouse', 'plank', 3)).toBeNull();
  });

  it('the Spillford stall is closed at Trust 1 and open at Trust 2', () => {
    const sim = makeSim();
    sim.world.trust.spillford = 1;
    expect(stallKinds(sim.world, 'spillford')).toEqual([]);
    expect(canBuy(sim, 'spillford', 'plank', 99)).toBe('Opens at Trust 2');
    sim.world.trust.spillford = 2;
    expect(stallKinds(sim.world, 'spillford')).toEqual(['plank', 'stone', 'seedCake']);
    expect(canBuy(sim, 'spillford', 'plank', 3)).toBeNull();
  });

  it('refuses goods a stall does not sell and money it cannot cover', () => {
    const sim = makeSim();
    expect(canBuy(sim, 'pothouse', 'stone', 99)).toBe('Not sold here');
    expect(canBuy(sim, 'pothouse', 'plank', 2)).toBe('Not enough acorns');
  });

  it('refuses when the goods do not fit the hod', () => {
    const sim = makeSim();
    // 30 kg on the hod (the standing limit at r 2): 4 seed sacks low, 4 planks mid, 3 high, 2 on the left hook.
    const s = (kind: 'seedSack' | 'plank', count: number) => ({ kind, count, condition: 1, soak: 0 });
    const hod = emptyHod();
    hod.low = s('seedSack', 4);
    hod.mid = s('plank', 4);
    hod.high = s('plank', 3);
    hod.hookL = s('plank', 2);
    sim.carrier.hod = hod;
    sim.world.carrier.hod = hod;
    expect(hodMass(hod)).toBe(30);
    expect(canBuy(sim, 'pothouse', 'rope', 99)).toBe('No room in the hod');
  });

  it('oilcloth is bought once', () => {
    const sim = makeSim();
    expect(canBuy(sim, 'pothouse', 'oilcloth', 10)).toBeNull();
    expect(buy(sim, 'oilcloth')).toBe(true);
    expect(sim.carrier.oilcloth).toBe(true);
    expect(sim.world.story.oilclothOwned).toBe(1);
    expect(canBuy(sim, 'pothouse', 'oilcloth', 10)).toBe('You have one');
    expect(buy(sim, 'oilcloth')).toBe(false);
  });

  it('buying puts the stall count into the hod', () => {
    const sim = makeSim();
    expect(buy(sim, 'peg')).toBe(true);
    expect(sim.carrier.hod.mid?.kind ?? sim.carrier.hod.low?.kind ?? sim.carrier.hod.high?.kind).toBe('peg');
    expect(hodMass(sim.carrier.hod)).toBeCloseTo(0.3 * 4, 9);
  });

  it('the Pothouse ration is claimed once per day, near the stand', () => {
    const sim = makeSim();
    sim.world.day = 2;
    standAt(sim, 0, 0);
    expect(claimRation(sim, flat)).toBeNull();

    standAt(sim, PLACES.ration[0], PLACES.ration[1]);
    const got = claimRation(sim, flat);
    expect(got).not.toBeNull();
    expect(got!.map((s) => [s.kind, s.count])).toEqual([['plank', 2], ['rope', 1], ['peg', 4], ['twig', 2]]);
    expect(sim.world.rationDay).toBe(2);

    expect(claimRation(sim, flat)).toBeNull();
    sim.world.day = 3;
    expect(claimRation(sim, flat)).not.toBeNull();
  });
});
