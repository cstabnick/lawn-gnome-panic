import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { newPlayer, type PlayerState } from '../game/types';
import { NEAR } from '../config';
import { createNearTier, playerNoiseRadius, type NearEnv } from './near';
import type { Box } from '../view/buildings';

const DT = 1 / 30;
const KIND_HUMAN = 1, KIND_ZOMBIE = 2, KIND_ANIMAL = 3;
const ST_ROAM = 0, ST_FIGHT = 3, ST_SHAMBLE = 7;

function makeViews(n = 64): KernelViews {
  const v = {
    tile: new Uint8Array(2048 * 2048).fill(3),
    agUid: new Uint32Array(n), agKind: new Uint8Array(n), agSubkind: new Uint8Array(n),
    agX: new Float32Array(n), agY: new Float32Array(n), agVx: new Float32Array(n), agVy: new Float32Array(n),
    agTargetX: new Uint16Array(n), agTargetY: new Uint16Array(n), agState: new Uint8Array(n),
    agHp: new Uint8Array(n), agInfection: new Uint8Array(n), agMissionFac: new Uint8Array(n),
    ctrl: new Uint8Array(n), folk: new Uint8Array(n),
  };
  return v as unknown as KernelViews;
}

/** Places an agent at scene metres (x, z) with its kernel target on its own tile. */
function place(v: KernelViews, i: number, uid: number, kind: number, x: number, z: number, state = ST_ROAM, sub = 0): void {
  v.agUid[i] = uid;
  v.agKind[i] = kind;
  v.agSubkind[i] = sub;
  v.agState[i] = state;
  v.agHp[i] = 100;
  v.agX[i] = x / 2;
  v.agY[i] = z / 2;
  v.agTargetX[i] = Math.floor(x / 2);
  v.agTargetY[i] = Math.floor(z / 2);
}

function player(uid: number, x: number, z: number, speed = 0, stance: PlayerState['stance'] = 'walk'): PlayerState {
  const p = newPlayer(uid, x, z);
  p.speed = speed;
  p.stance = stance;
  return p;
}

function run(tier: ReturnType<typeof createNearTier>, secs: number, players: PlayerState[], v: KernelViews, env?: NearEnv) {
  let snaps = tier.step(0, players, v, 0, 0, env);
  const steps = Math.round(secs / DT);
  for (let i = 0; i < steps; i++) snaps = tier.step(DT, players, v, 0, 0, env);
  return snaps;
}

describe('near tier promotion', () => {
  it('promotes a human 100 m away and leaves one at 400 m alone', () => {
    const v = makeViews();
    place(v, 0, 1001, KIND_HUMAN, 100, 0);
    place(v, 1, 1002, KIND_HUMAN, 400, 0);
    const tier = createNearTier();
    const snaps = tier.step(DT, [player(1, 0, 0)], v, 0, 0);
    expect(v.ctrl[0]).toBe(1);
    expect(v.ctrl[1]).toBe(0);
    const s = snaps.find((sn) => sn.uid === 1001);
    expect(s).toBeDefined();
    expect(s!.ctrl).toBe(1);
    expect(s!.x).toBeCloseTo(v.agX[0] * 2, 3);
    expect(tier.promotedCount()).toBe(1);
  });

  it('demotes an agent once it is more than demoteRadiusM from every player', () => {
    const v = makeViews();
    place(v, 0, 2001, KIND_HUMAN, 100, 0);
    const tier = createNearTier();
    run(tier, 0.5, [player(1, 0, 0)], v);
    expect(v.ctrl[0]).toBe(1);
    run(tier, 1, [player(1, -250, 0)], v);
    expect(v.ctrl[0]).toBe(0);
    expect(tier.promotedCount()).toBe(0);
  });

  it('never touches an agent the player controls (ctrl 2)', () => {
    const v = makeViews();
    place(v, 0, 3001, KIND_HUMAN, 100, 0);
    v.ctrl[0] = 2;
    const tier = createNearTier();
    run(tier, 2, [player(1, 0, 0, 5.4, 'sprint')], v);
    expect(v.ctrl[0]).toBe(2);
    expect(v.agX[0]).toBe(50);
    expect(tier.promotedCount()).toBe(0);
  });

  it('caps promotion at maxPromoted and keeps the nearest', () => {
    const v = makeViews(512);
    for (let i = 0; i < 450; i++) place(v, i, 10000 + i, KIND_HUMAN, 1 + i * 0.5, 0);
    const tier = createNearTier();
    tier.step(DT, [player(1, 0, 0)], v, 0, 0);
    expect(NEAR.maxPromoted).toBe(400);
    expect(tier.promotedCount()).toBe(400);
    for (let i = 0; i < 400; i++) expect(v.ctrl[i]).toBe(1);
    for (let i = 400; i < 450; i++) expect(v.ctrl[i]).toBe(0);
  });
});

describe('near tier behaviour', () => {
  it('a Hatless 30 m from a sprinting player moves toward it; a still player is not heard', () => {
    expect(playerNoiseRadius(player(1, 0, 0, 0, 'walk'))).toBe(3);
    expect(playerNoiseRadius(player(1, 0, 0, 5.4, 'sprint'))).toBe(40);

    const v = makeViews();
    place(v, 0, 4001, KIND_ZOMBIE, 30, 0, ST_SHAMBLE);
    const tier = createNearTier();
    run(tier, 1, [player(1, 0, 0, 5.4, 'sprint')], v);
    expect(30 - v.agX[0] * 2).toBeGreaterThan(0.5);

    const v2 = makeViews();
    place(v2, 0, 4002, KIND_ZOMBIE, 30, 0, ST_ROAM);
    const tier2 = createNearTier();
    run(tier2, 1, [player(1, 0, 0, 0, 'walk')], v2);
    expect(30 - v2.agX[0] * 2).toBeLessThan(0.6);
  });

  it('a human 8 m from a Hatless moves away from it', () => {
    const v = makeViews();
    place(v, 0, 5001, KIND_HUMAN, 100, 0);
    place(v, 1, 5002, KIND_ZOMBIE, 108, 0);
    const tier = createNearTier();
    run(tier, 1, [player(1, 0, 0, 0, 'walk')], v);
    expect(v.agX[0] * 2).toBeLessThan(99);
  });

  it('writes positions back to the kernel views in tiles', () => {
    const v = makeViews();
    place(v, 0, 6001, KIND_HUMAN, 100, 0);
    v.agTargetX[0] = 100; // target 201 m
    const tier = createNearTier();
    const snaps = run(tier, 1, [player(1, 0, 0)], v);
    const s = snaps.find((sn) => sn.uid === 6001)!;
    expect(s.x).toBeGreaterThan(100);
    expect(v.agX[0] * 2).toBeCloseTo(s.x, 2);
    expect(v.agY[0] * 2).toBeCloseTo(s.y, 2);
  });

  it('a blocked tile stops a human seeking a target beyond it', () => {
    const v = makeViews();
    place(v, 0, 7001, KIND_HUMAN, 50, 0);
    v.agTargetX[0] = 100;
    const env: NearEnv = { boxes: [], tileBlocked: (tx) => tx >= 60 };
    const tier = createNearTier();
    run(tier, 50, [player(1, 0, 0)], v, env);
    const x = v.agX[0] * 2;
    expect(x).toBeLessThan(120);
    expect(x).toBeGreaterThan(115);
  });

  it('flush returns every promoted agent to the kernel', () => {
    const v = makeViews();
    place(v, 0, 8001, KIND_HUMAN, 100, 0);
    place(v, 1, 8002, KIND_ANIMAL, 60, 10, ST_ROAM, 0);
    const tier = createNearTier();
    tier.step(DT, [player(1, 0, 0)], v, 0, 0);
    expect(tier.promotedCount()).toBe(2);
    tier.flush(v);
    expect(v.ctrl[0]).toBe(0);
    expect(v.ctrl[1]).toBe(0);
    expect(tier.promotedCount()).toBe(0);
  });

  it('is deterministic for identical inputs', () => {
    const run1 = () => {
      const v = makeViews();
      place(v, 0, 9001, KIND_ZOMBIE, 40, 0, ST_SHAMBLE);
      place(v, 1, 9002, KIND_HUMAN, 60, 5, ST_ROAM);
      place(v, 2, 9003, KIND_ANIMAL, 30, -20, ST_ROAM, 1);
      const snaps = run(createNearTier(), 2, [player(1, 0, 0, 5.4, 'sprint')], v);
      return snaps.map((s) => [s.uid, s.x, s.y, s.vx, s.vy]);
    };
    expect(run1()).toEqual(run1());
  });

  it('drops a slot re-used by another uid without writing to it', () => {
    const v = makeViews();
    place(v, 0, 1100, KIND_HUMAN, 100, 0);
    const tier = createNearTier();
    tier.step(DT, [player(1, 0, 0)], v, 0, 0);
    expect(tier.promotedCount()).toBe(1);
    v.agUid[0] = 1200;
    v.agX[0] = 42;
    v.ctrl[0] = 1;
    tier.step(DT, [player(1, 0, 0)], v, 0, 0);
    expect(tier.promotedCount()).toBe(0);
    expect(v.agX[0]).toBe(42);
    expect(v.ctrl[0]).toBe(1);
  });

  it('steps 400 promoted agents for 300 substeps quickly', () => {
    const v = makeViews(512);
    for (let i = 0; i < 400; i++) place(v, i, 20000 + i, i % 3 === 0 ? KIND_ZOMBIE : KIND_HUMAN, 20 + (i % 20) * 3, Math.floor(i / 20) * 3);
    const tier = createNearTier();
    const t0 = Date.now();
    for (let i = 0; i < 300; i++) tier.step(DT, [player(1, 0, 0, 3.4, 'jog')], v, 0, 0);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(tier.promotedCount()).toBe(400);
  });
});

describe('near tier citronella', () => {
  const R_TILES = 6;
  const CX = 100, CZ = 100; // field centre, scene metres
  function scenario(withField: boolean) {
    const v = makeViews(32) as KernelViews & { repel: Uint8Array };
    v.repel = new Uint8Array(2048 * 2048);
    if (withField) {
      for (let ty = 0; ty < 2048; ty++) {
        if (Math.abs(ty - CZ / 2) > R_TILES + 1) continue;
        for (let tx = 0; tx < 2048; tx++) {
          if (Math.abs(tx - CX / 2) > R_TILES + 1) continue;
          if (Math.hypot(tx + 0.5 - CX / 2, ty + 0.5 - CZ / 2) <= R_TILES) v.repel[ty * 2048 + tx] = 255;
        }
      }
    }
    for (let i = 0; i < 8; i++) place(v, i, 6000 + i, KIND_ZOMBIE, CX + 20 + (i % 3), CZ + (i - 4) * 1.5, ST_SHAMBLE);
    return v;
  }
  function minDist(v: KernelViews): number {
    let m = Infinity;
    for (let i = 0; i < 8; i++) m = Math.min(m, Math.hypot(v.agX[i] * 2 - CX, v.agY[i] * 2 - CZ));
    return m;
  }
  it('Hatless stop at the rim of a repel field; without it they reach the player', () => {
    const p = player(1, CX, CZ, 5.4, 'sprint'); // loud, so they come
    const free: NearEnv = { boxes: [], tileBlocked: () => false };
    const v = scenario(true);
    const tier = createNearTier();
    let snaps = tier.step(0, [p], v, 0, 0, free);
    let worst = Infinity;
    for (let i = 0; i < Math.round(60 / DT); i++) { tier.step(DT, [p], v, 0, 0, free); worst = Math.min(worst, minDist(v)); }
    void snaps;
    expect(worst).toBeGreaterThanOrEqual(R_TILES * 2 - 1.5);

    const v2 = scenario(false);
    const tier2 = createNearTier();
    let best = Infinity;
    tier2.step(0, [p], v2, 0, 0, free);
    for (let i = 0; i < Math.round(60 / DT); i++) { tier2.step(DT, [p], v2, 0, 0, free); best = Math.min(best, minDist(v2)); }
    expect(best).toBeLessThan(3);
  });
});

describe('near tier bites', () => {
  const free = (onBite?: NearEnv['onBite']): NearEnv => ({ boxes: [], tileBlocked: () => false, onBite });

  it('a Hatless next to a player bites once per cooldown; no hook means no bites', () => {
    const v = makeViews();
    place(v, 0, 5001, KIND_ZOMBIE, 0.5, 0, ST_SHAMBLE);
    const bites: number[] = [];
    const tier = createNearTier();
    const p = player(1, 0, 0);
    run(tier, 1.0, [p], v, free((uid) => bites.push(uid)));
    expect(bites).toEqual([5001]);
    run(tier, 1.0, [p], v, free((uid) => bites.push(uid)));
    expect(bites).toEqual([5001, 5001]);

    const v2 = makeViews();
    place(v2, 0, 5002, KIND_ZOMBIE, 0.5, 0, ST_SHAMBLE);
    expect(() => run(createNearTier(), 2, [player(1, 0, 0)], v2, free())).not.toThrow();
  });

  it('does not bite a player in a vehicle', () => {
    const v = makeViews();
    place(v, 0, 5003, KIND_ZOMBIE, 0.5, 0, ST_SHAMBLE);
    const p = player(1, 0, 0);
    p.inVehicle = 3;
    let n = 0;
    run(createNearTier(), 1.5, [p], v, free(() => n++));
    expect(n).toBe(0);
  });
});

describe('near tier society members (E12.6)', () => {
  function withSociety(v: KernelViews, n = 64): KernelViews {
    const w = v as unknown as Record<string, unknown>;
    w.agSocial = new Uint8Array(n);
    w.agGroup = new Uint16Array(n).fill(0xffff);
    w.order = new Uint8Array(n);
    w.orders = new Uint8Array(64 * 16);
    return v;
  }

  it('never promotes a member without an order, demotes one that was ctrl 1, and keeps one with an order', () => {
    const v = withSociety(makeViews());
    place(v, 0, 3001, KIND_HUMAN, 50, 0);
    place(v, 1, 3002, KIND_HUMAN, 60, 0);
    for (const i of [0, 1]) { v.agSocial[i] = 2; v.agGroup[i] = 0; }
    // Member 1 has an active order (slot 1, status byte 2 = 1).
    v.order[1] = 1;
    v.orders[2] = 1;
    const tier = createNearTier();
    run(tier, 1, [player(1, 0, 0)], v);
    expect(v.ctrl[0]).toBe(0);
    expect(v.ctrl[1]).toBe(1);
    // An unaffiliated agent still gets promoted; a promoted member that lost its order is handed back.
    place(v, 2, 3003, KIND_HUMAN, 70, 0);
    v.order[1] = 0;
    run(tier, 1, [player(1, 0, 0)], v);
    expect(v.ctrl[2]).toBe(1);
    expect(v.ctrl[1]).toBe(0);
  });

  it('keepNear keeps an idle member promoted', () => {
    const v = withSociety(makeViews());
    place(v, 0, 3101, KIND_HUMAN, 50, 0);
    v.agSocial[0] = 2; v.agGroup[0] = 0;
    const tier = createNearTier();
    run(tier, 1, [player(1, 0, 0)], v, { boxes: [], tileBlocked: () => false, keepNear: (u) => u === 3101 });
    expect(v.ctrl[0]).toBe(1);
  });
});

describe('near tier knockback', () => {
  function promotedZombie(uid: number, x: number, z: number, p: PlayerState, env?: NearEnv) {
    const v = makeViews();
    place(v, 0, uid, KIND_ZOMBIE, x, z);
    const tier = createNearTier();
    tier.step(0, [p], v, 0, 0, env);
    return { v, tier };
  }

  it('moves a knocked zombie further along +x than an unknocked one over 0.3 s', () => {
    const far = player(1, 50, 10);
    const a = promotedZombie(4101, 50, 0, far);
    const b = promotedZombie(4101, 50, 0, far);
    expect(a.tier.knock(4101, 6, 0, 0.5)).toBe(true);
    const knocked = run(a.tier, 0.3, [far], a.v).find((s) => s.uid === 4101)!;
    const idle = run(b.tier, 0.3, [far], b.v).find((s) => s.uid === 4101)!;
    expect(knocked.x - idle.x).toBeGreaterThan(0.3);
  });

  it('stops steering for the stagger time (no bite inside the pause) and the knock decays to rest', () => {
    // Zombie 0.7 m from the player: it bites if not paused; the player stays inside its hearing stop distance.
    let bites = 0;
    const env: NearEnv = { boxes: [], tileBlocked: () => false, onBite: () => { bites++; } };
    const p = player(1, 50.5, 0.5);
    const { v, tier } = promotedZombie(4102, 50, 0, p, env);
    expect(tier.knock(4102, 6, 0, 0.5)).toBe(true);
    run(tier, 0.4, [p], v, env);
    expect(bites).toBe(0);
    const at2 = run(tier, 1.6, [p], v, env).find((s) => s.uid === 4102)!;
    const at25 = run(tier, 0.5, [p], v, env).find((s) => s.uid === 4102)!;
    expect(at25.x).toBeCloseTo(at2.x, 6);
  });

  it('returns false for a uid that is not promoted', () => {
    const { tier } = promotedZombie(4103, 50, 0, player(1, 50, 10));
    expect(tier.knock(999999, 1, 0, 0.5)).toBe(false);
  });

  it('does not push a knocked zombie through a blocking box', () => {
    const box = { minX: 51, maxX: 53, minZ: -5, maxZ: 5, minY: 0, maxY: 3 } as unknown as Box;
    const env: NearEnv = { boxes: [box], tileBlocked: () => false };
    const p = player(1, 50, 10);
    const { v, tier } = promotedZombie(4104, 50, 0, p, env);
    expect(tier.knock(4104, 12, 0, 0.5)).toBe(true);
    const s = run(tier, 1, [p], v, env).find((sn) => sn.uid === 4104)!;
    expect(s.x).toBeGreaterThan(50.3);
    expect(s.x).toBeLessThan(51);
  });
});
