import { describe, it, expect } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { createDeathWatch, riseAsHatless } from './death';

const N = 4;
function stub(): KernelViews {
  return {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agSubkind: new Uint8Array(N),
    agInfection: new Uint8Array(N), agHunger: new Uint8Array(N), agThirst: new Uint8Array(N),
    agHp: new Uint8Array(N), ctrl: new Uint8Array(N), serum: new Uint8Array(N),
  } as unknown as KernelViews;
}

function alive(v: KernelViews, slot: number, uid: number): void {
  v.agUid[slot] = uid;
  v.agKind[slot] = 1;
  v.agHp[slot] = 100;
  v.agHunger[slot] = 80;
  v.agThirst[slot] = 80;
  v.agInfection[slot] = 0;
  v.ctrl[slot] = 2;
}

describe('createDeathWatch', () => {
  it('returns null while alive', () => {
    const v = stub();
    alive(v, 1, 42);
    const w = createDeathWatch();
    expect(w.check(v, 42)).toBeNull();
    expect(w.check(v, 42)).toBeNull();
  });

  it('reports starved when hunger was 0', () => {
    const v = stub();
    alive(v, 1, 42);
    const w = createDeathWatch();
    v.agHunger[1] = 0;
    expect(w.check(v, 42)).toBeNull();
    v.agKind[1] = 0;
    v.agHp[1] = 0;
    const info = w.check(v, 42);
    expect(info).toEqual({ cause: 'starved', turned: false, hpZero: true });
    expect(w.check(v, 42)).toBe(info);
  });

  it('reports thirst and bitten from cached facts', () => {
    const v = stub();
    alive(v, 0, 42);
    v.agThirst[0] = 0;
    const w = createDeathWatch();
    w.check(v, 42);
    v.agKind[0] = 0;
    v.agHp[0] = 0;
    expect(w.check(v, 42)?.cause).toBe('thirst');
    w.reset();
    alive(v, 0, 42);
    v.agThirst[0] = 50;
    v.agInfection[0] = 120;
    w.check(v, 42);
    v.agKind[0] = 0;
    v.agHp[0] = 0;
    expect(w.check(v, 42)?.cause).toBe('bitten');
  });

  it('reports shattered with no hunger, thirst or infection', () => {
    const v = stub();
    alive(v, 2, 9);
    const w = createDeathWatch();
    w.check(v, 9);
    v.agKind[2] = 0;
    v.agHp[2] = 0;
    expect(w.check(v, 9)?.cause).toBe('shattered');
  });

  it('treats a reused slot as dead with cached facts', () => {
    const v = stub();
    alive(v, 3, 42);
    v.agHunger[3] = 0;
    const w = createDeathWatch();
    w.check(v, 42);
    v.agUid[3] = 77;
    expect(w.check(v, 42)).toEqual({ cause: 'starved', turned: false, hpZero: true });
  });

  it('reports turned when kind becomes zombie', () => {
    const v = stub();
    alive(v, 1, 42);
    const w = createDeathWatch();
    w.check(v, 42);
    v.agKind[1] = 2;
    v.agSubkind[1] = 1;
    v.agHp[1] = 95;
    expect(w.check(v, 42)).toEqual({ cause: 'bitten and turned', turned: true, hpZero: false });
  });
});

describe('riseAsHatless', () => {
  function dead(v: KernelViews): void {
    v.agUid[0] = 42;
    v.agKind[0] = 0;
    v.agHp[0] = 0;
    v.agInfection[0] = 30;
    v.ctrl[0] = 2;
  }

  it('rises when the roll is under the chance', () => {
    const v = stub();
    dead(v);
    expect(riseAsHatless(v, 42, false, 0.35, () => 0.1)).toBe(true);
    expect(v.agKind[0]).toBe(2);
    expect(v.agSubkind[0]).toBe(1);
    expect(v.agHp[0]).toBe(85);
    expect(v.agInfection[0]).toBe(0);
    expect(v.ctrl[0]).toBe(0);
  });

  it('stays down when the roll is over the chance', () => {
    const v = stub();
    dead(v);
    expect(riseAsHatless(v, 42, false, 0.35, () => 0.9)).toBe(false);
    expect(v.agKind[0]).toBe(0);
    expect(v.agHp[0]).toBe(0);
  });

  it('uses 0.8 by default when infected', () => {
    const v = stub();
    dead(v);
    expect(riseAsHatless(v, 42, true, undefined, () => 0.79)).toBe(true);
    const u = stub();
    dead(u);
    expect(riseAsHatless(u, 42, false, undefined, () => 0.36)).toBe(false);
  });

  it('does nothing when the slot holds another uid', () => {
    const v = stub();
    dead(v);
    expect(riseAsHatless(v, 99, false, 1, () => 0)).toBe(false);
    expect(v.agKind[0]).toBe(0);
  });

  it('turned agents get ctrl 0 and count as risen', () => {
    const v = stub();
    v.agUid[1] = 42;
    v.agKind[1] = 2;
    v.agSubkind[1] = 1;
    v.agHp[1] = 95;
    v.ctrl[1] = 2;
    expect(riseAsHatless(v, 42, true, 0, () => 1)).toBe(true);
    expect(v.ctrl[1]).toBe(0);
    expect(v.agKind[1]).toBe(2);
  });
});
