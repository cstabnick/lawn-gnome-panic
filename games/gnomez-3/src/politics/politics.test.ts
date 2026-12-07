import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { POLITICS, CLOCK } from '../config';
import {
  attemptCoup, breakaway, callReckoning, computeApproval, createPoliticsState, scanRoster, stepPolitics,
  type PoliticsState,
} from './politics';

const N = 32;
const FACTIONS = 32;
const BASES = 16;
const DAY = CLOCK.dayTicks;
const TICK = POLITICS.approvalEveryTicks * 100; // a cadence tick

interface Agent { uid: number; slot: number; standing?: number; age?: number; personality?: number; loyal?: number; ctrl?: number; hp?: number; kind?: number; social?: number }

/** Typed-array views over a small world. Only the planes politics reads are filled. */
function makeViews(agents: Agent[]): KernelViews {
  const v = {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agHp: new Uint8Array(N), agSocial: new Uint8Array(N),
    agGroup: new Uint16Array(N), agAge: new Uint16Array(N), agPersonality: new Uint16Array(N), agPdMem: new Uint8Array(N),
    standing: new Uint8Array(N), rank: new Uint8Array(N), loyal: new Uint32Array(N), ctrl: new Uint8Array(N),
    facActive: new Uint8Array(FACTIONS), facLeader: new Uint32Array(FACTIONS), facApproval: new Uint8Array(FACTIONS),
    facFood: new Float32Array(FACTIONS), facWater: new Float32Array(FACTIONS),
    baseKind: new Uint8Array(BASES), baseOwner: new Int32Array(BASES),
  };
  agents.forEach((a, i) => {
    v.agUid[i] = a.uid;
    v.agKind[i] = a.kind ?? 1;
    v.agHp[i] = a.hp ?? 100;
    v.agSocial[i] = a.social ?? 2;
    v.agGroup[i] = a.slot;
    v.agAge[i] = a.age ?? 30;
    v.agPersonality[i] = a.personality ?? 0;
    v.standing[i] = a.standing ?? 0;
    v.loyal[i] = a.loyal ?? 0;
    v.ctrl[i] = a.ctrl ?? 0;
  });
  v.facActive[0] = 1;
  v.facFood[0] = 100;
  v.facWater[0] = 100;
  return v as unknown as KernelViews;
}

function idxOf(views: KernelViews, uid: number): number {
  return Array.from(views.agUid).indexOf(uid);
}

/** A quiet NPC faction: enough food so approval is neutral, no leader change. */
function npcFaction(extra: Agent[] = []): Agent[] {
  return [
    { uid: 1, slot: 0, standing: 200, age: 40 },
    { uid: 2, slot: 0, standing: 70, age: 30 },
    { uid: 3, slot: 0, standing: 10, age: 25 },
    ...extra,
  ];
}

describe('rank thresholds', () => {
  it('standing 60 is Trusted, 150 with a day as officer is Council, leader is 4', () => {
    const state = createPoliticsState();
    const views = makeViews([
      { uid: 1, slot: 0, standing: 255 },
      { uid: 2, slot: 0, standing: 150 },
      { uid: 3, slot: 0, standing: 60 },
      { uid: 4, slot: 0, standing: 59 },
    ]);
    views.facLeader[0] = 1;
    // Officer appointments are made by the NPC leader on the first step. Give uid 2 a pre-existing role.
    state.officers[0] = { trade: 2 };
    state.officerSince[2] = 0;
    stepPolitics(views, TICK, state);
    expect(views.rank[idxOf(views, 1)]).toBe(4);
    // uid 2 has been an officer for more than a day and has 150+ standing: Council.
    expect(views.rank[idxOf(views, 2)]).toBe(3);
    // uid 3 (standing 60) is the NPC leader's first appointee (recruit): an officer, not just Trusted.
    expect(views.rank[idxOf(views, 3)]).toBe(2);
    expect(views.rank[idxOf(views, 4)]).toBe(0);
  });

  it('a 150-standing officer is not Council until a full day has passed', () => {
    const state = createPoliticsState();
    const views = makeViews([{ uid: 1, slot: 0, standing: 200 }, { uid: 2, slot: 0, standing: 150 }]);
    views.facLeader[0] = 1;
    state.officers[0] = { base: 2 };
    stepPolitics(views, TICK, state); // officerSince set to TICK now
    expect(views.rank[idxOf(views, 2)]).toBe(2);
    stepPolitics(views, TICK + DAY, state);
    expect(views.rank[idxOf(views, 2)]).toBe(3);
  });

  it('NPC leaders appoint the highest-standing Trusted to empty roles', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    const events = stepPolitics(views, TICK, state);
    const appointed = events.find((e) => e.kind === 'appointed' && e.other === 0);
    expect(appointed?.uid).toBe(2);
    expect(state.officers[0].recruit).toBe(2);
  });
});

describe('approval', () => {
  it('a neutral faction sits at 50 and food and water per head move it', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    views.facFood[0] = 3; // 1 per head with 3 members: neutral
    views.facWater[0] = 3;
    stepPolitics(views, TICK, state);
    expect(views.facApproval[0]).toBe(50);

    views.facFood[0] = 30; // 10 per head: full +10 for food
    views.facWater[0] = 30;
    stepPolitics(views, TICK + POLITICS.approvalEveryTicks, state);
    expect(views.facApproval[0]).toBe(70); // +10 food +10 water, clamped to +20 total
  });

  it('starving stores pull approval down, clamped to 0..100', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    views.facFood[0] = 0;
    views.facWater[0] = 0;
    const members = scanRoster(views).get(0)!;
    expect(computeApproval(views, state, 0, members, 0)).toBe(30);
  });

  it('sites held add up to +10 and a matching pledge adds up to +10', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    const members = scanRoster(views).get(0)!;
    views.facFood[0] = 3;
    views.facWater[0] = 3;
    state.pledges[0] = { warStance: 0 }; // brave 0 everywhere: all fit
    expect(computeApproval(views, state, 0, members, 3)).toBe(50 + 6 + 10);
  });
});

describe('succession', () => {
  it('a dead leader is replaced by the highest-standing Council member', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction([{ uid: 9, slot: 0, standing: 200, age: 50 }]));
    views.facLeader[0] = 1;
    views.agHp[idxOf(views, 1)] = 0; // dead: not a live member
    state.officers[0] = { trade: 9 };
    state.officerSince[9] = 0;
    const events = stepPolitics(views, TICK, state);
    expect(views.facLeader[0]).toBe(9);
    expect(events).toContainEqual({ kind: 'succession', faction: 0, uid: 9, other: 1 });
  });

  it('a turned agent (kind changed) is no longer a member and triggers succession', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    views.agKind[idxOf(views, 1)] = 2; // a zombie now
    const events = stepPolitics(views, TICK, state);
    expect(events).toContainEqual({ kind: 'succession', faction: 0, uid: 2, other: 1 });
  });
});

describe('Reckoning', () => {
  it('low approval for a full day calls a Reckoning and the most trusted Council candidate wins', () => {
    const state = createPoliticsState();
    // Leader 1 has no loyalists. Council members 2 and 3 are eligible; 2 is loyal-favoured by 4 and 5.
    const views = makeViews([
      { uid: 1, slot: 0, standing: 200, age: 50 },
      { uid: 2, slot: 0, standing: 180, age: 40, personality: 0x3000 },
      { uid: 3, slot: 0, standing: 160, age: 40, personality: 0x0000 },
      { uid: 4, slot: 0, standing: 20, loyal: 2 },
      { uid: 5, slot: 0, standing: 20, loyal: 2 },
      { uid: 6, slot: 0, standing: 20, loyal: 3 },
    ]);
    views.facLeader[0] = 1;
    state.officers[0] = { trade: 2, base: 3 };
    state.officerSince[2] = 0;
    state.officerSince[3] = 0;
    views.facFood[0] = 0;
    views.facWater[0] = 0;
    views.facApproval[0] = 0;

    // First low-approval hour starts the clock; a full day later the Reckoning runs.
    stepPolitics(views, TICK, state);
    expect(state.lowApprovalSince[0]).toBe(TICK);
    expect(views.facLeader[0]).toBe(1);

    const events = stepPolitics(views, TICK + DAY, state);
    expect(events.some((e) => e.kind === 'reckoning-called')).toBe(true);
    expect(events).toContainEqual({ kind: 'reckoning-won', faction: 0, uid: 2, other: 1 });
    expect(views.facLeader[0]).toBe(2);
    expect(state.lowApprovalSince[0]).toBeUndefined();
  });

  it('callReckoning from a non-Council member does nothing', () => {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    views.facApproval[0] = 0;
    state.lowApprovalSince[0] = 0;
    expect(callReckoning(views, state, 0, 2, TICK)).toEqual([]);
  });
});

describe('coup and breakaway', () => {
  function splitFaction(): { views: KernelViews; state: PoliticsState } {
    const state = createPoliticsState();
    const views = makeViews([
      { uid: 1, slot: 0, standing: 200, age: 50 },   // leader
      { uid: 2, slot: 0, standing: 180, age: 40 },   // Council challenger
      { uid: 3, slot: 0, standing: 20, loyal: 1 },
      { uid: 4, slot: 0, standing: 20, loyal: 1 },
      { uid: 5, slot: 0, standing: 20, loyal: 2 },
      { uid: 6, slot: 0, standing: 20, loyal: 2 },
      { uid: 7, slot: 0, standing: 20, loyal: 2 },
    ]);
    views.facLeader[0] = 1;
    state.officers[0] = { trade: 2 };
    state.officerSince[2] = 0;
    return { views, state };
  }

  it('a coup succeeds when the challenger has more loyalists and reports the breakaway', () => {
    const { views, state } = splitFaction();
    const events = attemptCoup(views, state, 0, 2, TICK + DAY);
    expect(views.facLeader[0]).toBe(2);
    expect(events).toContainEqual({ kind: 'coup', faction: 0, uid: 2, other: 1 });
    expect(events).toContainEqual({ kind: 'breakaway', faction: 0, uid: 1, other: 2 });
    expect(breakaway(views, state, 0, 1).sort()).toEqual([3, 4]);
  });

  it('a coup fails when the leader keeps more loyalists', () => {
    const { views, state } = splitFaction();
    views.loyal[idxOf(views, 5)] = 1;
    views.loyal[idxOf(views, 6)] = 1;
    views.loyal[idxOf(views, 7)] = 1;
    expect(attemptCoup(views, state, 0, 2, TICK + DAY)).toEqual([]);
    expect(views.facLeader[0]).toBe(1);
  });

  it('breakaway lists the uids loyal to a member', () => {
    const { views, state } = splitFaction();
    expect(breakaway(views, state, 0, 2).sort()).toEqual([5, 6, 7]);
  });

  it('a non-Council member cannot coup', () => {
    const { views, state } = splitFaction();
    expect(attemptCoup(views, state, 0, 3, TICK + DAY)).toEqual([]);
  });
});

describe('cadence', () => {
  it('nothing runs off the approval cadence', () => {
    const state: PoliticsState = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    expect(stepPolitics(views, POLITICS.approvalEveryTicks + 1, state)).toEqual([]);
    expect(views.facApproval[0]).toBe(0);
  });
});

describe('approval welfare terms (E10.4)', () => {
  function neutralWorld(): { views: KernelViews; state: PoliticsState } {
    const state = createPoliticsState();
    const views = makeViews(npcFaction());
    views.facLeader[0] = 1;
    views.facFood[0] = 3; // neutral food and water
    views.facWater[0] = 3;
    return { views, state };
  }
  function addPlane(views: KernelViews, name: string, values: number[]): void {
    const arr = new Uint8Array(N);
    values.forEach((v, i) => { arr[i] = v; });
    (views as unknown as Record<string, unknown>)[name] = arr;
  }

  it('hunger and thirst lift approval above neutral, capped at +5', () => {
    const { views, state } = neutralWorld();
    addPlane(views, 'agHunger', [100, 100, 100]);
    addPlane(views, 'agThirst', [100, 100, 100]);
    const members = scanRoster(views).get(0)!;
    expect(computeApproval(views, state, 0, members, 0)).toBe(55);
  });

  it('starving members pull approval down, not below the -15 hunger floor', () => {
    const { views, state } = neutralWorld();
    addPlane(views, 'agHunger', [0, 0, 0]);
    addPlane(views, 'agThirst', [0, 0, 0]);
    const members = scanRoster(views).get(0)!;
    expect(computeApproval(views, state, 0, members, 0)).toBe(35);
  });

  it('infected members cost 20 times their share of the faction', () => {
    const { views, state } = neutralWorld();
    addPlane(views, 'agHunger', [55, 55, 55]);
    addPlane(views, 'agThirst', [55, 55, 55]);
    addPlane(views, 'agInfection', [1, 0, 0]);
    const members = scanRoster(views).get(0)!;
    expect(computeApproval(views, state, 0, members, 0)).toBe(43);
  });

  it('grief lowers approval, and the summed negative welfare terms are capped at -45', () => {
    const { views, state } = neutralWorld();
    state.grief = { 0: 30 };
    const members = scanRoster(views).get(0)!;
    expect(computeApproval(views, state, 0, members, 0)).toBe(20);
    state.grief = { 0: 500 };
    expect(computeApproval(views, state, 0, members, 0)).toBe(5);
  });

  it('losses since the last politics hour add grief, which decays by 0.95 each hour', () => {
    const { views, state } = neutralWorld();
    stepPolitics(views, TICK, state);
    expect(state.lastPop?.[0]).toBe(3);
    expect(state.grief?.[0]).toBe(0);
    views.agHp[idxOf(views, 3)] = 0; // one member dies
    stepPolitics(views, TICK + POLITICS.approvalEveryTicks, state);
    expect(state.lastPop?.[0]).toBe(2);
    expect(state.grief?.[0]).toBeCloseTo(8, 6);
    stepPolitics(views, TICK + 2 * POLITICS.approvalEveryTicks, state);
    expect(state.grief?.[0]).toBeCloseTo(7.6, 6);
  });

  it('a fresh state has empty lastPop and grief maps', () => {
    const state = createPoliticsState();
    expect(state.lastPop).toEqual({});
    expect(state.grief).toEqual({});
  });
});
