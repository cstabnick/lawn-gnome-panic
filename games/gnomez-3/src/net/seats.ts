// E11.4a: remote players of one window (SeatRuntime in net/api.ts). Reproduces, per seat, what play/main3d.ts does for the
// local player (spawn, pose -> kernel agent, search, fight, use, drink, board, death), with the same game modules.
// Scene space is window-local metres; the wire is WORLD metres (wx = scene x + 2 * origin.x).
import type { KernelViews } from '../sim/kernelStream';
import { applyBite, strike, type StrikeHit } from '../game/combat';
import { resolveById, resolveMove } from '../combat/resolve';
import { ATTACHMENT_IDS, WEAPON_IDS, type AttachmentId, type WeaponId } from '../combat/types';
import { createDeathWatch, riseAsHatless, type DeathInfo, type DeathWatch } from '../game/death';
import type { LifeRecord, SpawnWay } from '../game/chronicle';
import {
  add, count, createInventory, drinkFromWater, ITEM_INFO, remove, tickCarried, use as useItem, weightKg,
  type Inventory, type ItemId, type UseCtx,
} from '../game/inventory';
import { dismount, interact, MOUNT_RANGE_M, seatWorld } from '../game/mount';
import { bindPlayer, playerSlot, readNeeds, unbindPlayer, writePlayer } from '../game/playerAgent';
import { findSearchSpot, markSearched, searchAt } from '../game/search';
import { freshSpawnTile, gnomeName, listTakeOverCandidates, spawnFresh, takeOver } from '../game/spawn';
import { readBody } from '../game/body';
import { newPlayer, type PlayerState } from '../game/types';
import { VEHICLE_SPECS, type Vehicle } from '../game/vehicles';
import { KIND_HUMAN } from '../world/stream/types';
import { T } from '../world/tiles';
import type { AudioEventKind } from '../audio/types';
import type { Seat, SeatEnv, SeatParcel, SeatRuntime } from './api';
import { vehicleFromWire, vehicleToWire } from './codec';
import { NETCFG, type Action, type ActionResult, type EventWire, type HitWire, type PoseWire, type StanceCode, type YouWire } from './protocol';

const TILE_M = 2;
/** A pose must land inside tiles [EDGE, WINDOW - EDGE) of the window. */
const EDGE = 8;
const WINDOW_TILES = 2048;
const MIN_ELAPSED_S = 0.1;
const SEARCH_REACH_TILES = 3;
const BOARD_RANGE_M = 4;
/** After a spawn or an exit the seat jumps; speed checks are off for this long. */
const SPAWN_POSE_GRACE_MS = 100_000;
const JUMP_GRACE_MS = 1500;
const MAX_EVENTS = 64;
/** A fresh repel stamp decays by 1 every 8 kernel ticks (same as main3d). */
const FIELD_BURN_TICKS = 255 * 8;
const ITEM_IDS = Object.keys(ITEM_INFO) as ItemId[];

const STANCES = ['walk', 'jog', 'sprint', 'crouch'] as const;
function stanceToCode(s: PlayerState['stance']): StanceCode { return Math.max(0, STANCES.indexOf(s)) as StanceCode; }

interface Rec {
  seat: Seat;
  /** performance-clock seconds before which the next attack is refused ('Too soon'). */
  nextAttackS: number;
  death: DeathWatch;
  events: EventWire[];
  /** Last accepted pose, WORLD metres (null until the first). */
  pose: PoseWire | null;
  bornTick: number;
  way: SpawnWay;
  searched: number;
  putDown: number;
  lastInfected: boolean;
  /** Speed checks are skipped until this clock time. */
  jumpOkUntil: number;
}

export function createSeatRuntime(env: SeatEnv): SeatRuntime {
  const recs = new Map<number, Rec>();
  const seatMap = new Map<number, Seat>();
  let clock = performance.now();
  let spawns = 0;

  const stamp = (n?: number): number => { clock = n ?? performance.now(); return clock; };

  const push = (r: Rec, e: EventWire): void => {
    r.events.push(e);
    if (r.events.length > MAX_EVENTS) r.events.splice(0, r.events.length - MAX_EVENTS);
  };
  const audio = (r: Rec, name: AudioEventKind): void => push(r, { k: 'audio', name });

  const newRec = (netId: number, name: string): Rec => {
    const seat: Seat = { netId, name, uid: -1, state: newPlayer(-1, 0, 0, 0), inv: createInventory(), alive: false, lastPoseAt: performance.now() };
    const r: Rec = {
      seat, nextAttackS: 0, death: createDeathWatch(), events: [], pose: null,
      bornTick: 0, way: 'fresh', searched: 0, putDown: 0, lastInfected: false, jumpOkUntil: -Infinity,
    };
    recs.set(netId, r);
    seatMap.set(netId, seat);
    return r;
  };

  const ctxOf = (s: Seat): { views: KernelViews; uid: number } => ({ views: env.views(), uid: s.uid });
  const useCtx = (s: Seat): UseCtx => ({
    views: env.views(), kernel: env.kernel(), uid: s.uid, tileX: Math.floor(s.state.pos.x / TILE_M), tileY: Math.floor(s.state.pos.z / TILE_M),
  });

  const worldPose = (s: PlayerState): PoseWire => {
    const o = env.origin();
    return {
      x: s.pos.x + TILE_M * o.x, y: s.pos.y, z: s.pos.z + TILE_M * o.y, yaw: s.yaw, vx: s.vel.x, vz: s.vel.z,
      speed: s.speed, stance: stanceToCode(s.stance), veh: s.inVehicle, loadKg: s.loadKg,
    };
  };

  const releaseVehicle = (r: Rec): void => {
    const id = r.seat.state.inVehicle;
    if (id < 0) return;
    const v = env.vehicles.get(id);
    if (v && v.driver === r.seat.uid) { v.driver = -1; v.speed = 0; }
    r.seat.state.inVehicle = -1;
  };

  const waterNear = (s: PlayerState): boolean => {
    const views = env.views();
    const cx = Math.floor(s.pos.x / TILE_M), cy = Math.floor(s.pos.z / TILE_M);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx, ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= WINDOW_TILES || ty >= WINDOW_TILES) continue;
        if (views.tile[ty * WINDOW_TILES + tx] === T.WATER) return true;
      }
    }
    return false;
  };

  const setStateFromPose = (s: PlayerState, p: PoseWire, o: { x: number; y: number }): void => {
    s.pos.x = p.x - TILE_M * o.x; s.pos.y = p.y; s.pos.z = p.z - TILE_M * o.y;
    s.vel.x = p.vx; s.vel.y = 0; s.vel.z = p.vz;
    s.yaw = p.yaw;
    s.stance = STANCES[p.stance] ?? 'jog';
    s.speed = p.speed;
    s.loadKg = p.loadKg;
  };

  const die = (r: Rec, info: DeathInfo): void => {
    const views = env.views();
    const s = r.seat;
    const uid = s.uid;
    const tick = env.tick();
    const slot = playerSlot(views, uid);
    const rec: LifeRecord = {
      uid, name: gnomeName(uid), bornTick: r.bornTick, diedTick: tick, cause: info.cause, folk: 0,
      rank: slot >= 0 ? views.rank[slot] : 0, notes: [], spawn: r.way,
      stats: { searched: r.searched, putDown: r.putDown, daysLived: Math.max(0, Math.floor((tick - r.bornTick) / 1440)) },
    };
    releaseVehicle(r);
    const wasInfected = r.lastInfected;
    // The kernel does not turn a hp 0 gnome into a corpse by itself: do it here (as main3d does).
    if (slot >= 0 && views.agKind[slot] === KIND_HUMAN) { views.agHp[slot] = 0; views.agKind[slot] = 0; }
    unbindPlayer(views, uid);
    const risen = riseAsHatless(views, uid, wasInfected);
    push(r, { k: 'died', rec, risen });
    s.alive = false;
    s.uid = -1;
    s.state.uid = -1;
    r.death.reset();
  };

  /** A gnome lost in a window crossing: a death record like any other, so the guest's death screen shows. */
  const lostGnome = (r: Rec, uid: number): void => {
    const tick = env.tick();
    const rec: LifeRecord = {
      uid, name: gnomeName(uid), bornTick: r.bornTick > 0 ? r.bornTick : tick, diedTick: tick, cause: 'lost in the crossing', folk: 0,
      rank: 0, notes: [], spawn: 'fresh', stats: { searched: 0, putDown: 0, daysLived: 0 },
    };
    push(r, { k: 'say', text: 'You lost your gnome in the crossing. Choose another life.' });
    push(r, { k: 'died', rec, risen: false });
    r.seat.alive = false;
  };

  const fail = (message: string): ActionResult => ({ ok: false, message });

  const doSpawn = (r: Rec, a: Extract<Action, { k: 'spawn' }>): ActionResult => {
    const s = r.seat;
    if (s.alive) return fail('You already have a life.');
    const ctx = env.spawnCtx();
    const views = ctx.views;
    const tx = Math.floor(s.state.pos.x / TILE_M), ty = Math.floor(s.state.pos.z / TILE_M);
    const takeNearest = (): number => {
      for (const cand of listTakeOverCandidates(ctx, tx, ty)) {
        try { takeOver(views, cand.uid); return cand.uid; } catch { /* try the next */ }
      }
      return -1;
    };
    let uid = -1;
    let way: SpawnWay = a.kind === 'fresh' ? 'fresh' : 'takeover';
    if (a.kind === 'fresh') {
      const t = freshSpawnTile(ctx, a.difficulty, spawns++ + s.netId);
      if (t) uid = spawnFresh(ctx, t.tileX, t.tileY, a.difficulty);
    } else uid = takeNearest();
    if (uid < 0 && a.kind !== 'takeover') { uid = takeNearest(); way = 'takeover'; }
    if (uid < 0) return fail('No gnome could be found. Choose again.');
    const slot = playerSlot(views, uid);
    if (slot < 0) return fail('The gnome has no slot.');
    // Keep the PlayerState object: near.step holds on to it.
    const keepY = s.state.pos.y;
    Object.assign(s.state, newPlayer(uid, views.agX[slot] * TILE_M, views.agY[slot] * TILE_M, 0));
    s.state.pos.y = keepY;
    try { bindPlayer(views, uid); } catch { return fail('The gnome could not be taken.'); }
    s.inv = createInventory();
    s.uid = uid;
    s.alive = true;
    r.death.reset();
    r.nextAttackS = 0;
    r.bornTick = env.tick();
    r.way = way;
    r.searched = 0; r.putDown = 0; r.lastInfected = false;
    r.pose = worldPose(s.state);
    // A guest that has just spawned first walks its own streamer window to the spot (seconds on a slow device) before it sends a pose: do not time it out meanwhile.
    s.lastPoseAt = clock + SPAWN_POSE_GRACE_MS;
    r.jumpOkUntil = clock + JUMP_GRACE_MS;
    const o = env.origin();
    return { ok: true, message: `You are ${gnomeName(uid)}.`, spawn: { uid, wx: s.state.pos.x + TILE_M * o.x, wz: s.state.pos.z + TILE_M * o.y, name: gnomeName(uid) } };
  };

  const doAttack = (r: Rec, a: Extract<Action, { k: 'attack' }>): ActionResult => {
    const s = r.seat;
    if (!s.alive) return fail('You are not in the world.');
    if (s.state.inVehicle >= 0) return fail('Not from a vehicle.');
    const views = env.views();
    const weapon: WeaponId = (WEAPON_IDS as readonly string[]).includes(a.weapon) ? a.weapon : 'fist';
    const attachments = Array.from(new Set(Array.isArray(a.attachments) ? a.attachments : []))
      .filter((x): x is AttachmentId => (ATTACHMENT_IDS as readonly string[]).includes(x))
      .slice(0, 3);
    const w = resolveById(weapon, attachments);
    const m = resolveMove(w, { move: String(a.move), step: a.step | 0, rare: !!a.rare, finisher: !!a.finisher });
    const now = clock / 1000;
    if (now < r.nextAttackS) return { ok: true, message: 'Too soon', attack: { hit: false, killed: false, targetKind: 0, targetSub: 0, hits: [] } };
    r.nextAttackS = now + m.cooldownS * 0.6;
    const hits = strike(views, env.kernel().activeAgents, s.state, m);
    for (const h of hits) {
      if (h.knockMps > 0) env.knock?.(h.uid, h.dirX * h.knockMps, h.dirZ * h.knockMps, h.staggerS);
    }
    env.onStrike?.(s.state, m, hits);
    audio(r, hits.some((h) => h.hit) ? 'hit' : 'swing');
    for (const h of hits) if (h.killed && h.kind === 2) r.putDown++;
    const first: StrikeHit | undefined = hits[0];
    const message = !first ? 'Miss' : first.killed ? (first.kind === 2 ? 'Put down' : 'Down') : first.hit ? 'Hit' : 'Miss';
    const wire: HitWire[] = hits.map((h) => ({
      uid: h.uid, hit: h.hit, killed: h.killed, kind: h.kind, dirX: h.dirX, dirZ: h.dirZ, knockMps: h.knockMps, staggerS: h.staggerS,
    }));
    return {
      ok: true, message,
      attack: { hit: !!first?.hit, killed: !!first?.killed, targetKind: first?.kind ?? 0, targetSub: first?.sub ?? 0, hits: wire },
    };
  };

  /** Crafting cost: all or nothing, taken from this seat's bag. */
  const doSpend = (r: Rec, a: Extract<Action, { k: 'spend' }>): ActionResult => {
    const s = r.seat;
    const okAmount = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 20;
    if (!okAmount(a.mats) || !okAmount(a.gear)) return fail('Bad cost.');
    const ctx = ctxOf(s);
    if (count(s.inv, 'mats', ctx) < a.mats || count(s.inv, 'gear', ctx) < a.gear) return fail('Not enough scrap or gear.');
    remove(s.inv, 'mats', a.mats, ctx);
    remove(s.inv, 'gear', a.gear, ctx);
    s.state.loadKg = weightKg(s.inv, ctx);
    return { ok: true, message: 'Crafted.' };
  };

  const doSearch = (r: Rec, a: Extract<Action, { k: 'search' }>): ActionResult => {
    const s = r.seat;
    if (!s.alive) return fail('You are not in the world.');
    if (s.state.inVehicle >= 0) return fail('Get out first.');
    const o = env.origin();
    const lx = a.tx - o.x, ly = a.ty - o.y;
    const dx = lx + 0.5 - s.state.pos.x / TILE_M, dy = ly + 0.5 - s.state.pos.z / TILE_M;
    if (Math.hypot(dx, dy) > SEARCH_REACH_TILES) return fail('Too far away.');
    const spot = findSearchSpot(env.lots(), lx + 0.5, ly + 0.5, 0.8);
    if (!spot || spot.tileX !== lx || spot.tileY !== ly) return fail('Nothing to search there.');
    markSearched(spot);
    const views = env.views();
    const ctx = ctxOf(s);
    const found = searchAt(views, spot.tileX, spot.tileY, spot.room);
    const got: Partial<Record<ItemId, number>> = {};
    const parts: string[] = [];
    let left = false;
    for (const item of Object.keys(found) as ItemId[]) {
      const want = found[item] ?? 0;
      if (want <= 0) continue;
      const n = add(s.inv, item, want, ctx);
      if (n > 0) { got[item] = n; parts.push(`${n} ${ITEM_INFO[item].name}`); }
      if (n < want) left = true;
    }
    r.searched++;
    audio(r, 'loot');
    s.state.loadKg = weightKg(s.inv, ctx);
    return {
      ok: true, found: got,
      message: parts.length ? `Found: ${parts.join(', ')}${left ? ' (bag full)' : ''}` : left ? 'Too heavy to carry more.' : 'Nothing here.',
    };
  };

  const doUse = (r: Rec, item: ItemId): ActionResult => {
    const s = r.seat;
    if (!s.alive) return fail('You are not in the world.');
    if (!ITEM_IDS.includes(item)) return fail('Unknown item.');
    const res = useItem(s.inv, item, useCtx(s));
    if (res.ok) {
      if (item === 'brazier' || item === 'candle') {
        const ahead = item === 'brazier' ? 1.6 : 0;
        const o = env.origin();
        const wx = o.x * TILE_M + s.state.pos.x + Math.sin(s.state.yaw) * ahead, wz = o.y * TILE_M + s.state.pos.z + Math.cos(s.state.yaw) * ahead;
        push(r, { k: 'light', id: `${item}:${Math.round(wx)},${Math.round(wz)}`, kind: item, wx, wz, untilTick: env.tick() + FIELD_BURN_TICKS });
        audio(r, item);
      } else if (item === 'torch' || item === 'sourgrass') audio(r, 'torch');
      else if (item === 'food') audio(r, 'eat');
      else if (item === 'water') audio(r, 'drink');
    }
    s.state.loadKg = weightKg(s.inv, ctxOf(s));
    return { ok: res.ok, message: res.message };
  };

  const doDrink = (r: Rec): ActionResult => {
    const s = r.seat;
    if (!s.alive) return fail('You are not in the world.');
    if (!waterNear(s.state)) return fail('No water here.');
    const res = drinkFromWater(env.views(), s.uid);
    if (res.ok) audio(r, 'drink');
    return { ok: res.ok, message: res.message };
  };

  const doBoard = (r: Rec, id: number): ActionResult => {
    const s = r.seat;
    if (!s.alive) return fail('You are not in the world.');
    if (s.state.inVehicle >= 0) return fail('You are already driving.');
    const v = env.vehicles.get(id);
    if (!v) return fail('No such vehicle.');
    const reach = Math.max(BOARD_RANGE_M, VEHICLE_SPECS[v.kind].radius + MOUNT_RANGE_M);
    if (Math.hypot(v.x - s.state.pos.x, v.z - s.state.pos.z) > reach) return fail('Too far from the vehicle.');
    const res = interact(v, s.state, s.inv, ctxOf(s));
    s.state.loadKg = weightKg(s.inv, ctxOf(s));
    if (res.kind !== 'mounted') return { ok: res.kind !== 'blocked', message: res.message };
    v.driver = s.uid;
    s.state.inVehicle = v.id;
    const seat = seatWorld(v);
    s.state.pos.x = seat.x; s.state.pos.y = seat.y; s.state.pos.z = seat.z;
    s.state.yaw = v.yaw;
    const o = env.origin();
    r.jumpOkUntil = clock + JUMP_GRACE_MS;
    return { ok: true, message: res.message, mounted: vehicleToWire(v, o.x, o.y) };
  };

  const doExit = (r: Rec): ActionResult => {
    const s = r.seat;
    if (s.state.inVehicle < 0) return { ok: true, message: 'You are on foot.' };
    const v = env.vehicles.get(s.state.inVehicle);
    if (!v) { s.state.inVehicle = -1; return { ok: true, message: 'You get out.' }; }
    if (Math.abs(v.speed) > 6) return fail('Too fast to get out.');
    const y = s.state.pos.y;
    if (!dismount(v, s.state, env.boxes(), env.tileBlocked, () => y)) return fail('No room to get out.');
    v.speed = 0;
    v.driver = -1;
    s.state.inVehicle = -1;
    r.jumpOkUntil = clock + JUMP_GRACE_MS;
    r.pose = worldPose(s.state);
    return { ok: true, message: 'You get out.' };
  };

  const rt: SeatRuntime = {
    seats: () => seatMap,

    addSeat(netId, name) {
      const old = recs.get(netId);
      if (old) { old.seat.name = name; return old.seat; }
      return newRec(netId, name).seat;
    },

    removeSeat(netId) {
      const r = recs.get(netId);
      if (!r) return;
      if (r.seat.alive && r.seat.uid >= 0) {
        const views = env.views();
        releaseVehicle(r);
        const slot = playerSlot(views, r.seat.uid);
        unbindPlayer(views, r.seat.uid);
        if (slot >= 0) { views.agHp[slot] = 0; views.agKind[slot] = 0; }
      }
      recs.delete(netId);
      seatMap.delete(netId);
    },

    setPose(netId, p, nowMs) {
      const r = recs.get(netId);
      if (!r) return false;
      const now = stamp(nowMs);
      const o = env.origin();
      const sx = p.x - TILE_M * o.x, sz = p.z - TILE_M * o.y;
      if (![p.x, p.y, p.z, p.yaw, p.vx, p.vz, p.speed].every(Number.isFinite)) return false;
      const tx = Math.floor(sx / TILE_M), tz = Math.floor(sz / TILE_M);
      if (tx < EDGE || tx >= WINDOW_TILES - EDGE || tz < EDGE || tz >= WINDOW_TILES - EDGE) return false;
      if (r.pose && p.tp !== 1 && now > r.jumpOkUntil) {
        const elapsed = Math.max(MIN_ELAPSED_S, (now - r.seat.lastPoseAt) / 1000);
        if (Math.hypot(p.x - r.pose.x, p.z - r.pose.z) > NETCFG.maxSpeedMps * elapsed) return false;
      }
      const s = r.seat;
      setStateFromPose(s.state, p, o);
      let veh = p.veh;
      if (veh >= 0) {
        const v = env.vehicles.get(veh);
        if (!s.alive || !v || v.driver !== s.uid) veh = -1;
      }
      s.state.inVehicle = veh;
      r.pose = { ...p, veh };
      s.lastPoseAt = now;
      return true;
    },

    setVehicle(netId, w) {
      const r = recs.get(netId);
      if (!r || !r.seat.alive) return false;
      const v = env.vehicles.get(w.id);
      if (!v || v.driver !== r.seat.uid || r.seat.state.inVehicle !== v.id) return false;
      const o = env.origin();
      const n: Vehicle = vehicleFromWire(w, o.x, o.y);
      const tx = Math.floor(n.x / TILE_M), tz = Math.floor(n.z / TILE_M);
      if (tx < EDGE || tx >= WINDOW_TILES - EDGE || tz < EDGE || tz >= WINDOW_TILES - EDGE) return false;
      v.x = n.x; v.y = n.y; v.z = n.z; v.yaw = n.yaw;
      v.qx = n.qx; v.qy = n.qy; v.qz = n.qz; v.qw = n.qw;
      v.speed = n.speed; v.hp = n.hp; v.fuel = n.fuel; v.wheelSpin = n.wheelSpin; v.steerVis = n.steerVis;
      const seat = seatWorld(v);
      const st = r.seat.state;
      st.pos.x = seat.x; st.pos.y = seat.y; st.pos.z = seat.z;
      st.yaw = v.yaw;
      st.vel.x = Math.sin(v.yaw) * v.speed; st.vel.z = Math.cos(v.yaw) * v.speed;
      st.speed = Math.abs(v.speed);
      r.pose = worldPose(st);
      return true;
    },

    act(netId, a) {
      const r = recs.get(netId);
      if (!r) return fail('Unknown player.');
      switch (a.k) {
        case 'spawn': return doSpawn(r, a);
        case 'attack': return doAttack(r, a);
        case 'spend': return doSpend(r, a);
        case 'search': return doSearch(r, a);
        case 'use': return doUse(r, a.item);
        case 'drink': return doDrink(r);
        case 'board': return doBoard(r, a.id);
        case 'exit': return doExit(r);
        default: return fail('Unknown action.');
      }
    },

    frame(_dt, nowMs) {
      stamp(nowMs);
      const views = env.views();
      const o = env.origin();
      for (const r of recs.values()) {
        const s = r.seat;
        if (!s.alive || s.uid < 0) continue;
        writePlayer(views, s.state, o.x, o.y);
        const infected = readNeeds(views, s.uid).infection > 0;
        const info = r.death.check(views, s.uid);
        if (info) die(r, info);
        else r.lastInfected = infected;
      }
    },

    perSecond() {
      for (const r of recs.values()) {
        if (r.seat.alive && r.seat.uid >= 0) tickCarried(r.seat.inv, useCtx(r.seat));
      }
    },

    nearPlayers() {
      const out: PlayerState[] = [];
      for (const r of recs.values()) if (r.seat.alive && r.seat.uid >= 0) out.push(r.seat.state);
      return out;
    },

    onBite(zombieUid, p) {
      for (const r of recs.values()) {
        if (r.seat.state !== p) continue;
        const res = applyBite(env.views(), p.uid, zombieUid);
        push(r, { k: 'bite', infected: res.infected, zombie: zombieUid });
        audio(r, 'bite');
        return;
      }
    },

    rebase(dx, dz) {
      for (const r of recs.values()) { r.seat.state.pos.x += dx; r.seat.state.pos.z += dz; }
    },

    detach(netId) {
      const r = recs.get(netId);
      if (!r) return null;
      const s = r.seat;
      let body: SeatParcel['body'];
      if (s.alive && s.uid >= 0) {
        releaseVehicle(r);
        const v = env.views();
        const sl = playerSlot(v, s.uid);
        if (sl >= 0) {
          body = {
            hp: v.agHp[sl], hunger: v.agHunger[sl], thirst: v.agThirst[sl], energy: v.agEnergy[sl], infection: v.agInfection[sl], serum: v.serum[sl],
            food: v.agInvFood[sl], water: v.agInvWater[sl], gear: v.agInvGear[sl], meds: v.agInvMeds[sl], mats: v.agInvMats[sl],
          };
        }
        unbindPlayer(v, s.uid);
      }
      const pose = worldPose(s.state);
      pose.veh = -1;
      const parcel: SeatParcel = { netId, name: s.name, uid: s.uid, inv: s.inv, alive: s.alive, pose, body };
      recs.delete(netId);
      seatMap.delete(netId);
      return parcel;
    },

    attach(parcel) {
      const r = newRec(parcel.netId, parcel.name);
      const s = r.seat;
      s.inv = parcel.inv;
      setStateFromPose(s.state, parcel.pose, env.origin());
      s.state.inVehicle = -1;
      r.pose = { ...parcel.pose, veh: -1 };
      r.bornTick = env.tick();
      r.way = 'takeover';
      const views = env.views();
      let bound = false;
      if (parcel.alive && parcel.uid >= 0 && playerSlot(views, parcel.uid) >= 0) {
        try { bindPlayer(views, parcel.uid); bound = true; } catch { bound = false; }
      }
      if (bound) {
        s.uid = parcel.uid;
        s.state.uid = parcel.uid;
        s.alive = true;
      } else if (parcel.alive && parcel.body) {
        // The gnome stayed behind in another kernel (it walked off this window's edge): continue in a new body at the same spot, with the same state.
        const o = env.origin();
        const tx = Math.floor(parcel.pose.x / TILE_M) - o.x, ty = Math.floor(parcel.pose.z / TILE_M) - o.y;
        let uid = -1;
        if (tx >= 4 && ty >= 4 && tx < 2044 && ty < 2044) { try { uid = spawnFresh(env.spawnCtx(), tx, ty, 'normal'); } catch { uid = -1; } }
        const sl = uid >= 0 ? playerSlot(views, uid) : -1;
        if (sl >= 0) {
          const b = parcel.body;
          views.agHp[sl] = b.hp; views.agHunger[sl] = b.hunger; views.agThirst[sl] = b.thirst; views.agEnergy[sl] = b.energy;
          views.agInfection[sl] = b.infection; views.serum[sl] = b.serum;
          views.agInvFood[sl] = b.food; views.agInvWater[sl] = b.water; views.agInvGear[sl] = b.gear; views.agInvMeds[sl] = b.meds; views.agInvMats[sl] = b.mats;
          try { bindPlayer(views, uid); s.uid = uid; s.state.uid = uid; s.alive = true; } catch { s.uid = -1; s.state.uid = -1; s.alive = false; }
        } else { s.uid = -1; s.state.uid = -1; s.alive = false; }
        if (!s.alive) lostGnome(r, parcel.uid);
      } else {
        s.uid = -1;
        s.state.uid = -1;
        s.alive = false;
        if (parcel.alive) lostGnome(r, parcel.uid);
      }
      r.jumpOkUntil = clock + JUMP_GRACE_MS;
      return s;
    },

    takeEvents(netId) {
      const r = recs.get(netId);
      if (!r) return [];
      const out = r.events;
      r.events = [];
      return out;
    },

    you(netId): YouWire | null {
      const r = recs.get(netId);
      if (!r) return null;
      const s = r.seat;
      const views = env.views();
      const ctx = ctxOf(s);
      const inv: Partial<Record<ItemId, number>> = {};
      for (const item of ITEM_IDS) {
        const n = count(s.inv, item, ctx);
        if (n > 0) inv[item] = n;
      }
      const slot = s.uid >= 0 ? playerSlot(views, s.uid) : -1;
      const faction = slot >= 0 && views.agSocial[slot] === 2 && views.agGroup[slot] !== 0xffff ? views.agGroup[slot] : -1;
      return {
        uid: s.uid, alive: s.alive ? 1 : 0, needs: readNeeds(views, s.uid), inv, torchLit: s.inv.torchLit,
        loadKg: s.alive ? weightKg(s.inv, ctx) : 0, faction,
        body: slot >= 0 ? readBody(views.body, slot) : undefined,
      };
    },

    expired(nowMs) {
      const now = nowMs ?? performance.now();
      const out: number[] = [];
      // Only seats with a life time out: a guest still loading the world (or on the spawn screen) sends no pose yet; the relay's 'left' removes a guest who is really gone.
      for (const r of recs.values()) if (r.seat.alive && now - r.seat.lastPoseAt > NETCFG.seatTimeoutS * 1000) out.push(r.seat.netId);
      return out;
    },

    dispose() {
      recs.clear();
      seatMap.clear();
    },
  };
  return rt;
}
