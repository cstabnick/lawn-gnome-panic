// The D1-D5 delivery chain through the rules: take, teleport, deliver, with each story effect checked.
import { describe, expect, it } from 'vitest';
import levelJson from './data/far-beds-1.level.json';
import paintJson from './data/far-beds-1.paint.json';
import { createBus, type DeliveryReport } from './events';
import { JOBS, DUSK_START, TRUST } from './config';
import { createTerrain, type FarBedsLevel, type PaintDoc } from './world';
import { PLACES } from './world/locations';
import { newSim, newWorld } from './rules/save';
import { doInteract } from './rules/interact';
import { takeJob } from './rules/jobs';
import { onDelivered, restAndNewDay } from './rules/story';
import { stepWorld } from './rules/world';
import type { InputState, JobId, Sim, Terrain, Vec2 } from './types';

const terrain: Terrain = createTerrain(levelJson as unknown as FarBedsLevel, paintJson as unknown as PaintDoc);
const IDLE: InputState = {
  move: [0, 0], lean: 0, brace: false, hurry: false, interact: 0, setDown: 0, eat: 0,
  build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
};

interface Chain { sim: Sim; got: DeliveryReport[]; bus: ReturnType<typeof createBus> }

function setup(): Chain {
  const sim = newSim(newWorld(1), terrain, { id: 'carrier', name: 'Carrier' });
  const bus = createBus();
  const got: DeliveryReport[] = [];
  bus.on('delivered', (r) => { got.push(r); onDelivered(sim, r, bus); });
  return { sim, got, bus };
}

function teleport(sim: Sim, p: Vec2): void {
  sim.carrier.pos = [p[0], terrain.heightAt(p[0], p[1]), p[1]];
}

/** Take the job at its giver, teleport to its receiver, deliver. Returns the delivery report. */
function runJob(c: Chain, id: JobId): DeliveryReport {
  const job = JOBS[id];
  teleport(c.sim, PLACES[job.giverAt]);
  expect(takeJob(c.sim, terrain, id), `takeJob ${id}`).toBeNull();
  teleport(c.sim, PLACES[job.receiverAt]);
  const before = c.got.length;
  doInteract(c.sim, terrain, c.bus);
  expect(c.got.length, `${id} delivered`).toBe(before + 1);
  return c.got[before];
}

describe('D1-D5 delivery chain', () => {
  it('delivers every job Hat off at zero elapsed, with trust, Comfrey and the bridge', () => {
    const c = setup();
    const { sim, bus } = c;

    const d1 = runJob(c, 'd1');
    expect(d1.grade).toBe('hatOff');
    expect(d1.ms).toBe(0);
    expect(sim.world.trust.sodbrush).toBeGreaterThanOrEqual(TRUST.lit);

    const d2 = runJob(c, 'd2');
    expect(d2.grade).toBe('hatOff');
    expect(d2.ms).toBe(0);
    expect(d2.delivered).toBe(d2.expected);
    expect(sim.world.trust.spillford).toBeGreaterThanOrEqual(TRUST.lit);
    // The morning after a full d2, Spillford's bridge is built.
    restAndNewDay(sim, terrain, bus);
    expect(sim.world.pieces.some((p) => p.id === 'spillford-bridge')).toBe(true);

    const d3 = runJob(c, 'd3');
    expect(d3.grade).toBe('hatOff');
    expect(d3.ms).toBe(0);
    expect(sim.world.trust.cobblestair).toBeGreaterThanOrEqual(TRUST.lit);
    // Comfrey has moved up to the top after d3.
    stepWorld(sim, terrain, IDLE, 1 / 60, bus);
    const comfrey = sim.npcs.find((n) => n.id === 'comfrey');
    expect(comfrey).toBeDefined();
    expect(comfrey!.pos[0]).toBeCloseTo(PLACES.comfreyTop[0], 1);
    expect(comfrey!.pos[2]).toBeCloseTo(PLACES.comfreyTop[1], 1);

    const d4 = runJob(c, 'd4');
    expect(d4.grade).toBe('hatOff');
    expect(d4.ms).toBe(0);

    const d5 = runJob(c, 'd5');
    expect(d5.grade).toBe('hatOff');
    expect(d5.late).toBe(false);
    expect(sim.world.jobs.done).toEqual({ d1: 'hatOff', d2: 'hatOff', d3: 'hatOff', d4: 'hatOff', d5: 'hatOff' });
  });

  it('a d5 delivered after DUSK_START is late', () => {
    const c = setup();
    for (const id of ['d1', 'd2', 'd3', 'd4'] as const) {
      runJob(c, id);
      if (id === 'd2') restAndNewDay(c.sim, terrain, c.bus);
    }
    const job = JOBS.d5;
    teleport(c.sim, PLACES[job.giverAt]);
    expect(takeJob(c.sim, terrain, 'd5')).toBeNull();
    c.sim.world.clock = DUSK_START + 1;
    teleport(c.sim, PLACES[job.receiverAt]);
    doInteract(c.sim, terrain, c.bus);
    const r = c.got.at(-1);
    expect(r?.jobId).toBe('d5');
    expect(r?.late).toBe(true);
    expect(r?.grade).not.toBe('hatOff');
  });
});
