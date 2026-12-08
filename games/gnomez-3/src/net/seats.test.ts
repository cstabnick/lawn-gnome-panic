import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import type { Lot, MacroWorld } from '../world/types';
import { Cell } from '../world/types';
import { planBuilding } from '../world/interiors/planner';
import { resetSearched, roomKindAt } from '../game/search';
import { createVehicleStore, makeVehicle } from '../game/vehicles';
import { playerSlot } from '../game/playerAgent';
import type { SeatEnv } from './api';
import type { PoseWire } from './protocol';
import { createSeatRuntime } from './seats';
import { resolveById, resolveMove } from '../combat/resolve';

// The kernel-bound parts of spawn (a real kernel takes ~minutes) are faked: the agent is written into the fake views.
const h = vi.hoisted(() => ({ spawned: [] as number[], strikeHits: null as null | unknown[] }));
// strike() is a foundation stub until the combat worker lands; a test can set h.strikeHits to fake the targets it hits.
vi.mock('../game/combat', async (orig) => {
  const real = await orig<typeof import('../game/combat')>();
  return {
    ...real,
    strike: (...args: Parameters<typeof real.strike>) => (h.strikeHits ? (h.strikeHits as ReturnType<typeof real.strike>) : real.strike(...args)),
  };
});
vi.mock('../game/spawn', async (orig) => {
  const real = await orig<typeof import('../game/spawn')>();
  return {
    ...real,
    freshSpawnTile: () => ({ tileX: 300 + h.spawned.length * 10, tileY: 300 }),
    spawnFresh: (ctx: { views: KernelViews }, tileX: number, tileY: number) => {
      const v = ctx.views;
      const slot = 5 + h.spawned.length;
      const uid = 500 + h.spawned.length;
      h.spawned.push(uid);
      v.agUid[slot] = uid; v.agKind[slot] = 1; v.agHp[slot] = 100; v.agX[slot] = tileX + 0.5; v.agY[slot] = tileY + 0.5;
      v.agHunger[slot] = 100; v.agThirst[slot] = 100; v.ctrl[slot] = 0; v.folk[slot] = 0;
      return uid;
    },
  };
});

const N = 32;
const PLANE = 2048 * 2048;
const OX = 1000, OY = 1000;

function makeViews(): KernelViews {
  return {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agSubkind: new Uint8Array(N),
    agX: new Float32Array(N), agY: new Float32Array(N), agVx: new Float32Array(N), agVy: new Float32Array(N),
    agTargetX: new Uint16Array(N), agTargetY: new Uint16Array(N),
    agHp: new Uint8Array(N), agHunger: new Uint8Array(N), agThirst: new Uint8Array(N), agEnergy: new Uint8Array(N),
    agInfection: new Uint8Array(N), ctrl: new Uint8Array(N), folk: new Uint8Array(N), serum: new Uint8Array(N), rank: new Uint8Array(N),
    agSocial: new Uint8Array(N), agGroup: new Uint16Array(N),
    agInvFood: new Uint8Array(N), agInvWater: new Uint8Array(N), agInvGear: new Uint8Array(N), agInvMeds: new Uint8Array(N), agInvMats: new Uint8Array(N),
    tile: new Uint8Array(PLANE), scent: new Uint8Array(PLANE),
    lootFood: new Uint8Array(PLANE), lootWater: new Uint8Array(PLANE), lootGear: new Uint8Array(PLANE),
    body: new Uint8Array(16 * 262144),
  } as unknown as KernelViews;
}

// Window-local lot; world tiles are local + origin.
const lot: Lot = { id: 7, x: 100, y: 100, w: 14, h: 12, zone: 'res', door: 0, seed: 4242 };

function floorTile(l: Lot): { tx: number; ty: number } {
  const plan = planBuilding(l);
  const pw = plan.w * 4;
  for (let cy = 0; cy < plan.h * 4; cy++) {
    for (let cx = 0; cx < pw; cx++) {
      if (plan.cells[cy * pw + cx] !== Cell.Floor) continue;
      const tx = l.x + Math.floor(cx / 4), ty = l.y + Math.floor(cy / 4);
      if (roomKindAt(l, tx, ty)) return { tx, ty };
    }
  }
  throw new Error('no floor tile');
}

function fixture() {
  const views = makeViews();
  h.spawned.length = 0;
  const kernel = { activeAgents: N, setSerum: vi.fn(), placeRepel: vi.fn(), importAgents: vi.fn(), takeUid: vi.fn() };
  const vehicles = createVehicleStore();
  const env = {
    world: {} as MacroWorld, seed: 1, views: () => views, kernel: () => kernel as never, origin: () => ({ x: OX, y: OY }),
    tick: () => 100, boxes: () => [], tileBlocked: () => false, vehicles,
    spawnCtx: () => ({ views, kernel, world: {} as MacroWorld, originX: OX, originY: OY, activeAgents: N, tick: 100 }),
    lots: () => [lot],
  } as unknown as SeatEnv;
  return { views, env, kernel, vehicles, rt: createSeatRuntime(env) };
}

/** World pose standing at window-local tile (tx, ty) centre. */
function poseAt(tx: number, ty: number, extra: Partial<PoseWire> = {}): PoseWire {
  return { x: (OX + tx + 0.5) * 2, y: 0, z: (OY + ty + 0.5) * 2, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 1, veh: -1, loadKg: 0, ...extra };
}

beforeEach(() => resetSearched());

describe('setPose', () => {
  it('converts world metres to scene metres and decodes the stance', () => {
    const { rt } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    expect(rt.setPose(2, poseAt(300, 300, { stance: 2, yaw: 1, speed: 4, loadKg: 3 }), 1000)).toBe(true);
    expect(seat.state.pos.x).toBeCloseTo(601);
    expect(seat.state.pos.z).toBeCloseTo(601);
    expect(seat.state.stance).toBe('sprint');
    expect(seat.state.yaw).toBe(1);
    expect(seat.state.loadKg).toBe(3);
    expect(seat.lastPoseAt).toBe(1000);
  });

  it('rejects a pose outside the window, a teleport, and accepts tp: 1', () => {
    const { rt } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    expect(rt.setPose(2, poseAt(300, 300), 1000)).toBe(true);
    expect(rt.setPose(2, poseAt(3, 300), 1100)).toBe(false);
    expect(rt.setPose(2, poseAt(2100, 300), 1100)).toBe(false);
    expect(rt.setPose(2, poseAt(500, 300), 1100)).toBe(false); // 400 m in 0.1 s
    expect(seat.state.pos.x).toBeCloseTo(601);
    expect(rt.setPose(2, poseAt(310, 300), 2000)).toBe(true); // 20 m in 1 s
    expect(rt.setPose(2, poseAt(500, 300, { tp: 1 }), 2100)).toBe(true);
    expect(seat.state.pos.x).toBeCloseTo(1001);
    expect(rt.setPose(99, poseAt(300, 300))).toBe(false);
  });

  it('stores inVehicle -1 for a vehicle the seat does not drive', () => {
    const { rt, vehicles } = fixture();
    vehicles.add(makeVehicle(9, 'golf-cart', 600, 600, 0));
    const seat = rt.addSeat(2, 'Ann');
    rt.setPose(2, poseAt(300, 300, { veh: 9 }), 1000);
    expect(seat.state.inVehicle).toBe(-1);
  });
});

describe('spawn', () => {
  it('fresh spawn binds an agent at the returned world position and refuses a second life', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    const r = rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    expect(r.ok).toBe(true);
    expect(seat.alive).toBe(true);
    expect(seat.uid).toBe(500);
    const slot = playerSlot(views, 500);
    expect(views.ctrl[slot]).toBe(2);
    expect(r.spawn?.uid).toBe(500);
    expect(r.spawn?.wx).toBeCloseTo((OX + 300.5) * 2);
    expect(r.spawn?.wz).toBeCloseTo((OY + 300.5) * 2);
    expect(seat.state.pos.x).toBeCloseTo(601);
    rt.frame(0.016, 1000);
    expect(views.agX[slot]).toBeCloseTo(300.5);
    expect(rt.nearPlayers()).toEqual([seat.state]);
    expect(rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' }).ok).toBe(false);
  });

  it('take over binds the nearest living gnome', () => {
    const { rt, views } = fixture();
    views.agUid[3] = 77; views.agKind[3] = 1; views.agHp[3] = 90; views.agX[3] = 310; views.agY[3] = 300;
    const seat = rt.addSeat(2, 'Ann');
    rt.setPose(2, poseAt(300, 300), 1000);
    const r = rt.act(2, { k: 'spawn', kind: 'takeover', difficulty: 'normal' });
    expect(r.ok).toBe(true);
    expect(seat.uid).toBe(77);
    expect(views.ctrl[3]).toBe(2);
  });
});

describe('actions', () => {
  it('attack kills a weak adjacent Hatless', () => {
    const { rt, views } = fixture();
    rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const seat = rt.seats().get(2)!;
    views.agUid[20] = 900; views.agKind[20] = 2; views.agHp[20] = 5; views.agX[20] = seat.state.pos.x / 2; views.agY[20] = seat.state.pos.z / 2 + 0.5; // 1 m ahead (+z)
    let killed = false;
    for (let i = 0; i < 40 && !killed; i++) {
      rt.frame(0.016, 10_000 + i * 1000);
      const r = rt.act(2, { k: 'attack', weapon: 'fist', attachments: [], move: 'jab', step: 0, rare: false, finisher: false });
      expect(r.ok).toBe(true);
      killed = r.attack!.killed;
      if (killed) expect(r.attack!.targetKind).toBe(2);
    }
    expect(killed).toBe(true);
    expect(views.agHp[20]).toBe(0);
    expect(rt.takeEvents(2).some((e) => e.k === 'audio' && e.name === 'hit')).toBe(true);
  });

  it('search finds loot at a room tile and refuses far away or a second time', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const t = floorTile(lot);
    views.lootFood[t.ty * 2048 + t.tx] = 2;
    rt.setPose(2, poseAt(t.tx, t.ty, { tp: 1 }), 5000);
    const far = rt.act(2, { k: 'search', tx: OX + t.tx + 20, ty: OY + t.ty, room: 'kitchen' });
    expect(far.ok).toBe(false);
    const r = rt.act(2, { k: 'search', tx: OX + t.tx, ty: OY + t.ty, room: null });
    expect(r.ok).toBe(true);
    expect(r.found?.food).toBeGreaterThanOrEqual(2);
    expect(views.agInvFood[playerSlot(views, seat.uid)]).toBeGreaterThanOrEqual(2);
    expect(rt.act(2, { k: 'search', tx: OX + t.tx, ty: OY + t.ty, room: null }).ok).toBe(false);
  });

  it('use eats food from the kernel plane', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const slot = playerSlot(views, seat.uid);
    views.agInvFood[slot] = 1; views.agHunger[slot] = 10;
    const r = rt.act(2, { k: 'use', item: 'food' });
    expect(r.ok).toBe(true);
    expect(views.agHunger[slot]).toBeGreaterThan(10);
    expect(views.agInvFood[slot]).toBe(0);
    expect(rt.act(2, { k: 'use', item: 'food' }).ok).toBe(false);
    expect(rt.you(2)?.needs.hunger).toBeGreaterThan(10);
  });

  it('you() carries the guest body planes (16 values) for a spawned gnome', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const slot = playerSlot(views, seat.uid);
    const body = rt.you(2)?.body;
    expect(body).toHaveLength(16);
    expect(slot).toBeGreaterThanOrEqual(0);
  });

  it('board and exit a vehicle', () => {
    const { rt, vehicles } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const v = makeVehicle(9, 'golf-cart', seat.state.pos.x + 2, seat.state.pos.z, 0);
    vehicles.add(v);
    const r = rt.act(2, { k: 'board', id: 9 });
    expect(r.ok).toBe(true);
    expect(r.mounted?.id).toBe(9);
    expect(v.driver).toBe(seat.uid);
    expect(seat.state.inVehicle).toBe(9);
    expect(rt.act(2, { k: 'exit' }).ok).toBe(true);
    expect(v.driver).toBe(-1);
    expect(seat.state.inVehicle).toBe(-1);
    expect(rt.act(2, { k: 'board', id: 404 }).ok).toBe(false);
  });
});

describe('weapon attacks and crafting', () => {
  const swing = (weapon: string) => ({
    k: 'attack' as const, weapon: weapon as 'fist', attachments: [], move: 'jab', step: 0, rare: false, finisher: false,
  });
  const spawn = { k: 'spawn' as const, kind: 'fresh' as const, difficulty: 'normal' as const };

  it('an unknown weapon falls back to fist', () => {
    const { rt, env } = fixture();
    rt.addSeat(2, 'Ann');
    rt.act(2, spawn);
    rt.frame(0.016, 10_000);
    env.onStrike = vi.fn();
    const r = rt.act(2, swing('bogus'));
    expect(r.ok).toBe(true);
    const fist = resolveMove(resolveById('fist', []), { move: 'jab', step: 0, rare: false, finisher: false });
    const [seatArg, move] = (env.onStrike as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(seatArg).toBeDefined();
    expect(move.move.id).toBe('jab');
    expect(move.damage).toBe(fist.damage);
  });

  it('refuses a swing before the cooldown with Too soon', () => {
    const { rt } = fixture();
    rt.addSeat(2, 'Ann');
    rt.act(2, spawn);
    rt.frame(0.016, 10_000);
    expect(rt.act(2, swing('fist')).message).not.toBe('Too soon');
    const r = rt.act(2, swing('fist'));
    expect(r.ok).toBe(true);
    expect(r.message).toBe('Too soon');
    expect(r.attack?.hits).toEqual([]);
  });

  it('a hit calls env.knock and env.onStrike and reports every target', () => {
    const { rt, env } = fixture();
    rt.addSeat(2, 'Ann');
    rt.act(2, spawn);
    rt.frame(0.016, 10_000);
    const hit = { uid: 900, slot: 20, kind: 2, folk: 0, distM: 1, sub: 0, hit: true, killed: true, dirX: 0, dirZ: 1, knockMps: 3, staggerS: 0.5 };
    h.strikeHits = [hit];
    env.knock = vi.fn();
    env.onStrike = vi.fn();
    let r;
    try { r = rt.act(2, swing('fist')); } finally { h.strikeHits = null; }
    expect(env.knock).toHaveBeenCalledWith(900, 0, 3, 0.5);
    expect(env.onStrike).toHaveBeenCalledTimes(1);
    expect(r.attack?.killed).toBe(true);
    expect(r.attack?.targetKind).toBe(2);
    expect(r.attack?.hits?.[0].uid).toBe(900);
    expect(r.message).toBe('Put down');
  });

  it('spend takes the cost or fails without taking anything', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, spawn);
    const slot = playerSlot(views, seat.uid);
    views.agInvMats[slot] = 3;
    views.agInvGear[slot] = 1;
    expect(rt.act(2, { k: 'spend', mats: 2, gear: 1 }).ok).toBe(true);
    expect(views.agInvMats[slot]).toBe(1);
    expect(views.agInvGear[slot]).toBe(0);
    const short = rt.act(2, { k: 'spend', mats: 5, gear: 0 });
    expect(short.ok).toBe(false);
    expect(short.message).toBe('Not enough scrap or gear.');
    expect(views.agInvMats[slot]).toBe(1);
    expect(rt.act(2, { k: 'spend', mats: -1, gear: 0 }).message).toBe('Bad cost.');
  });
});

describe('death, bites, window changes', () => {
  it('death produces a died event and a Hatless-or-corpse, and frees the seat', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const uid = seat.uid;
    const slot = playerSlot(views, uid);
    views.agHp[slot] = 0;
    rt.frame(0.016, 1000);
    expect(seat.alive).toBe(false);
    expect(seat.uid).toBe(-1);
    expect(views.ctrl[slot]).toBe(0);
    expect([0, 2]).toContain(views.agKind[slot]); // a corpse, or risen as a Hatless
    const ev = rt.takeEvents(2).find((e) => e.k === 'died');
    expect(ev && ev.k === 'died' && ev.rec.uid).toBe(uid);
    expect(ev && ev.k === 'died' && ev.risen).toBe(views.agKind[slot] === 2);
    expect(rt.takeEvents(2)).toEqual([]);
    expect(rt.nearPlayers()).toEqual([]);
  });

  it('removeSeat kills the living agent', () => {
    const { rt, views } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const slot = playerSlot(views, seat.uid);
    rt.removeSeat(2);
    expect(views.agKind[slot]).toBe(0);
    expect(views.agHp[slot]).toBe(0);
    expect(rt.seats().size).toBe(0);
  });

  it('detach and attach round trip re-binds by uid; a lost gnome gets a say event', () => {
    const { rt, views, env } = fixture();
    rt.addSeat(2, 'Ann');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    const uid = rt.seats().get(2)!.uid;
    const slot = playerSlot(views, uid);
    const parcel = rt.detach(2)!;
    expect(views.ctrl[slot]).toBe(0);
    expect(parcel.uid).toBe(uid);
    expect(parcel.pose.x).toBeCloseTo((OX + 300.5) * 2);
    expect(rt.seats().size).toBe(0);
    const other = createSeatRuntime(env);
    const seat = other.attach(parcel);
    expect(seat.alive).toBe(true);
    expect(seat.uid).toBe(uid);
    expect(views.ctrl[slot]).toBe(2);
    const gone = other.attach({ ...parcel, netId: 3, uid: 12345, body: undefined });
    expect(gone.alive).toBe(false);
    expect(gone.uid).toBe(-1);
    const lostEvents = other.takeEvents(3);
    expect(lostEvents.some((e) => e.k === 'say')).toBe(true);
    const died = lostEvents.find((e) => e.k === 'died');
    expect(died).toMatchObject({ k: 'died', risen: false, rec: { uid: 12345, cause: 'lost in the crossing', spawn: 'fresh', folk: 0, rank: 0 } });
    // The gnome stayed behind in another kernel but its body state was kept: a new body takes over at the same spot.
    const body = { hp: 77, hunger: 55, thirst: 44, energy: 33, infection: 0, serum: 0, food: 3, water: 2, gear: 1, meds: 0, mats: 4 };
    const moved = other.attach({ ...parcel, netId: 4, uid: 54321, body });
    expect(moved.alive).toBe(true);
    expect(moved.uid).not.toBe(54321);
    const ns = playerSlot(views, moved.uid);
    expect(views.agHp[ns]).toBe(77);
    expect(views.agInvMats[ns]).toBe(4);
    expect(views.ctrl[ns]).toBe(2);
  });

  it('onBite routes to the seat that owns the state', () => {
    const { rt, views } = fixture();
    rt.addSeat(2, 'Ann'); rt.addSeat(3, 'Bo');
    rt.act(2, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    rt.act(3, { k: 'spawn', kind: 'fresh', difficulty: 'normal' });
    views.agUid[20] = 900; views.agKind[20] = 2; views.agHp[20] = 50;
    const b = rt.seats().get(3)!;
    const a = rt.seats().get(2)!;
    rt.onBite(900, b.state);
    expect(views.agHp[playerSlot(views, b.uid)]).toBeLessThan(100); // a bite of 10 on a random body part (head x1.6, limbs x0.7)
    expect(views.agHp[playerSlot(views, a.uid)]).toBe(100);
    expect(rt.takeEvents(3).some((e) => e.k === 'bite')).toBe(true);
    expect(rt.takeEvents(2).some((e) => e.k === 'bite')).toBe(false);
  });

  it('rebase moves seat states', () => {
    const { rt } = fixture();
    const seat = rt.addSeat(2, 'Ann');
    rt.setPose(2, poseAt(300, 300), 1000);
    rt.rebase(-20, 10);
    expect(seat.state.pos.x).toBeCloseTo(581);
    expect(seat.state.pos.z).toBeCloseTo(611);
  });

  it('expired lists only seats with a life and an old pose (a loading guest has none yet)', () => {
    const { rt } = fixture();
    const t0 = performance.now();
    const ann = rt.addSeat(2, 'Ann');
    const bo = rt.addSeat(3, 'Bo');
    rt.addSeat(4, 'Cy'); // never gets a life: never expires
    ann.alive = true; bo.alive = true;
    rt.setPose(3, poseAt(300, 300), t0 + 30_000);
    expect(rt.expired(t0 + 5000)).toEqual([]);
    expect(rt.expired(t0 + 25_000)).toEqual([2]);
    expect(rt.expired(t0 + 55_000).sort()).toEqual([2, 3]);
  });
});
