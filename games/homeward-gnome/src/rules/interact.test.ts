import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sim, Terrain } from '../types';
import { createBus, type DeliveryReport } from '../events';
import { newSim, newWorld } from './save';
import { doInteract, doSetDown, promptFor } from './interact';
import { dropLoose } from './fall';

// The other rule modules are owned by other issues; these mocks keep the interaction logic under test alone.
const near = (x: number, z: number, px: number, pz: number, r = 2) => Math.hypot(x - px, z - pz) <= r;

vi.mock('./jobs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./jobs')>()),
  jobAtGiver: (w: { jobs: { active: string | null } }, x: number, z: number) =>
    w.jobs.active === null && near(x, z, -104, 66) ? 'd1' : null,
  canDeliverHere: (sim: Sim, x: number, z: number) =>
    sim.world.jobs.active === 'd1' && near(x, z, -71, -65) ? 'd1' : null,
  takeJob: () => null,
  deliver: (): DeliveryReport => ({
    jobId: 'd1', grade: 'hatOff', condition: 1, soakMax: 0, ms: 100, acorns: 10, trust: 2,
    delivered: 3, expected: 3, late: false, lostReturn: false,
  }),
}));

vi.mock('./fall', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./fall')>()),
  looseNear: (sim: Sim, x: number, z: number, r: number) =>
    sim.world.loose.find((l) => Math.hypot(l.pos[0] - x, l.pos[2] - z) <= r) ?? null,
  pickUpLoose: (sim: Sim, id: string) => {
    sim.world.loose = sim.world.loose.filter((l) => l.id !== id);
    return true;
  },
  dropLoose: vi.fn(),
}));

vi.mock('./economy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./economy')>()),
  stallKinds: (w: { trust: Record<string, number> }, at: string) =>
    at === 'pothouse' ? ['plank'] : at === 'spillford' && w.trust.spillford >= 2 ? ['plank'] : [],
}));

vi.mock('./story', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./story')>()),
  restAndNewDay: vi.fn(),
}));

const flat = { heightAt: () => 0 } as unknown as Terrain;
const me = { id: 'me', name: 'Gnome' };

function freshSim(): Sim {
  return newSim(newWorld(1), flat, me);
}

function listen() {
  const bus = createBus();
  const events: { name: string; payload: unknown }[] = [];
  for (const name of ['delivered', 'say', 'pickedUp', 'openPanel', 'tipped'] as const) {
    bus.on(name, (p) => events.push({ name, payload: p }));
  }
  return { bus, events };
}

describe('promptFor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('at Burnet at the start the prompt is take job d1', () => {
    const sim = freshSim();
    sim.carrier.pos = [-104, 0, 66];
    expect(promptFor(sim, flat)).toEqual({ action: 'takeJob', label: 'Take job', target: 'd1' });
  });

  it('with d1 active at Plantain the prompt is deliver, and doInteract emits delivered and d1.hatOff', () => {
    const sim = freshSim();
    sim.world.jobs.active = 'd1';
    sim.carrier.pos = [-71, 0, -65];
    expect(promptFor(sim, flat)?.action).toBe('deliver');
    const { bus, events } = listen();
    doInteract(sim, flat, bus);
    expect(events.map((e) => e.name)).toContain('delivered');
    expect(events).toContainEqual({ name: 'say', payload: { who: 'plantain', key: 'd1.hatOff' } });
  });

  it('a loose item beside the gnome gives pick up, and doInteract emits pickedUp', () => {
    const sim = freshSim();
    sim.carrier.pos = [-100, 0, 66];
    sim.world.loose.push({
      id: 'l1', stack: { kind: 'seedSack', count: 2, condition: 1, soak: 0 }, pos: [-100, 0, 66.5], vel: [0, 0], lost: false,
    });
    expect(promptFor(sim, flat)).toEqual({ action: 'pickUp', label: 'Pick up', target: 'l1' });
    const { bus, events } = listen();
    doInteract(sim, flat, bus);
    expect(events).toContainEqual({ name: 'pickedUp', payload: { stack: 2 } });
  });

  it('the Spillford stall is offered only once its settlement sells something', () => {
    const sim = freshSim();
    sim.carrier.pos = [29, 0, 8];
    expect(promptFor(sim, flat)).toBeNull();
    sim.world.trust.spillford = 2;
    expect(promptFor(sim, flat)).toEqual({ action: 'stall', label: 'Buy', target: 'spillford' });
  });
});

describe('doSetDown', () => {
  it('sets the hands item down, then toggles the hod off and back on', () => {
    const sim = freshSim();
    sim.carrier.hod.hands = { kind: 'rope', count: 1, condition: 1, soak: 0 };
    doSetDown(sim, flat, createBus());
    expect(sim.carrier.hod.hands).toBeNull();
    expect(dropLoose).toHaveBeenCalledTimes(1);

    doSetDown(sim, flat, createBus());
    expect(sim.carrier.hodOn).toBe(false);
    expect(sim.carrier.mode).toBe('sit');

    doSetDown(sim, flat, createBus());
    expect(sim.carrier.hodOn).toBe(true);
    expect(sim.carrier.mode).toBe('walk');
  });
});
