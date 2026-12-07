import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { WEAPONS, applyBite, attack, createFighter, findTarget } from './combat';

const N = 16;
const scent = new Uint8Array(2048 * 2048);

function makeViews(): KernelViews {
  scent.fill(0);
  return {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agSubkind: new Uint8Array(N),
    agX: new Float32Array(N), agY: new Float32Array(N), agHp: new Uint8Array(N), agInfection: new Uint8Array(N),
    ctrl: new Uint8Array(N), folk: new Uint8Array(N), serum: new Uint8Array(N), scent,
  } as unknown as KernelViews;
}

/** Agent at scene metres (x, z). */
function put(v: KernelViews, i: number, uid: number, kind: number, x: number, z: number, hp = 100, sub = 0): void {
  v.agUid[i] = uid; v.agKind[i] = kind; v.agSubkind[i] = sub; v.agHp[i] = hp;
  v.agX[i] = x / 2; v.agY[i] = z / 2;
}

describe('findTarget', () => {
  it('finds the nearest agent in front, within range and arc', () => {
    const v = makeViews();
    put(v, 0, 1, 2, 0, 1.0);   // ahead (+z), 1 m
    put(v, 1, 2, 2, 0, 0.8);   // nearer, ahead
    put(v, 2, 3, 2, 0, -0.5);  // behind
    put(v, 3, 4, 2, 5, 0);     // side, out of arc
    const t = findTarget(v, N, 0, 0, 0, 1.2);
    expect(t?.uid).toBe(2);
    expect(t?.distM).toBeCloseTo(0.8, 3);
  });
  it('respects range, arc, facing, hp, kind, ctrl 2 and excludeUid', () => {
    const v = makeViews();
    put(v, 0, 1, 2, 0, 2);
    expect(findTarget(v, N, 0, 0, 0, 1.2)).toBeNull();           // out of range
    expect(findTarget(v, N, 0, 0, Math.PI, 5)).toBeNull();       // facing away
    expect(findTarget(v, N, 0, 0, 0.5, 5)?.uid).toBe(1);         // within arc
    expect(findTarget(v, N, 0, 0, 1.5, 5)).toBeNull();           // outside arc
    expect(findTarget(v, N, 0, 0, 1.5, 5, 1.6)?.uid).toBe(1);    // wider arc
    expect(findTarget(v, N, 0, 0, 0, 5, 0.9, 1)).toBeNull();     // excluded
    v.agHp[0] = 0;
    expect(findTarget(v, N, 0, 0, 0, 5)).toBeNull();
    v.agHp[0] = 50; v.ctrl[0] = 2;
    expect(findTarget(v, N, 0, 0, 0, 5)).toBeNull();
    v.ctrl[0] = 1;
    expect(findTarget(v, N, 0, 0, 0, 5)?.uid).toBe(1);
    v.agKind[0] = 4;
    expect(findTarget(v, N, 0, 0, 0, 5)).toBeNull();
    v.agKind[0] = 2;
    expect(findTarget(v, N, 0, 0, 0, 5, 0.9, 0)?.uid).toBe(1);
    expect(findTarget(v, 0, 0, 0, 0, 5)).toBeNull();             // activeCount 0
  });
});

describe('attack', () => {
  it('damages, kills Hatless (kind zeroed) and stamps noise', () => {
    const v = makeViews();
    put(v, 0, 10, 2, 100, 100, 20, 1);
    put(v, 1, 99, 1, 0, 0);
    let r = attack(v, 99, 10, 'fist', () => 0);
    expect(r).toMatchObject({ hit: true, noise: 3, killed: false, targetKind: 2, targetSub: 1 });
    expect(v.agHp[0]).toBe(12);
    expect(v.scent[50 * 2048 + 50]).toBe(200);
    expect(v.scent[50 * 2048 + 53]).toBe(200);
    expect(v.scent[50 * 2048 + 54]).toBe(0);
    r = attack(v, 99, 10, 'tool', () => 0);
    expect(r.killed).toBe(true);
    expect(v.agHp[0]).toBe(0);
    expect(v.agKind[0]).toBe(0);
    expect(attack(v, 99, 10, 'gun').hit).toBe(false); // already gone
  });
  it('misses above the hit chance but still makes noise; the gun never misses', () => {
    const v = makeViews();
    put(v, 0, 10, 3, 100, 100);
    const r = attack(v, 99, 10, 'fist', () => 0.9);
    expect(r.hit).toBe(false);
    expect(v.agHp[0]).toBe(100);
    expect(v.scent[50 * 2048 + 50]).toBe(200);
    expect(attack(v, 99, 10, 'gun', () => 0.99).hit).toBe(true);
    expect(v.agHp[0]).toBe(40);
    expect(v.scent[50 * 2048 + 90]).toBe(200);
  });
  it('leaves a killed human for the kernel (kind kept, hp 0) and never lowers existing heat', () => {
    const v = makeViews();
    put(v, 0, 10, 1, 4, 4, 5);
    v.scent[2 * 2048 + 2] = 250;
    const r = attack(v, 99, 10, 'tool', () => 0);
    expect(r.killed).toBe(true);
    expect(v.agKind[0]).toBe(1);
    expect(v.scent[2 * 2048 + 2]).toBe(250);
    expect(v.scent[2 * 2048 + 3]).toBe(200);
  });
});

describe('applyBite', () => {
  it('takes 10 hp (16 from an alpha) and infects by chance', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0, 100);
    put(v, 1, 2, 2, 0, 1, 100, 0);
    put(v, 2, 3, 2, 0, 1, 100, 2);
    expect(applyBite(v, 1, 2, () => 0.34)).toEqual({ hp: 90, infected: true });
    expect(v.agInfection[0]).toBe(1);
    v.agInfection[0] = 0;
    expect(applyBite(v, 1, 3, () => 0.36)).toEqual({ hp: 74, infected: false });
    expect(v.agInfection[0]).toBe(0);
  });
  it('serum lowers the chance and an existing infection is never lowered', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0, 100);
    put(v, 1, 2, 2, 0, 1);
    v.serum[0] = 5;
    expect(applyBite(v, 1, 2, () => 0.25).infected).toBe(false);
    expect(applyBite(v, 1, 2, () => 0.19).infected).toBe(true);
    v.agInfection[0] = 120;
    expect(applyBite(v, 1, 2, () => 0).infected).toBe(false);
    expect(v.agInfection[0]).toBe(120);
  });
  it('floors hp at 0', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0, 4);
    put(v, 1, 2, 2, 0, 1);
    expect(applyBite(v, 1, 2, () => 1).hp).toBe(0);
  });
});

describe('Fighter', () => {
  it('swings once per cooldown and returns null without a target', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0);
    put(v, 1, 2, 2, 0, 1, 250);
    const f = createFighter();
    const p = { uid: 1, pos: { x: 0, z: 0 }, yaw: 0 };
    expect(f.swing(v, N, p, 'gun', 0)?.target.uid).toBe(2);
    expect(v.agHp[1]).toBe(250 - WEAPONS.gun.damage);
    expect(f.swing(v, N, p, 'gun', 0.3)).toBeNull();
    expect(f.swing(v, N, p, 'gun', 0.5)).not.toBeNull();
    expect(v.agHp[1]).toBe(250 - 2 * WEAPONS.gun.damage);
    expect(createFighter().swing(v, N, { ...p, yaw: Math.PI }, 'fist', 0)).toBeNull();
  });
});
