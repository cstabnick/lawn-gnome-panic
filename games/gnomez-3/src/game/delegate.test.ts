import { describe, expect, it } from 'vitest';
import type { KernelViews, StreamKernel } from '../sim/kernelStream';
import { DELEGATE } from '../config';
import { createSocietyState, setPolicy, type SocietyCtx } from './society';
import { createDelegateState, stepDelegates } from './delegate';

const N = 32;
const F = 32;

interface A { uid: number; x: number; y: number; social?: number; group?: number; rank?: number; sub?: number; ctrl?: number }

function world(agents: A[], recruiter: number): KernelViews {
  const v = {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N).fill(1), agHp: new Uint8Array(N).fill(100), agSocial: new Uint8Array(N),
    agGroup: new Uint16Array(N).fill(0xffff), agSubkind: new Uint8Array(N), agSkill: new Uint8Array(N),
    agX: new Float32Array(N), agY: new Float32Array(N), standing: new Uint8Array(N), rank: new Uint8Array(N),
    loyal: new Uint32Array(N), ctrl: new Uint8Array(N), folk: new Uint8Array(N),
    facActive: new Uint8Array(F), facPop: new Uint16Array(F), facPolicy: new Uint8Array(F * 32), facFood: new Float32Array(F),
  };
  agents.forEach((a, i) => {
    v.agUid[i] = a.uid; v.agX[i] = a.x; v.agY[i] = a.y; v.agSocial[i] = a.social ?? 0; v.agGroup[i] = a.group ?? 0xffff;
    v.rank[i] = a.rank ?? 0; v.agSubkind[i] = a.sub ?? 0; v.ctrl[i] = a.ctrl ?? 0;
  });
  v.facActive[0] = 1; v.facPop[0] = 2; v.facFood[0] = 20;
  const views = v as unknown as KernelViews;
  setPolicy(views, 0, { auto: 0, recruiter: recruiter as 0 | 1 | 2 });
  return views;
}
const ctx = (views: KernelViews, tick: number): SocietyCtx => ({ views, kernel: null as unknown as StreamKernel, originX: 0, originY: 0, tick, activeAgents: N });
const officer = (): A => ({ uid: 1, x: 10, y: 10, social: 2, group: 0, rank: 2 });
const wanderer = (uid: number, sub = 0): A => ({ uid, x: 12, y: 10, sub });

function run(v: KernelViews, from: number, to: number, soc = createSocietyState(), rng: () => number = () => 0) {
  const st = createDelegateState();
  const joined: number[] = [];
  for (let t = from; t < to; t++) joined.push(...stepDelegates(ctx(v, t), 0, st, rng, soc).map((j) => j.uid));
  return { joined, st, soc };
}

describe('delegated recruiting', () => {
  it('an officer recruits a nearby wanderer within a few hundred ticks and the stores pay', () => {
    const v = world([officer(), wanderer(2)], 1);
    const { joined } = run(v, 0, 600);
    expect(joined).toEqual([2]);
    expect(v.agSocial[1]).toBe(2);
    expect(v.agGroup[1]).toBe(0);
    expect(v.loyal[1]).toBe(1);
    expect(v.facPop[0]).toBe(3);
    expect(v.facFood[0]).toBeLessThan(20);
    expect((20 - v.facFood[0]) % DELEGATE.foodCost).toBe(0);
  });

  it('recruiter 0 never recruits; open mode lets a Trusted member recruit, officers-only does not', () => {
    const v0 = world([officer(), wanderer(2)], 0);
    expect(run(v0, 0, 1000).joined).toEqual([]);
    expect(v0.facFood[0]).toBe(20);
    const trusted: A = { ...officer(), rank: 1 };
    expect(run(world([trusted, wanderer(2)], 1), 0, 1000).joined).toEqual([]);
    expect(run(world([trusted, wanderer(2)], 2), 0, 1000).joined).toEqual([2]);
  });

  it('does not act without food, out of reach, or for the player', () => {
    const dry = world([officer(), wanderer(2)], 1);
    dry.facFood[0] = 1;
    expect(run(dry, 0, 1000).joined).toEqual([]);
    const far = world([officer(), { uid: 2, x: 60, y: 10 }], 1);
    expect(run(far, 0, 1000).joined).toEqual([]);
    const me = world([{ ...officer(), ctrl: 2 }, wanderer(2)], 1);
    expect(run(me, 0, 1000).joined).toEqual([]);
  });

  it('respects the size cap and the archetype mask', () => {
    const capped = world([officer(), wanderer(2)], 1);
    setPolicy(capped, 0, { popCap: 1 }); // 4 members; facPop is 2 so raise it
    capped.facPop[0] = 4;
    expect(run(capped, 0, 1000).joined).toEqual([]);
    const masked = world([officer(), wanderer(2, 0)], 1);
    setPolicy(masked, 0, { archetypeMask: 1 << 2 }); // guards only; the wanderer is a scavenger
    expect(run(masked, 0, 1000).joined).toEqual([]);
    const ok = world([officer(), wanderer(2, 2)], 1);
    setPolicy(ok, 0, { archetypeMask: 1 << 2 });
    expect(run(ok, 0, 1000).joined).toEqual([2]);
  });

  it('perDayMax limits recruits per world day and resets the next day', () => {
    const agents: A[] = [officer()];
    for (let i = 0; i < 8; i++) agents.push(wanderer(10 + i));
    const v = world(agents, 1);
    const soc = createSocietyState();
    for (let i = 0; i < 8; i++) soc.trust[10 + i] = 90;
    v.facFood[0] = 500;
    const day1 = run(v, 0, 1400, soc);
    expect(day1.joined.length).toBe(DELEGATE.perDayMax);
    const st = day1.st;
    let more = 0;
    for (let t = 1440; t < 1440 + 1400; t++) more += stepDelegates(ctx(v, t), 0, st, () => 0, soc).length;
    expect(more).toBe(DELEGATE.perDayMax);
  });
});
