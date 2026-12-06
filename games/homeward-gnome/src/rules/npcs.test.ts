import { describe, expect, it, vi } from 'vitest';
import type { Piece, Sim, Terrain, WorldState } from '../types';
import { createBus } from '../events';
import { newSim, newWorld } from './save';
import { initNpcs, stepNpcs } from './npcs';
import { PLACES } from '../world/locations';

// Pieces are R12's job: use a small stand-in for the tip so this test only covers the NPC rules.
vi.mock('./pieces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./pieces')>()),
  tipPiece: (w: WorldState, id: string, by: 'me' | 'npc'): boolean => {
    const p = w.pieces.find((q) => q.id === id);
    if (!p || by !== 'npc' || p.npcTippedDay === w.day) return false;
    p.npcTippedDay = w.day;
    p.tips += 1;
    w.stats.tipsGot += 1;
    return true;
  },
  wearOnUse: (): void => {},
  pieceDeckAt: (): null => null,
  isBroken: (): boolean => false,
}));

const flat: Terrain = {
  bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
  heightAt: () => 0,
  normalAt: () => [0, 1, 0],
  slopeAt: () => [0, 0],
  slopeDeg: () => 0,
  groundAt: () => 0,
  coverAt: () => 0,
  pitAt: () => false,
  waterAt: () => ({ depth: 0, surfaceY: 0, current: [0, 0] }),
  zoneAt: () => 'spillford',
};

function setup(): { sim: Sim; bus: ReturnType<typeof createBus>; seen: { type: string; p: unknown }[] } {
  const world = newWorld(7);
  const sim = newSim(world, flat, { id: 'me', name: 'Me' });
  const bus = createBus();
  const seen: { type: string; p: unknown }[] = [];
  bus.on('tipped', (p) => seen.push({ type: 'tipped', p }));
  bus.on('pieceUsed', (p) => seen.push({ type: 'pieceUsed', p }));
  bus.on('say', (p) => seen.push({ type: 'say', p }));
  return { sim, bus, seen };
}

function run(sim: Sim, bus: ReturnType<typeof createBus>, seconds: number): void {
  const dt = 0.1;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    sim.t += dt;
    stepNpcs(sim, flat, dt, bus);
  }
}

describe('initNpcs', () => {
  it('has one gnome per id except Yarrow, at home', () => {
    const npcs = initNpcs(newWorld(1));
    const ids = npcs.map((n) => n.id);
    expect(ids).not.toContain('yarrow');
    expect(ids).toContain('burnet');
    const burnet = npcs.find((n) => n.id === 'burnet')!;
    expect(burnet.pos[0]).toBeCloseTo(PLACES.burnet[0]);
    expect(burnet.pos[2]).toBeCloseTo(PLACES.burnet[1]);
  });
});

describe('Nettle and Comfrey', () => {
  it('hides Nettle after clock 300', () => {
    const { sim, bus } = setup();
    sim.world.clock = 100;
    run(sim, bus, 0.1);
    expect(sim.npcs.find((n) => n.id === 'nettle')!.visible).toBe(true);
    sim.world.clock = 400;
    run(sim, bus, 0.1);
    expect(sim.npcs.find((n) => n.id === 'nettle')!.visible).toBe(false);
  });

  it('stands Comfrey at comfreyTop once d3 is done', () => {
    const { sim, bus } = setup();
    run(sim, bus, 0.1);
    const comfrey = sim.npcs.find((n) => n.id === 'comfrey')!;
    expect(comfrey.pos[0]).toBeCloseTo(PLACES.comfreyCamp[0]);
    sim.world.jobs.done.d3 = 'thanks';
    run(sim, bus, 0.1);
    expect(comfrey.pos[0]).toBeCloseTo(PLACES.comfreyTop[0]);
    expect(comfrey.pos[2]).toBeCloseTo(PLACES.comfreyTop[1]);
  });
});

describe('Pip crossing', () => {
  it('crosses a mine plank near Spillford once, within 90 s, and tips it', () => {
    const { sim, bus, seen } = setup();
    sim.world.clock = 600;
    const plank: Piece = {
      id: 'p1', kind: 'plank', loc: 'spillford', a: [30, 0, 15], b: [40, 0, 15], rot: 0, wear: 10, builtDay: 1,
      by: { id: 'me', name: 'Me' }, origin: 'mine', tips: 0,
    };
    sim.world.pieces.push(plank);
    let tipsBefore = 0;
    let t = 0;
    while (t < 90) { run(sim, bus, 0.5); t += 0.5; }
    tipsBefore = seen.filter((s) => s.type === 'tipped').length;
    expect(tipsBefore).toBe(1);
    expect(seen.find((s) => s.type === 'tipped')!.p).toEqual({ pieceId: 'p1', by: 'npc' });
    expect(sim.world.stats.tipsGot).toBe(1);
    // Not again that day.
    run(sim, bus, 120);
    expect(seen.filter((s) => s.type === 'tipped').length).toBe(1);
  });
});

describe('Yarrow over the fence', () => {
  it('says the fence line once on day 1 when the carrier is near', () => {
    const { sim, bus, seen } = setup();
    sim.carrier.pos = [-120, 0, 60];
    run(sim, bus, 0.1);
    run(sim, bus, 0.1);
    const says = seen.filter((s) => s.type === 'say');
    expect(says).toEqual([{ type: 'say', p: { who: 'yarrow', key: 'yarrow.fence' } }]);
    expect(sim.world.story.yarrowHeard).toBe(1);
  });
});
