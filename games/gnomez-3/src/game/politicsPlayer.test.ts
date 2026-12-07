import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { POLITICS, CLOCK } from '../config';
import { createPoliticsState } from '../politics/politics';
import { createPlayerPolitics, type PoliticsDeps } from './politicsPlayer';

const N = 32;
const FACTIONS = 32;
const BASES = 16;
const DAY = CLOCK.dayTicks;
const TICK = POLITICS.approvalEveryTicks * 100;

interface Agent { uid: number; slot?: number; standing?: number; age?: number; personality?: number; loyal?: number; rank?: number }

function makeViews(agents: Agent[]): KernelViews {
  const v = {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agHp: new Uint8Array(N), agSocial: new Uint8Array(N),
    agGroup: new Uint16Array(N), agAge: new Uint16Array(N), agPersonality: new Uint16Array(N), agPdMem: new Uint8Array(N),
    standing: new Uint8Array(N), rank: new Uint8Array(N), loyal: new Uint32Array(N), ctrl: new Uint8Array(N),
    facActive: new Uint8Array(FACTIONS), facLeader: new Uint32Array(FACTIONS), facApproval: new Uint8Array(FACTIONS),
    facFood: new Float32Array(FACTIONS), facWater: new Float32Array(FACTIONS),
    facPolicy: new Uint8Array(FACTIONS * 32),
    baseKind: new Uint8Array(BASES), baseOwner: new Int32Array(BASES),
  };
  agents.forEach((a, i) => {
    v.agUid[i] = a.uid;
    v.agKind[i] = 1;
    v.agHp[i] = 100;
    v.agSocial[i] = 2;
    v.agGroup[i] = a.slot ?? 0;
    v.agAge[i] = a.age ?? 30;
    v.agPersonality[i] = a.personality ?? 0;
    v.standing[i] = a.standing ?? 0;
    v.loyal[i] = a.loyal ?? 0;
    v.rank[i] = a.rank ?? 0;
  });
  v.facActive[0] = 1;
  v.facFood[0] = 3;
  v.facWater[0] = 3;
  return v as unknown as KernelViews;
}

function idxOf(views: KernelViews, uid: number): number {
  return Array.from(views.agUid).indexOf(uid);
}

/** Leader 1 (standing 200), Council challenger 2 (officer since tick 0), loyalists 3 and 4 to leader, 5..7 to challenger. */
function split(): KernelViews {
  const views = makeViews([
    { uid: 1, standing: 200, age: 50 },
    { uid: 2, standing: 180, age: 40, rank: 3 },
    { uid: 3, standing: 20, loyal: 1 },
    { uid: 4, standing: 20, loyal: 1 },
    { uid: 5, standing: 20, loyal: 2 },
    { uid: 6, standing: 20, loyal: 2 },
    { uid: 7, standing: 20, loyal: 2 },
  ]);
  views.facLeader[0] = 1;
  return views;
}

function deps(result: { ok: boolean; slot: number } = { ok: true, slot: 5 }): { deps: PoliticsDeps; calls: Parameters<PoliticsDeps['foundRival']>[0][] } {
  const calls: Parameters<PoliticsDeps['foundRival']>[0][] = [];
  return { deps: { foundRival: (spec) => { calls.push(spec); return result; } }, calls };
}

describe('appoint and dismiss', () => {
  it('only the leader appoints, and only a Trusted member (standing 60+)', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    expect(p.appoint(views, 0, 2, 5, 'recruit', TICK).ok).toBe(false);
    expect(p.appoint(views, 0, 1, 5, 'recruit', TICK).ok).toBe(false); // standing 20
    views.standing[idxOf(views, 5)] = 60;
    expect(p.appoint(views, 0, 1, 5, 'recruit', TICK).ok).toBe(true);
    expect(p.state.officers[0]?.recruit).toBe(5);
    expect(p.state.officerSince[5]).toBe(TICK);
  });

  it('dismiss empties the office and only the leader may do it', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    views.standing[idxOf(views, 5)] = 90;
    p.appoint(views, 0, 1, 5, 'trade', TICK);
    expect(p.dismiss(views, 0, 2, 'trade').ok).toBe(false);
    expect(p.dismiss(views, 0, 1, 'trade').ok).toBe(true);
    expect(p.state.officers[0]?.trade).toBeUndefined();
    expect(p.state.officerSince[5]).toBeUndefined();
    expect(p.dismiss(views, 0, 1, 'trade').ok).toBe(false);
  });
});

describe('Reckoning', () => {
  it('reasons: not Council, approval too high, not low for a full day', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    views.facApproval[0] = 10;
    expect(p.canCallReckoning(views, 0, 5, TICK + DAY).reason).toMatch(/Council/);
    p.state.officers[0] = { trade: 2 };
    p.state.officerSince[2] = 0;
    views.facApproval[0] = 60;
    expect(p.canCallReckoning(views, 0, 2, TICK + DAY).reason).toMatch(/below 35/);
    views.facApproval[0] = 10;
    expect(p.canCallReckoning(views, 0, 2, TICK + DAY).reason).toMatch(/full day/);
    p.state.lowApprovalSince[0] = TICK;
    expect(p.canCallReckoning(views, 0, 2, TICK + DAY / 2).ok).toBe(false);
    expect(p.canCallReckoning(views, 0, 2, TICK + DAY).ok).toBe(true);
  });

  it('a Council member calls a Reckoning after a low day and the vote runs', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    p.state.officers[0] = { trade: 2 };
    p.state.officerSince[2] = 0;
    views.facApproval[0] = 0;
    p.state.lowApprovalSince[0] = TICK;
    const res = p.callReckoning(views, 0, 2, TICK + DAY);
    expect(res.events[0]).toEqual({ kind: 'reckoning-called', faction: 0, uid: 2 });
    expect(res.events.some((e) => e.kind === 'reckoning-won')).toBe(true);
    expect(views.facLeader[0]).toBe(2);
    expect(res.message).toContain('Reckoning');
  });
});

describe('pledges', () => {
  it('a pledge reads as a line, and breaking it costs the leader 20 standing once', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    expect(p.pledge(0, { warStance: 2 })).toEqual(['Pledge: war stance always.']);
    // Policy byte 0 has no Auto bits set (stance is not Auto) and war stance (byte 9) differs from the pledge.
    views.facPolicy[9] = 0;
    expect(p.checkPledges(views, 0, 1)).toBe(20);
    expect(views.standing[idxOf(views, 1)]).toBe(180);
    expect(p.checkPledges(views, 0, 1)).toBe(0); // charged once
  });

  it('a kept pledge, or an Auto stance, costs nothing', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    p.pledge(0, { warStance: 2 });
    views.facPolicy[9] = 2;
    expect(p.checkPledges(views, 0, 1)).toBe(0);
    views.facPolicy[9] = 0;
    views.facPolicy[0] = 32; // stance Auto
    expect(p.checkPledges(views, 0, 1)).toBe(0);
    expect(views.standing[idxOf(views, 1)]).toBe(200);
  });
});

describe('loyalty and coup', () => {
  it('loyalty counts members loyal to uid and to the leader', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    expect(p.loyalty(views, 0, 2)).toEqual({ loyalToYou: 3, loyalToLeader: 2, members: 7 });
  });

  it('a coup needs a Council member with more loyalists, and reports the split to foundRival', () => {
    const views = split();
    const d = deps({ ok: true, slot: 4 });
    const p = createPlayerPolitics(d.deps);
    p.state.officers[0] = { trade: 2 };
    p.state.officerSince[2] = 0;
    expect(p.canCoup(views, 0, 3, TICK + DAY).ok).toBe(false);
    const res = p.coup(views, 0, 2, TICK + DAY);
    expect(res.events).toContainEqual({ kind: 'coup', faction: 0, uid: 2, other: 1 });
    expect(views.facLeader[0]).toBe(2);
    expect(d.calls).toEqual([{ leaderUid: 1, memberUids: [3, 4], hostileTo: 0, fromFaction: 0 }]);
  });

  it('a coup with no more loyalists than the leader fails and founds nothing', () => {
    const views = split();
    views.loyal[idxOf(views, 5)] = 1;
    const d = deps();
    const p = createPlayerPolitics(d.deps);
    p.state.officers[0] = { trade: 2 };
    p.state.officerSince[2] = 0;
    expect(p.canCoup(views, 0, 2, TICK + DAY).ok).toBe(false);
    expect(p.coup(views, 0, 2, TICK + DAY).events).toEqual([]);
    expect(views.facLeader[0]).toBe(1);
    expect(d.calls).toEqual([]);
  });
});

describe('breakaway', () => {
  it('a Trusted member with followers founds a rival faction with them', () => {
    const views = split();
    views.standing[idxOf(views, 5)] = 80; // uid 5 is Trusted and is followed by 6 and 7
    views.loyal[idxOf(views, 6)] = 5;
    views.loyal[idxOf(views, 7)] = 5;
    views.rank[idxOf(views, 5)] = 1;
    const d = deps({ ok: true, slot: 9 });
    const p = createPlayerPolitics(d.deps);
    expect(p.canBreakaway(views, 0, 5)).toMatchObject({ ok: true, followers: 2 });
    const res = p.breakaway(views, 0, 5);
    expect(res).toEqual({ ok: true, slot: 9, message: expect.any(String) });
    expect(d.calls).toEqual([{ leaderUid: 5, memberUids: [6, 7], hostileTo: 0, fromFaction: 0 }]);
  });

  it('needs rank Trusted and at least one follower', () => {
    const views = split();
    const d = deps();
    const p = createPlayerPolitics(d.deps);
    expect(p.canBreakaway(views, 0, 3).ok).toBe(false); // rank 0
    views.rank[idxOf(views, 3)] = 1;
    expect(p.canBreakaway(views, 0, 3).ok).toBe(false); // no followers
    expect(p.breakaway(views, 0, 3).ok).toBe(false);
    expect(d.calls).toEqual([]);
  });

  it('members only split off when foundRival reports ok', () => {
    const views = split();
    views.rank[idxOf(views, 5)] = 1;
    views.loyal[idxOf(views, 6)] = 5;
    const d = deps({ ok: false, slot: -1 });
    const p = createPlayerPolitics(d.deps);
    expect(p.breakaway(views, 0, 5).ok).toBe(false);
    expect(d.calls.length).toBe(1);
  });
});

describe('save and load', () => {
  it('round-trips officers, pledges and the Reckoning clock through JSON', () => {
    const views = split();
    const p = createPlayerPolitics(deps().deps);
    views.standing[idxOf(views, 5)] = 90;
    p.appoint(views, 0, 1, 5, 'base', TICK);
    p.pledge(0, { warStance: 1 });
    p.state.lowApprovalSince[0] = TICK;
    const data = JSON.parse(JSON.stringify(p.save()));

    const q = createPlayerPolitics(deps().deps);
    q.load(data);
    expect(q.state.officers).toEqual({ 0: { base: 5 } });
    expect(q.state.officerSince).toEqual({ 5: TICK });
    expect(q.state.pledges).toEqual({ 0: { warStance: 1 } });
    expect(q.state.lowApprovalSince).toEqual({ 0: TICK });
    expect(JSON.parse(JSON.stringify(q.save()))).toEqual(data);
  });

  it('load tolerates missing or garbage data', () => {
    const p = createPlayerPolitics(deps().deps);
    p.state.officers = { 0: { trade: 2 } };
    for (const bad of [undefined, null, 'garbage', 42, [1, 2], { officers: 'x', officerSince: { a: 'b' } }]) {
      expect(() => p.load(bad)).not.toThrow();
    }
    p.load(null);
    expect(p.state).toMatchObject({ officers: {}, officerSince: {}, lowApprovalSince: {}, pledges: {} });
  });
});
