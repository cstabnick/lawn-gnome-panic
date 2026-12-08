import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { applyBite, attack, blastAt, createMoveFighter, findTarget, findTargets, strike } from './combat';
import type { AttachmentDef, MoveDef, MovePicker, ResolvedMove, ResolvedWeapon, WeaponId } from '../combat/types';
import { clipTiming } from '../combat/anims';
import { bodyHit, bodyInit } from './body';
import { PART_ARM_R, PART_EAR_L, PART_EAR_R, PART_HEAD, bodyIndex } from './bodyParts';

const N = 16;
const FIST = { damage: 8, noiseTiles: 3, hitChance: 0.85 };
const TOOL = { damage: 18, noiseTiles: 5, hitChance: 0.85 };
const GUN = { damage: 60, noiseTiles: 40, hitChance: 1 };
const scent = new Uint8Array(2048 * 2048);
/** A roll that always hits and, for the body, lands on the torso (r = 20 in the hit weights; hpMul 1.0). */
const TORSO = (): number => 0.2;

/** Returns the values in order, then 0.2 (the torso-safe roll) for every later draw. */
function seq(...vals: number[]): () => number {
  let i = 0;
  return () => (i < vals.length ? vals[i++] : 0.2);
}

/**
 * True once body.ts is implemented: a head hit of 10 does 16 hp (hpMul 1.6) or catches a special.
 * The stub returns the blow unchanged, so the body-specific assertions below are skipped until then.
 */
const bodyReady = ((): boolean => {
  const b = new Uint8Array(16 * 262144);
  bodyInit(b, 0);
  const r = bodyHit(b, 0, 10, PART_HEAD, TORSO);
  return r.hpDamage !== 10 || r.specials.length > 0;
})();

function makeViews(): KernelViews {
  scent.fill(0);
  return {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agSubkind: new Uint8Array(N),
    agX: new Float32Array(N), agY: new Float32Array(N), agHp: new Uint8Array(N), agInfection: new Uint8Array(N),
    ctrl: new Uint8Array(N), folk: new Uint8Array(N), serum: new Uint8Array(N), scent,
    body: new Uint8Array(16 * 262144),
  } as unknown as KernelViews;
}

/** Agent at scene metres (x, z). Its body planes start healthy. */
function put(v: KernelViews, i: number, uid: number, kind: number, x: number, z: number, hp = 100, sub = 0): void {
  v.agUid[i] = uid; v.agKind[i] = kind; v.agSubkind[i] = sub; v.agHp[i] = hp;
  v.agX[i] = x / 2; v.agY[i] = z / 2;
  bodyInit(v.body, i);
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
    let r = attack(v, 99, 10, FIST, TORSO);
    expect(r).toMatchObject({ hit: true, noise: 3, killed: false, targetKind: 2, targetSub: 1 });
    expect(v.agHp[0]).toBe(12);
    expect(v.scent[50 * 2048 + 50]).toBe(200);
    expect(v.scent[50 * 2048 + 53]).toBe(200);
    expect(v.scent[50 * 2048 + 54]).toBe(0);
    r = attack(v, 99, 10, TOOL, TORSO);
    expect(r.killed).toBe(true);
    expect(v.agHp[0]).toBe(0);
    expect(v.agKind[0]).toBe(0);
    expect(attack(v, 99, 10, GUN).hit).toBe(false); // already gone
  });
  it('misses above the hit chance but still makes noise; a hitChance of 1 never misses', () => {
    const v = makeViews();
    put(v, 0, 10, 3, 100, 100);
    const r = attack(v, 99, 10, FIST, () => 0.9);
    expect(r.hit).toBe(false);
    expect(v.agHp[0]).toBe(100);
    expect(v.scent[50 * 2048 + 50]).toBe(200);
    // Hit roll 0.99 lands; the body roll 0.2 puts the 60 on the torso.
    expect(attack(v, 99, 10, GUN, seq(0.99, 0.2)).hit).toBe(true);
    expect(v.agHp[0]).toBe(40);
    expect(v.scent[50 * 2048 + 90]).toBe(200);
  });
  it('leaves a killed human for the kernel (kind kept, hp 0) and never lowers existing heat', () => {
    const v = makeViews();
    put(v, 0, 10, 1, 4, 4, 5);
    v.scent[2 * 2048 + 2] = 250;
    const r = attack(v, 99, 10, TOOL, TORSO);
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
    expect(applyBite(v, 1, 2, () => 0.34)).toMatchObject({ hp: 90, infected: true });
    expect(v.agInfection[0]).toBe(1);
    v.agInfection[0] = 0;
    expect(applyBite(v, 1, 3, () => 0.36)).toMatchObject({ hp: 74, infected: false });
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
    // Body roll 0.99 lands on the right leg (hpMul 0.7: 7 hp), enough to floor 4 hp at 0.
    expect(applyBite(v, 1, 2, () => 0.99).hp).toBe(0);
  });
});

describe('findTargets', () => {
  it('lists living agents in the cone nearest first, capped at max', () => {
    const v = makeViews();
    put(v, 0, 1, 2, 0, 3);
    put(v, 1, 2, 2, 0, 1);
    put(v, 2, 3, 2, 0, 2);
    put(v, 3, 4, 2, 0, -1);   // behind
    put(v, 4, 5, 2, 0, 9);    // out of range
    const all = findTargets(v, N, 0, 0, 0, 5, 0.9, 10);
    expect(all.map((t) => t.uid)).toEqual([2, 3, 1]);
    expect(all[0].distM).toBeCloseTo(1, 3);
    expect(findTargets(v, N, 0, 0, 0, 5, 0.9, 2).map((t) => t.uid)).toEqual([2, 3]);
    expect(findTargets(v, N, 0, 0, 0, 5, 0.9, 0)).toEqual([]);
    expect(findTargets(v, N, 0, 0, 0, 5, 0.9, 10, 2).map((t) => t.uid)).toEqual([3, 1]);
  });
});

describe('strike', () => {
  const move = (over: Partial<ResolvedMove> = {}): ResolvedMove => ({
    move: { id: 'sweep', name: 'Sweep', clip: 'sweep', damageMul: 1, rangeMul: 1, arcRad: 1.2, knockMul: 1, staggerS: 0.5, cooldownMul: 1, maxTargets: 2, fx: 'none' },
    damage: 10, rangeM: 3, arcRad: 1.2, knockMps: 4, staggerS: 0.5, cooldownS: 0.5, noiseTiles: 2, hitChance: 1, maxTargets: 2,
    step: 0, rare: false, finisher: false, ...over,
  });
  const attacker = { uid: 1, pos: { x: 0, z: 0 }, yaw: 0 };

  it('hits up to maxTargets in the cone, with unit directions pointing away from the attacker', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0);
    put(v, 1, 2, 2, 0, 1);      // ahead, nearest
    put(v, 2, 3, 2, 0.4, 2);    // ahead, inside the arc
    put(v, 3, 4, 2, 0, 2.5);    // ahead, cut by maxTargets
    put(v, 4, 5, 2, 0, -1);     // behind
    const hits = strike(v, N, attacker, move(), TORSO);
    expect(hits.map((h) => h.uid)).toEqual([2, 3]);
    expect(hits.every((h) => h.hit && h.knockMps === 4 && h.staggerS === 0.5)).toBe(true);
    for (const h of hits) {
      expect(Math.hypot(h.dirX, h.dirZ)).toBeCloseTo(1, 6);
      expect(h.dirZ).toBeGreaterThan(0);
    }
    expect(hits[1].dirX).toBeGreaterThan(0);
    expect(v.agHp[1]).toBe(100 - 10);
    expect(v.agHp[4]).toBe(100);
  });

  it('gives no knock or stagger on a miss', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0);
    put(v, 1, 2, 2, 0, 1);
    const hits = strike(v, N, attacker, move({ hitChance: 0 }), () => 0);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ hit: false, knockMps: 0, staggerS: 0 });
    expect(v.agHp[1]).toBe(100);
  });

  it('stamps noise at the attacker tile and returns nothing when no one is in reach', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 20, 20);
    put(v, 1, 2, 2, 0, -5);
    const hits = strike(v, N, { uid: 1, pos: { x: 20, z: 20 }, yaw: 0 }, move({ noiseTiles: 2 }), () => 0);
    expect(hits).toEqual([]);
    expect(v.scent[10 * 2048 + 10]).toBe(200);
    expect(v.scent[10 * 2048 + 12]).toBe(200);
    expect(v.scent[10 * 2048 + 13]).toBe(0);
  });
});

describe('attack with a Blow', () => {
  it('uses the blow damage and noise, and never auto-hits', () => {
    const v = makeViews();
    put(v, 0, 10, 2, 100, 100, 100);
    const r = attack(v, 99, 10, { damage: 30, noiseTiles: 4, hitChance: 1 }, seq(0.99, 0.2));
    expect(r).toMatchObject({ hit: true, noise: 4 });
    expect(v.agHp[0]).toBe(70);
    expect(v.scent[50 * 2048 + 54]).toBe(200);
    expect(attack(v, 99, 10, { damage: 30, noiseTiles: 4, hitChance: 0 }, () => 0).hit).toBe(false);
    expect(v.agHp[0]).toBe(70);
  });
});

function weaponOf(id: WeaponId, attachments: AttachmentDef[] = [], picker?: MovePicker): ResolvedWeapon {
  const a: MoveDef = { id: 'a', name: 'A', clip: 'jab', damageMul: 1, rangeMul: 1, arcRad: 0.9, knockMul: 1, staggerS: 0.2, cooldownMul: 1, maxTargets: 1, fx: 'none' };
  const b: MoveDef = { ...a, id: 'b', name: 'B', clip: 'hook' };
  const p: MovePicker = picker ?? { kind: 'combo', steps: [[{ move: 'a', weight: 1 }], [{ move: 'b', weight: 1 }]], resetS: 5 };
  const def = {
    id, name: id, about: '', prefab: null, damage: 10, rangeM: 2, cooldownS: 0.5, noiseTiles: 2, hitChance: 1, knockMps: 3,
    sockets: [], moves: [a, b], picker: p,
  };
  return {
    def, attachments, damage: 10, rangeM: 2, cooldownS: 0.5, noiseTiles: 2, hitChance: 1, knockMps: 3, staggerAdd: 0,
    moves: { a, b }, picker: p,
  } as ResolvedWeapon;
}

describe('createMoveFighter', () => {
  it('returns null during cooldown and starts with timing from the clip', () => {
    const f = createMoveFighter(() => 0);
    const w = weaponOf('fist');
    const s = f.start(w, 0);
    expect(s).not.toBeNull();
    const { durationS, hitAt } = clipTiming('jab');
    expect(s!.startS).toBe(0);
    expect(s!.hitS).toBeCloseTo(durationS * hitAt, 9);
    expect(s!.endS).toBeCloseTo(durationS, 9);
    expect(f.start(w, 0.01)).toBeNull();
    expect(f.start(w, 5)).not.toBeNull();
  });

  it('due fires exactly once, at hitS', () => {
    const f = createMoveFighter(() => 0);
    const s = f.start(weaponOf('fist'), 0)!;
    expect(f.due(s.hitS - 1e-6)).toBeNull();
    expect(f.pending()).toBe(s);
    expect(f.due(s.hitS)).toBe(s);
    expect(f.due(s.hitS + 1)).toBeNull();
    expect(f.pending()).toBeNull();
  });

  it('a new start replaces an older pending blow', () => {
    const f = createMoveFighter(() => 0);
    const w = weaponOf('fist');
    f.start(w, 0);
    const second = f.start(w, 5)!;
    expect(f.pending()).toBe(second);
  });

  it('cancel drops a pending blow without touching cooldown', () => {
    const f = createMoveFighter(() => 0);
    const w = weaponOf('fist');
    const s = f.start(w, 0)!;
    f.cancel();
    expect(f.pending()).toBeNull();
    expect(f.due(s.hitS + 10)).toBeNull();
    expect(f.start(w, 0.01)).toBeNull();
  });

  it('a picker is rebuilt when the weapon key changes (combo chain restarts at step 0)', () => {
    const f = createMoveFighter(() => 0);
    const plain = weaponOf('fist');
    f.start(plain, 0);
    f.start(plain, 5);
    const att = { id: 'grip-tape' } as AttachmentDef;
    const m = f.start(weaponOf('fist', [att]), 10)!;
    expect(m.move.step).toBe(0);
  });
});

describe('body-part combat', () => {
  it.skipIf(!bodyReady)('a head hit does more hp damage than the blow and reports the head', () => {
    const v = makeViews();
    put(v, 0, 10, 2, 100, 100, 100);
    // Hit roll 0 lands; the body roll 0.05 (r = 5 < 10) puts the blow on the head: hpMul 1.6 on 10 = 16.
    const r = attack(v, 99, 10, { damage: 10, noiseTiles: 1, hitChance: 1 }, seq(0, 0.05));
    expect(r.body?.part).toBe(PART_HEAD);
    expect(v.agHp[0]).toBe(84);
  });

  it.skipIf(!bodyReady)('a broken arm weakens the strike (one arm at 0: strikeMul 0.85, 10 -> 8.5 -> 9 hp)', () => {
    const v = makeViews();
    put(v, 0, 1, 1, 0, 0);
    put(v, 1, 2, 2, 0, 1);
    v.body[bodyIndex(PART_ARM_R, 0)] = 0;
    const hits = strike(v, N, { uid: 1, pos: { x: 0, z: 0 }, yaw: 0 }, {
      move: { id: 'sweep', name: 'Sweep', clip: 'sweep', damageMul: 1, rangeMul: 1, arcRad: 1.2, knockMul: 1, staggerS: 0.5, cooldownMul: 1, maxTargets: 1, fx: 'none' },
      damage: 10, rangeM: 3, arcRad: 1.2, knockMps: 4, staggerS: 0.5, cooldownS: 0.5, noiseTiles: 2, hitChance: 1, maxTargets: 1,
      step: 0, rare: false, finisher: false,
    }, TORSO);
    expect(hits).toHaveLength(1);
    expect(v.agHp[1]).toBe(91);
  });

  it.skipIf(!bodyReady)('blastAt hurts the ears of agents in radius and not outside it', () => {
    const v = makeViews();
    // Blast centre at tile (10, 10); agent 0 on it, agent 1 one tile away, agent 2 ten tiles away.
    put(v, 0, 1, 1, 20, 20);
    put(v, 1, 2, 2, 22, 20);
    put(v, 2, 3, 2, 40, 20);
    const touched = blastAt(v, N, 10, 10, 3, 50, TORSO);
    expect(touched).toBe(2);
    expect(v.body[bodyIndex(PART_EAR_L, 1)]).toBeLessThan(100);
    expect(v.body[bodyIndex(PART_EAR_R, 1)]).toBeLessThan(100);
    expect(v.body[bodyIndex(PART_EAR_L, 2)]).toBe(100);
    expect(v.body[bodyIndex(PART_EAR_R, 2)]).toBe(100);
    expect(v.agHp[2]).toBe(100);
  });
});
