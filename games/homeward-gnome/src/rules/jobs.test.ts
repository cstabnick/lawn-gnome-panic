import { describe, expect, it, vi } from 'vitest';
import type { HodSlotId, HodSlots, ItemStack, JobId, LooseItem, Sim, Terrain, WorldState } from '../types';
import { JOBS } from '../config';

// The hod packer (R1) and the drop (R7) are other workers' modules; these minimal versions keep the test independent.
vi.mock('./load', () => ({
  allStacks: (h: HodSlots): ItemStack[] => Object.values(h).filter((s): s is ItemStack => s !== null),
  takeItem: (h: HodSlots, slot: HodSlotId): ItemStack | null => {
    const s = h[slot];
    if (!s) return null;
    h[slot] = null;
    return { ...s };
  },
  autoPack: (items: ItemStack[]) => {
    const hod = { low: null, mid: null, high: null, hookL: null, hookR: null, hands: null } as HodSlots;
    const order: HodSlotId[] = ['low', 'mid', 'high', 'hookL', 'hookR', 'hands'];
    const left: ItemStack[] = [];
    for (const s of items) {
      const free = order.find((k) => hod[k] === null);
      if (free) hod[free] = { ...s };
      else left.push(s);
    }
    return { hod, left, reason: left.length ? 'Too heavy' : null };
  },
}));
vi.mock('./fall', () => ({
  dropLoose: (sim: Sim, s: ItemStack, x: number, z: number, y: number): void => {
    const item: LooseItem = { id: 'l' + sim.world.loose.length, stack: s, pos: [x, y, z], vel: [0, 0], lost: false };
    sim.world.loose.push(item);
  },
}));

import { availableJobs, canDeliverHere, deliver, gradeFor, jobAtGiver, takeJob, trustAfter } from './jobs';

const emptyHod = (): HodSlots => ({ low: null, mid: null, high: null, hookL: null, hookR: null, hands: null });
const terrain = {} as Terrain;

function world(over: Partial<WorldState> = {}): WorldState {
  return {
    v: 1, seed: 1, day: 1, clock: 0, weather: { spells: [], wind: [0, 0] }, wetness: [], pieces: [], loose: [],
    jobs: { active: null, takenAt: 0, takenDay: 0, done: {} }, trust: { pothouse: 0, sodbrush: 0, spillford: 0, cobblestair: 0 },
    carrier: {} as WorldState['carrier'], pathRepair: { bank1: 0, bank2: 0, bank3: 0 }, rationDay: 0, story: {},
    stats: { built: 0, tipsGot: 0, falls: 0, acorns: 0, delivered: 0 }, ...over,
  } as unknown as WorldState;
}

function sim(w: WorldState, hod: HodSlots = emptyHod()): Sim {
  return { world: w, carrier: { hod, pos: [0, 0, 0] }, rng: 7, t: 0 } as unknown as Sim;
}

describe('availableJobs', () => {
  it('offers d1 first and unlocks each job only after its requirement is done', () => {
    const w = world();
    expect(availableJobs(w)).toEqual(['d1']);
    w.jobs.done.d1 = 'hatOff';
    expect(availableJobs(w)).toEqual(['d2']);
  });

  it('hides an active job', () => {
    const w = world({ jobs: { active: 'd1', takenAt: 0, takenDay: 1, done: {} } as WorldState['jobs'] });
    expect(availableJobs(w)).toEqual([]);
  });
});

describe('jobAtGiver', () => {
  it('finds the job whose giver is within 3 m, and nothing while a job is active', () => {
    const w = world();
    expect(jobAtGiver(w, -104, 66)).toBe('d1'); // burnet stands at (-104, 66), the giver of d1
    expect(jobAtGiver(w, -104, 68)).toBe('d1');
    expect(jobAtGiver(w, -104, 70)).toBe(null); // 4 m away
    expect(jobAtGiver(w, -104, 80)).toBe(null);
    w.jobs.active = 'd1';
    expect(jobAtGiver(w, -104, 66)).toBe(null);
  });
});

describe('takeJob', () => {
  it('packs the cargo as condition 1 job stacks and marks the job active', () => {
    const s = sim(world({ clock: 100, day: 2 }));
    expect(takeJob(s, terrain, 'd1')).toBe(null);
    expect(s.world.jobs).toMatchObject({ active: 'd1', takenAt: 100, takenDay: 2 });
    const held = Object.values(s.carrier.hod).filter((x): x is ItemStack => x !== null);
    expect(held).toEqual([{ kind: 'seedSack', count: 3, condition: 1, soak: 0, jobId: 'd1' }]);
  });

  it('refuses a second job while one is active, and an unavailable one', () => {
    const s = sim(world());
    takeJob(s, terrain, 'd1');
    expect(takeJob(s, terrain, 'd2')).toBe('Finish your delivery first');
    s.world.jobs.active = null;
    expect(takeJob(s, terrain, 'd3')).toBe('Not available');
  });

  it('drops what does not fit at the feet', () => {
    const s = sim(world());
    s.carrier.hod = { low: { kind: 'plank', count: 4, condition: 1, soak: 0 }, mid: null, high: null, hookL: null,
      hookR: null, hands: null };
    s.carrier.hod.mid = { kind: 'rope', count: 1, condition: 1, soak: 0 };
    s.carrier.hod.high = { kind: 'peg', count: 1, condition: 1, soak: 0 };
    s.carrier.hod.hookL = { kind: 'twig', count: 1, condition: 1, soak: 0 };
    s.carrier.hod.hookR = { kind: 'stone', count: 1, condition: 1, soak: 0 };
    s.carrier.hod.hands = { kind: 'seedCake', count: 1, condition: 1, soak: 0 };
    expect(takeJob(s, terrain, 'd1')).toBe(null);
    expect(s.world.loose.length).toBeGreaterThan(0);
    expect(s.world.loose[0].stack).toMatchObject({ kind: 'seedSack', jobId: 'd1' });
  });
});

describe('canDeliverHere', () => {
  it('returns the active job within DELIVER_R of its receiver', () => {
    const s = sim(world());
    takeJob(s, terrain, 'd1'); // receiver plantain at (-71, -65)
    expect(canDeliverHere(s, -71, -65)).toBe('d1');
    expect(canDeliverHere(s, -71, -50)).toBe(null);
  });

  it('returns a done job whose cargo is still in the hod (lost-parcel return)', () => {
    const s = sim(world({ jobs: { active: null, takenAt: 0, takenDay: 1, done: { d1: 'thanks' } } as WorldState['jobs'] }));
    s.carrier.hod.low = { kind: 'seedSack', count: 1, condition: 1, soak: 0, jobId: 'd1' };
    expect(canDeliverHere(s, -71, -65)).toBe('d1');
    s.carrier.hod.low = null;
    expect(canDeliverHere(s, -71, -65)).toBe(null);
  });
});

describe('gradeFor', () => {
  it('follows the grade table of mechanics §7', () => {
    expect(gradeFor(1, true, false, false)).toBe('hatOff');
    expect(gradeFor(0.95, false, false, false)).toBe('manyThanks');
    expect(gradeFor(0.75, true, false, false)).toBe('manyThanks');
    expect(gradeFor(0.5, true, false, false)).toBe('thanks');
    expect(gradeFor(1, true, true, false)).toBe('manyThanks'); // short caps at many thanks
    expect(gradeFor(1, true, false, true)).toBe('thanks'); // ruined
  });
});

describe('deliver', () => {
  it('delivering 2 of 4 planks on time in perfect condition is many thanks with half pay', () => {
    const w = world({ clock: 100, jobs: { active: 'd2', takenAt: 0, takenDay: 1, done: {} } as WorldState['jobs'] });
    w.trust.sodbrush = 0;
    const s = sim(w);
    s.carrier.hod.low = { kind: 'plank', count: 2, condition: 1, soak: 0, jobId: 'd2' };
    const r = deliver(s, 'd2');
    expect(r).not.toBe(null);
    expect(r!.grade).toBe('manyThanks');
    expect(r!.acorns).toBe(Math.round(15 * 0.7 * 2 / 5));
    expect(r!.delivered).toBe(2);
    expect(r!.expected).toBe(5);
    expect(r!.late).toBe(false);
    expect(w.jobs.done.d2).toBe('manyThanks');
    expect(w.jobs.active).toBe(null);
  });

  it('a soaked letter makes the delivery thanks', () => {
    const w = world({ jobs: { active: 'd2', takenAt: 0, takenDay: 1, done: {} } as WorldState['jobs'] });
    const s = sim(w);
    s.carrier.hod.low = { kind: 'plank', count: 4, condition: 1, soak: 0, jobId: 'd2' };
    s.carrier.hod.mid = { kind: 'letter', count: 1, condition: 1, soak: 2, jobId: 'd2' };
    const r = deliver(s, 'd2');
    expect(r!.grade).toBe('thanks');
    expect(r!.soakMax).toBe(2);
  });

  it('trust 0 plus thanks gives 1 (joined the Post)', () => {
    expect(trustAfter(0, 'thanks')).toBe(1);
    expect(trustAfter(5, 'hatOff')).toBe(5);
    expect(trustAfter(1, 'manyThanks')).toBe(2);
  });

  it('D5 delivered after DUSK_START is late', () => {
    const w = world({ day: 1, clock: 1200, jobs: { active: 'd5', takenAt: 900, takenDay: 1, done: {} } as WorldState['jobs'] });
    const s = sim(w);
    s.carrier.hod.low = { kind: 'weatherNotes', count: 1, condition: 1, soak: 0, jobId: 'd5' };
    s.carrier.hod.mid = { kind: 'letter', count: 1, condition: 1, soak: 0, jobId: 'd5' };
    const r = deliver(s, 'd5');
    expect(r!.late).toBe(true);
    expect(r!.grade).toBe('manyThanks');
  });

  it('a lost-parcel return pays LOST_MUL and leaves trust alone', () => {
    const w = world({ jobs: { active: null, takenAt: 0, takenDay: 1, done: { d1: 'hatOff' } } as WorldState['jobs'], trust: { pothouse: 0, sodbrush: 3, spillford: 0, cobblestair: 0 } });
    const s = sim(w);
    s.carrier.hod.low = { kind: 'seedSack', count: 3, condition: 1, soak: 0, jobId: 'd1' };
    const r = deliver(s, 'd1');
    expect(r!.lostReturn).toBe(true);
    expect(r!.grade).toBe('manyThanks');
    expect(r!.acorns).toBe(Math.round(JOBS.d1.base * 0.7));
    expect(w.trust.sodbrush).toBe(3);
  });

  it('returns null when nothing with that job is held', () => {
    expect(deliver(sim(world()), 'd1')).toBe(null);
  });
});
