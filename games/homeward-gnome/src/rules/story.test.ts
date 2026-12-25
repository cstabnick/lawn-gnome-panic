import { describe, expect, it } from 'vitest';
import { DAY_LEN } from '../config';
import { createBus, type DeliveryReport, type GameEvents } from '../events';
import { GROUND, type Piece, type Sim, type Terrain } from '../types';
import { restAndNewDay, onDelivered, onJobTaken, slicePieces } from './story';
import { newSim, newWorld } from './save';

const terrain: Terrain = {
  bounds: { minX: -150, maxX: 150, minZ: -110, maxZ: 110 },
  heightAt: () => 2,
  normalAt: () => [0, 1, 0],
  slopeAt: () => [0, 0],
  slopeDeg: () => 0,
  groundAt: () => GROUND.grass,
  coverAt: () => 0,
  pitAt: () => false,
  waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
  zoneAt: () => 'spillford',
};

function makeSim(day = 1): Sim {
  const w = newWorld(7);
  w.day = day;
  return newSim(w, terrain, { id: 'me', name: 'Me' });
}

function report(over: Partial<DeliveryReport>): DeliveryReport {
  return {
    jobId: 'd2', grade: 'thanks', condition: 1, soakMax: 0, ms: 1000, acorns: 10, trust: 1,
    delivered: 4, expected: 4, late: false, lostReturn: false, ...over,
  };
}

function captureSays(bus: ReturnType<typeof createBus>): { who: string; key: string }[] {
  const out: { who: string; key: string }[] = [];
  bus.on('say', (p: GameEvents['say']) => out.push(p));
  return out;
}

describe('story beats', () => {
  it('taking d2 on day 1 scripts rain for 240 s from that clock', () => {
    const sim = makeSim(1);
    sim.world.clock = 600;
    onJobTaken(sim, 'd2', createBus());
    const rain = sim.world.weather.spells.find((s) => s.kind === 'rain');
    expect(rain).toBeDefined();
    expect(rain!.start).toBeLessThanOrEqual(600);
    expect(rain!.end).toBeGreaterThanOrEqual(840);
    expect(sim.world.story.d2Rain).toBe(1);
  });

  it('taking d5 on day 1 keeps the rest of the day clear with the crosswind', () => {
    const sim = makeSim(1);
    sim.world.clock = 700;
    const bus = createBus();
    const says = captureSays(bus);
    onJobTaken(sim, 'd5', bus);
    const later = sim.world.weather.spells.filter((s) => s.end > 700);
    expect(later.length).toBeGreaterThan(0);
    for (const s of later) expect(s.kind).toBe('clear');
    expect(sim.world.weather.wind).toEqual([Math.PI / 2, 0.55]);
    expect(says).toEqual([{ who: 'comfrey', key: 'comfrey.wind' }]);
    expect(DAY_LEN).toBeGreaterThan(700);
  });

  it('a full d2 schedules Spillford bridge for the next day; a short one does not', () => {
    const sim = makeSim(1);
    onDelivered(sim, report({ delivered: 2, expected: 4 }), createBus());
    expect(sim.world.story.spillfordBridge).toBeUndefined();
    onDelivered(sim, report({ delivered: 4, expected: 4 }), createBus());
    expect(sim.world.story.spillfordBridge).toBe(2);
  });

  it('the bridge piece appears after a full d2 and a rest, not after a short d2', () => {
    const full = makeSim(1);
    onDelivered(full, report({ delivered: 4, expected: 4 }), createBus());
    restAndNewDay(full, terrain, createBus());
    const piece = full.world.pieces.find((p) => p.id === 'spillford-bridge');
    expect(piece).toBeDefined();
    expect(piece!.kind).toBe('plankBridge');
    expect(piece!.builtDay).toBe(2);
    expect(piece!.a[1]).toBe(2);

    const short = makeSim(1);
    onDelivered(short, report({ delivered: 2, expected: 4 }), createBus());
    restAndNewDay(short, terrain, createBus());
    expect(short.world.pieces.some((p) => p.id === 'spillford-bridge')).toBe(false);
  });

  it('slicePieces adds the bridge once', () => {
    const w = newWorld(3);
    w.story.spillfordBridge = 2;
    w.day = 2;
    expect(slicePieces(w)).toHaveLength(1);
    w.pieces.push({ id: 'spillford-bridge' } as Piece);
    expect(slicePieces(w)).toHaveLength(0);
  });

  it('resting advances the day, clears weariness, resets the clock and weathers pieces', () => {
    const sim = makeSim(1);
    sim.world.clock = 1200;
    sim.carrier.weariness = 50;
    const plank: Piece = {
      id: 'p1', kind: 'plank', loc: 'soaks', a: [-100, 2, 60], b: [-96, 2, 60], rot: 0, wear: 40, builtDay: 1,
      by: { id: 'me', name: 'Me' }, origin: 'mine', tips: 0,
    };
    sim.world.pieces.push(plank);
    const bus = createBus();
    const rested: number[] = [];
    bus.on('rested', (p) => rested.push(p.day));
    restAndNewDay(sim, terrain, bus);
    expect(sim.world.day).toBe(2);
    expect(sim.world.clock).toBe(0);
    expect(sim.carrier.weariness).toBe(0);
    expect(sim.carrier.mode).toBe('walk');
    expect(rested).toEqual([2]);
    expect(plank.wear).toBeLessThan(40);
  });
});
