// Near tier: kernel agents within NEAR.radiusM of a player are taken over by the host (ctrl 1) and steered at NEAR.hz.
// Our positions are scene-local metres (window-local kernel tile * 2); the kernel views are written back in tiles.
import type { KernelViews } from '../sim/kernelStream';
import { CTRL_NEAR, type AgentSnap, type PlayerState } from '../game/types';
import type { Box } from '../view/buildings';
import { NEAR, MOVE } from '../config';
import { KIND_HUMAN, KIND_ZOMBIE, KIND_ANIMAL } from '../world/stream/types';

/** What near agents must not walk through (scene-local metres, same as the player's collide inputs). */
export interface NearEnv {
  boxes: Box[]; tileBlocked: (tx: number, ty: number) => boolean; activeCount?: number;
  /** A promoted Hatless reached a player (on foot) and bit: called once per zombie per BITE_CD seconds. No hook = no bites. */
  onBite?: (zombieUid: number, player: PlayerState) => void;
  /** Society members the host must keep steering (the player's bound agent, someone being talked to). Default: none. */
  keepNear?: (uid: number) => boolean;
}

const TILE_M = 2;
const STEP = 1 / NEAR.hz;
const MAX_SUBSTEPS = 3;
const MAX_ACCUM = 0.2;
const SCAN_EVERY = 0.5;
const TAU = Math.PI * 2;
const AGENT_R = MOVE.radiusM;
const SEP_R = 0.8;
const BOX_CELL = 8;
const HEAR_STOP = 0.9;
const BITE_R2 = 0.9 * 0.9 + 1e-6;
const BITE_CD = 1.2;
const LUNGE_PAUSE = 0.4;
const FLEE_R = 14;
const FLEE_SPEED = 3.4;
const WALK_SPEED = 1.6;
const JOG_SPEED = 3.0;
const STAND_DIST = 1.5;
const ST = { FLEE: 2, FIGHT: 3, GUARD: 5, RAID: 6, SHAMBLE: 7, CHASE: 8, HUNT: 10 } as const;
/** Obstacle slides, tried in order when the straight step is blocked (radians). */
const DEFLECT = [50, -50, 100, -100].map((d) => (d * Math.PI) / 180);
const KNOCK_DECAY = 7;
const KNOCK_MAX = 12;
const KNOCK_STOP = 0.05;
const KNOCK_FACE = 0.5;

interface Near {
  uid: number; slot: number;
  x: number; z: number; vx: number; vz: number; yaw: number;
  /** LCG state for the per-agent wander; seeded from uid so runs are deterministic. */
  seed: number; heading: number; timer: number;
  /** Seconds left of a lunge pause after a bite. */
  pause: number;
  /** Knock velocity, m/s (a shove that decays; 0 when not knocked). */
  kx: number; kz: number;
}
interface Want { x: number; z: number; accel: number }
interface Nearest { p: PlayerState | null; d2: number }

const NP: Nearest = { p: null, d2: Infinity };

/** Metres at which Hatless hear a player: crouching is quiet, otherwise louder with speed. */
export function playerNoiseRadius(p: PlayerState): number {
  if (p.stance === 'crouch') return 3;
  const s = p.speed;
  if (s < 0.3) return 3;
  if (s < MOVE.walk * 1.2) return 8;
  if (s < (MOVE.jog + MOVE.sprint) / 2) return 20;
  return 40;
}

function cellKey(cx: number, cz: number): number {
  return cx * 131072 + cz;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hitsRect(x: number, z: number, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  const dx = x - clamp(x, minX, maxX), dz = z - clamp(z, minZ, maxZ);
  return dx * dx + dz * dz < AGENT_R * AGENT_R;
}

/** Pushes the agent's circle out of an AABB it overlaps. */
function pushRect(nr: Near, minX: number, maxX: number, minZ: number, maxZ: number): void {
  const cx = clamp(nr.x, minX, maxX), cz = clamp(nr.z, minZ, maxZ);
  const dx = nr.x - cx, dz = nr.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= AGENT_R * AGENT_R) return;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2), k = (AGENT_R - d) / d;
    nr.x += dx * k; nr.z += dz * k;
    return;
  }
  // Centre inside the box: leave by the nearest side.
  const l = nr.x - minX, r = maxX - nr.x, dn = nr.z - minZ, u = maxZ - nr.z;
  const m = Math.min(l, r, dn, u);
  if (m === l) nr.x = minX - AGENT_R;
  else if (m === r) nr.x = maxX + AGENT_R;
  else if (m === dn) nr.z = minZ - AGENT_R;
  else nr.z = maxZ + AGENT_R;
}

function buildBoxCells(boxes: Box[]): Map<number, Box[]> {
  const cells = new Map<number, Box[]>();
  for (const b of boxes) {
    // Only boxes that the agent's body (0 to heightM) can touch; roofs above 2.5 m are ignored.
    if (b.minY > 2.5 || b.maxY <= 0 || b.minY >= MOVE.heightM) continue;
    const x0 = Math.floor(b.minX / BOX_CELL), x1 = Math.floor(b.maxX / BOX_CELL);
    const z0 = Math.floor(b.minZ / BOX_CELL), z1 = Math.floor(b.maxZ / BOX_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = cellKey(cx, cz);
        const list = cells.get(k);
        if (list) list.push(b); else cells.set(k, [b]);
      }
    }
  }
  return cells;
}

function rnd(nr: Near): number {
  nr.seed = (Math.imul(nr.seed, 1664525) + 1013904223) >>> 0;
  return nr.seed / 4294967296;
}

function wander(nr: Near, speed: number, w: Want): void {
  nr.timer -= STEP;
  if (nr.timer <= 0) {
    nr.heading = rnd(nr) * TAU;
    nr.timer = 2 + rnd(nr) * 4;
  }
  nr.heading += (rnd(nr) - 0.5) * 0.6 * STEP;
  w.x = Math.sin(nr.heading) * speed;
  w.z = Math.cos(nr.heading) * speed;
}

function toward(nr: Near, tx: number, tz: number, speed: number, w: Want): void {
  const dx = tx - nr.x, dz = tz - nr.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) { w.x = 0; w.z = 0; return; }
  w.x = (dx / d) * speed;
  w.z = (dz / d) * speed;
}

function away(nr: Near, fx: number, fz: number, speed: number, w: Want): void {
  toward(nr, nr.x + (nr.x - fx), nr.z + (nr.z - fz), speed, w);
}

function nearestPlayer(players: PlayerState[], x: number, z: number): Nearest {
  NP.p = null;
  NP.d2 = Infinity;
  for (const p of players) {
    const dx = p.pos.x - x, dz = p.pos.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < NP.d2) { NP.d2 = d2; NP.p = p; }
  }
  return NP;
}

const REPEL_SPEED = 1.4;

function tileRepel(rp: Uint8Array, tx: number, ty: number): number {
  return tx < 0 || ty < 0 || tx > 2047 || ty > 2047 ? 0 : rp[ty * 2048 + tx];
}
/** Citronella strength at a scene-metre position. */
function repelAt(rp: Uint8Array, x: number, z: number): number {
  return tileRepel(rp, Math.floor(x / TILE_M), Math.floor(z / TILE_M));
}

/** A Hatless's normal wish: go to the nearest player it hears, else its kernel target, else shamble about. */
function zombieWant(nr: Near, state: number, tx: number, tz: number, players: PlayerState[], w: Want): void {
  const x = nr.x, z = nr.z;
  let best: PlayerState | null = null;
  let bd2 = Infinity;
  for (const p of players) {
    const r = playerNoiseRadius(p);
    const dx = p.pos.x - x, dz = p.pos.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 <= r * r && d2 < bd2) { best = p; bd2 = d2; }
  }
  if (best) {
    if (bd2 <= HEAR_STOP * HEAR_STOP) { w.x = 0; w.z = 0; return; }
    toward(nr, best.pos.x, best.pos.z, Math.sqrt(bd2) < 14 ? 2.2 : 1.1, w);
    return;
  }
  if ((state === ST.SHAMBLE || state === ST.CHASE) && Math.hypot(tx - x, tz - z) > 2) toward(nr, tx, tz, 0.9, w);
  else wander(nr, 0.5, w);
}

/** Desired velocity and acceleration limit for one promoted agent. */
function desire(nr: Near, views: KernelViews, players: PlayerState[], hatless: Near[], w: Want): void {
  const s = nr.slot;
  const kind = views.agKind[s], sub = views.agSubkind[s], state = views.agState[s];
  const tx = views.agTargetX[s] * TILE_M + 1, tz = views.agTargetY[s] * TILE_M + 1;
  const x = nr.x, z = nr.z;
  w.accel = kind === KIND_ANIMAL ? 7 : 4;

  if (kind === KIND_ZOMBIE) {
    zombieWant(nr, state, tx, tz, players, w);
    const rp = views.repel;
    if (rp && (repelAt(rp, x, z) > 0 || repelAt(rp, x + w.x * 0.8, z + w.z * 0.8) > 0)) {
      // Citronella: back away from the field, ignore noise and targets this frame.
      const ptx = Math.floor(x / TILE_M), pty = Math.floor(z / TILE_M);
      const gx = tileRepel(rp, ptx + 2, pty) - tileRepel(rp, ptx - 2, pty);
      const gz = tileRepel(rp, ptx, pty + 2) - tileRepel(rp, ptx, pty - 2);
      let dx = -gx, dz = -gz;
      if (dx === 0 && dz === 0) {
        dx = -(w.x !== 0 || w.z !== 0 ? w.x : nr.vx);
        dz = -(w.x !== 0 || w.z !== 0 ? w.z : nr.vz);
      }
      const d = Math.hypot(dx, dz);
      if (d > 1e-6) { w.x = (dx / d) * REPEL_SPEED; w.z = (dz / d) * REPEL_SPEED; } else { w.x = 0; w.z = 0; }
    }
    return;
  }

  if (kind === KIND_HUMAN) {
    let fl: Near | null = null;
    let fd2 = FLEE_R * FLEE_R;
    for (const h of hatless) {
      const dx = h.x - x, dz = h.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < fd2) { fd2 = d2; fl = h; }
    }
    if (fl) { away(nr, fl.x, fl.z, FLEE_SPEED, w); return; }
    if (state === ST.FIGHT || state === ST.GUARD) { w.x = 0; w.z = 0; return; }
    // E10: a squad member with an active order walks to the order's target (the kernel skips decisions for ctrl 1).
    const os = views.order ? views.order[s] : 0;
    if (os > 0 && views.orders && views.orders[(os - 1) * 16 + 2] === 1) {
      const o = (os - 1) * 16;
      const otx = (views.orders[o + 4] | (views.orders[o + 5] << 8)) * TILE_M + 1, otz = (views.orders[o + 6] | (views.orders[o + 7] << 8)) * TILE_M + 1;
      if (Math.hypot(otx - x, otz - z) > STAND_DIST) toward(nr, otx, otz, JOG_SPEED * 0.9, w); else { w.x = 0; w.z = 0; }
      return;
    }
    if (Math.hypot(tx - x, tz - z) > STAND_DIST) {
      toward(nr, tx, tz, state === ST.FLEE || state === ST.RAID ? JOG_SPEED : WALK_SPEED, w);
    } else { w.x = 0; w.z = 0; }
    return;
  }

  if (kind === KIND_ANIMAL) {
    const np = nearestPlayer(players, x, z);
    const pd = Math.sqrt(np.d2);
    if (sub === 0) { // deer: flee from anyone within 25 m, otherwise graze
      if (np.p && pd < 25) away(nr, np.p.pos.x, np.p.pos.z, 6, w);
      else wander(nr, 0.4, w);
    } else if (sub === 1) { // wolf: hunt the nearest player within 30 m
      if (state === ST.HUNT && np.p && pd < 30) toward(nr, np.p.pos.x, np.p.pos.z, 5, w);
      else wander(nr, 0.8, w);
    } else if (sub === 2) { // boar: charge within 6 m
      if (np.p && pd < 6) toward(nr, np.p.pos.x, np.p.pos.z, 4, w);
      else wander(nr, 0.6, w);
    } else wander(nr, 0.6, w);
    return;
  }

  w.x = 0; w.z = 0;
}

/** A human society member (agSocial 2 with a faction) with no active order: the kernel, not the host, steers it (work policies). */
function idleMember(views: KernelViews, i: number, env?: NearEnv): boolean {
  if (views.agKind[i] !== KIND_HUMAN || !views.agSocial || views.agSocial[i] !== 2) return false;
  const g = views.agGroup ? views.agGroup[i] : 0xffff;
  if (g === 0xffff || g >= 32) return false;
  const os = views.order ? views.order[i] : 0;
  if (os > 0 && views.orders && views.orders[(os - 1) * 16 + 2] === 1) return false;
  return !env?.keepNear?.(views.agUid[i]);
}

export function createNearTier(): {
  /**
   * Advance every promoted agent by dt (promoting and demoting as players move). Positions are scene-local metres
   * (= window-local tile * 2, `originX/originY` are not needed and ignored). Returns one AgentSnap per promoted
   * agent (x, y scene-local metres, vx, vy m/s, ctrl 1).
   */
  step(dt: number, players: PlayerState[], views: KernelViews, originX: number, originY: number, env?: NearEnv): AgentSnap[];
  /** Demote everything (ctrl 0), e.g. before a window shift or on exit. */
  flush(views: KernelViews): void;
  promotedCount(): number;
  /** Knock a promoted agent: adds (vx, vz) m/s (total clamped to 12 m/s) and stops its steering for staggerS seconds. False if uid is not promoted. */
  knock(uid: number, vx: number, vz: number, staggerS: number): boolean;
} {
  const near = new Map<number, Near>();
  const live: Near[] = [];
  const hatless: Near[] = [];
  const cand: Array<{ i: number; d2: number }> = [];
  const grid = new Map<number, number[]>();
  const want: Want = { x: 0, z: 0, accel: 0 };
  const pool: AgentSnap[] = [];
  const out: AgentSnap[] = [];
  /** Per-zombie uid: sim time at which it may bite again. Pruned of demoted uids each substep. */
  const biteAt = new Map<number, number>();

  let accum = 0;
  let simTime = 0;
  let nextScan = 0;
  let scanned = false;
  let activeN = 0;
  let boxRef: Box[] | null = null;
  let boxLen = -1;
  let boxCells = new Map<number, Box[]>();

  function indexBoxes(env: NearEnv | undefined): void {
    if (!env) { boxRef = null; boxLen = -1; boxCells = new Map(); return; }
    if (env.boxes === boxRef && env.boxes.length === boxLen) return;
    boxRef = env.boxes;
    boxLen = env.boxes.length;
    boxCells = buildBoxCells(env.boxes);
  }

  function findSlot(views: KernelViews, uid: number): number {
    for (let i = 0; i < activeN; i++) if (views.agUid[i] === uid) return i;
    return -1;
  }

  /** True when the uid still sits in its slot and we still own it (ctrl 1). Relocates it after a compaction. */
  function claim(uid: number, nr: Near, views: KernelViews): boolean {
    const s = nr.slot;
    if (views.agUid[s] === uid && views.ctrl[s] === 1) return true;
    const t = findSlot(views, uid);
    if (t >= 0 && views.ctrl[t] === 1) { nr.slot = t; return true; }
    return false;
  }

  function blocked(x: number, z: number, env: NearEnv): boolean {
    const tx = Math.floor(x / TILE_M), ty = Math.floor(z / TILE_M);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const ax = tx + i, ay = ty + j;
        if (ax < 0 || ay < 0) continue;
        if (env.tileBlocked(ax, ay) && hitsRect(x, z, ax * TILE_M, ax * TILE_M + TILE_M, ay * TILE_M, ay * TILE_M + TILE_M)) return true;
      }
    }
    const c0 = Math.floor((x - AGENT_R) / BOX_CELL), c1 = Math.floor((x + AGENT_R) / BOX_CELL);
    const r0 = Math.floor((z - AGENT_R) / BOX_CELL), r1 = Math.floor((z + AGENT_R) / BOX_CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cz = r0; cz <= r1; cz++) {
        const list = boxCells.get(cellKey(cx, cz));
        if (!list) continue;
        for (const b of list) if (hitsRect(x, z, b.minX, b.maxX, b.minZ, b.maxZ)) return true;
      }
    }
    return false;
  }

  function pushWorld(nr: Near, env: NearEnv): void {
    const tx = Math.floor(nr.x / TILE_M), ty = Math.floor(nr.z / TILE_M);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const ax = tx + i, ay = ty + j;
        if (ax < 0 || ay < 0) continue;
        if (env.tileBlocked(ax, ay)) pushRect(nr, ax * TILE_M, ax * TILE_M + TILE_M, ay * TILE_M, ay * TILE_M + TILE_M);
      }
    }
    const c0 = Math.floor((nr.x - AGENT_R) / BOX_CELL), c1 = Math.floor((nr.x + AGENT_R) / BOX_CELL);
    const r0 = Math.floor((nr.z - AGENT_R) / BOX_CELL), r1 = Math.floor((nr.z + AGENT_R) / BOX_CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cz = r0; cz <= r1; cz++) {
        const list = boxCells.get(cellKey(cx, cz));
        if (!list) continue;
        for (const b of list) pushRect(nr, b.minX, b.maxX, b.minZ, b.maxZ);
      }
    }
  }

  /** Demote, forget or keep every promoted agent; then promote the nearest candidates in range. */
  function scan(players: PlayerState[], views: KernelViews, env?: NearEnv): void {
    scanned = true;
    nextScan = simTime + SCAN_EVERY;

    for (const [uid, nr] of near) {
      if (!claim(uid, nr, views)) { near.delete(uid); continue; }
      const s = nr.slot;
      if (views.agKind[s] === 0 || views.agHp[s] === 0) { views.ctrl[s] = 0; near.delete(uid); continue; }
      // A society member with no order goes back to the kernel so the work policies decide for it.
      if (idleMember(views, s, env)) { views.ctrl[s] = 0; near.delete(uid); continue; }
      const np = nearestPlayer(players, nr.x, nr.z);
      if (!np.p || np.d2 > NEAR.demoteRadiusM * NEAR.demoteRadiusM) { views.ctrl[s] = 0; near.delete(uid); }
    }

    if (players.length === 0 || near.size >= NEAR.maxPromoted) return;
    const r2 = NEAR.radiusM * NEAR.radiusM;
    cand.length = 0;
    for (let i = 0; i < activeN; i++) {
      const kind = views.agKind[i];
      if (kind < KIND_HUMAN || kind > KIND_ANIMAL || views.agHp[i] === 0 || views.ctrl[i] !== 0) continue;
      const np = nearestPlayer(players, views.agX[i] * TILE_M, views.agY[i] * TILE_M);
      if (np.d2 <= r2) cand.push({ i, d2: np.d2 });
    }
    cand.sort((a, b) => a.d2 - b.d2);
    for (const c of cand) {
      if (near.size >= NEAR.maxPromoted) break;
      const uid = views.agUid[c.i];
      if (near.has(uid)) continue;
      if (idleMember(views, c.i, env)) continue;
      const nr: Near = {
        uid, slot: c.i,
        x: views.agX[c.i] * TILE_M, z: views.agY[c.i] * TILE_M,
        vx: views.agVx[c.i] * TILE_M, vz: views.agVy[c.i] * TILE_M,
        yaw: 0, seed: (Math.imul(uid ^ 0x5bd1e995, 0x9e3779b1) >>> 0) || 1, heading: 0, timer: 0, pause: 0,
        kx: 0, kz: 0,
      };
      nr.heading = rnd(nr) * TAU;
      nr.timer = rnd(nr) * 3;
      nr.yaw = Math.atan2(nr.vx, nr.vz);
      views.ctrl[c.i] = CTRL_NEAR;
      near.set(uid, nr);
    }
  }

  function substep(views: KernelViews, players: PlayerState[], env: NearEnv | undefined): void {
    live.length = 0;
    for (const [uid, nr] of near) {
      if (!claim(uid, nr, views)) { near.delete(uid); continue; }
      const s = nr.slot;
      if (views.agKind[s] === 0 || views.agHp[s] === 0) { views.ctrl[s] = 0; near.delete(uid); continue; }
      live.push(nr);
    }
    hatless.length = 0;
    for (const nr of live) if (views.agKind[nr.slot] === KIND_ZOMBIE) hatless.push(nr);

    // Steering and movement.
    if (biteAt.size > 0) for (const uid of biteAt.keys()) if (!near.has(uid)) biteAt.delete(uid);

    for (const nr of live) {
      if (env?.onBite && nr.pause <= 0 && views.agKind[nr.slot] === KIND_ZOMBIE && views.agHp[nr.slot] > 0 && simTime >= (biteAt.get(nr.uid) ?? 0)) {
        let bp: PlayerState | null = null;
        let bd2 = BITE_R2;
        for (const p of players) {
          if (p.inVehicle >= 0) continue;
          const dx = p.pos.x - nr.x, dz = p.pos.z - nr.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= bd2) { bd2 = d2; bp = p; }
        }
        if (bp) {
          biteAt.set(nr.uid, simTime + BITE_CD);
          nr.pause = LUNGE_PAUSE;
          env.onBite(nr.uid, bp);
        }
      }
      desire(nr, views, players, hatless, want);
      if (nr.pause > 0) { nr.pause -= STEP; want.x = 0; want.z = 0; }
      let dvx = want.x - nr.vx, dvz = want.z - nr.vz;
      const maxd = want.accel * STEP;
      const dl = Math.hypot(dvx, dvz);
      if (dl > maxd) { const k = maxd / dl; dvx *= k; dvz *= k; }
      nr.vx += dvx;
      nr.vz += dvz;

      if (env && blocked(nr.x + nr.vx * STEP, nr.z + nr.vz * STEP, env)) {
        // Straight step is blocked: slide round the obstacle with the first free deflection, else stop.
        let found = false;
        for (const a of DEFLECT) {
          const c = Math.cos(a), sn = Math.sin(a);
          const rx = nr.vx * c - nr.vz * sn, rz = nr.vx * sn + nr.vz * c;
          if (!blocked(nr.x + rx * STEP, nr.z + rz * STEP, env)) { nr.vx = rx; nr.vz = rz; found = true; break; }
        }
        if (!found) { nr.vx = 0; nr.vz = 0; }
      }
      const ox = nr.x, oz = nr.z;
      nr.x += nr.vx * STEP;
      nr.z += nr.vz * STEP;
      if (nr.kx !== 0 || nr.kz !== 0) {
        // Knock: slide on the shove, stop at obstacles, then decay.
        const nx = nr.x + nr.kx * STEP, nz = nr.z + nr.kz * STEP;
        if (env && blocked(nx, nz, env)) { nr.kx = 0; nr.kz = 0; } else {
          nr.x = nx; nr.z = nz;
          const f = Math.exp(-KNOCK_DECAY * STEP);
          nr.kx *= f; nr.kz *= f;
          if (Math.hypot(nr.kx, nr.kz) < KNOCK_STOP) { nr.kx = 0; nr.kz = 0; }
        }
      }
      const rp = views.repel;
      if (rp && views.agKind[nr.slot] === KIND_ZOMBIE && repelAt(rp, nr.x, nr.z) > repelAt(rp, ox, oz)) {
        nr.x = ox; nr.z = oz; nr.vx = 0; nr.vz = 0; // never deeper into the field than it started
      }
      // While knocked the agent keeps facing the attacker, not its slide direction.
      if (Math.hypot(nr.vx, nr.vz) > 0.15 && Math.hypot(nr.kx, nr.kz) <= KNOCK_FACE) nr.yaw = Math.atan2(nr.vx, nr.vz);
    }

    // Separation: uniform 2 m grid, each pair once.
    grid.clear();
    for (let i = 0; i < live.length; i++) {
      const k = cellKey(Math.floor(live[i].x / 2), Math.floor(live[i].z / 2));
      const list = grid.get(k);
      if (list) list.push(i); else grid.set(k, [i]);
    }
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      const ci = Math.floor(a.x / 2), cj = Math.floor(a.z / 2);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const list = grid.get(cellKey(ci + di, cj + dj));
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const b = live[j];
            const dx = b.x - a.x, dz = b.z - a.z;
            const d2 = dx * dx + dz * dz;
            if (d2 >= SEP_R * SEP_R) continue;
            const d = Math.sqrt(d2);
            const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0;
            const half = (SEP_R - d) * 0.5;
            a.x -= ux * half; a.z -= uz * half;
            b.x += ux * half; b.z += uz * half;
          }
        }
      }
    }

    // Obstacles (tiles and boxes), then write back in kernel units.
    for (const nr of live) {
      if (env) pushWorld(nr, env);
      const s = nr.slot;
      views.agX[s] = nr.x / TILE_M;
      views.agY[s] = nr.z / TILE_M;
      views.agVx[s] = nr.vx / TILE_M;
      views.agVy[s] = nr.vz / TILE_M;
    }
  }

  function snapshot(views: KernelViews): AgentSnap[] {
    out.length = 0;
    for (const [uid, nr] of near) {
      const s = nr.slot;
      if (views.agUid[s] !== uid) continue;
      let sn = pool[out.length];
      if (!sn) {
        sn = { uid: 0, kind: 0, sub: 0, folk: 0, x: 0, y: 0, vx: 0, vy: 0, hp: 0, state: 0, infection: 0, faction: 0, ctrl: CTRL_NEAR };
        pool[out.length] = sn;
      }
      sn.uid = uid;
      sn.kind = views.agKind[s];
      sn.sub = views.agSubkind[s];
      sn.folk = views.folk[s];
      sn.x = nr.x;
      sn.y = nr.z;
      sn.vx = nr.vx;
      sn.vy = nr.vz;
      sn.hp = views.agHp[s];
      sn.state = views.agState[s];
      sn.infection = views.agInfection[s];
      sn.faction = views.agMissionFac[s];
      sn.ctrl = CTRL_NEAR;
      out.push(sn);
    }
    return out;
  }

  return {
    step(dt, players, views, _originX, _originY, env) {
      activeN = Math.min(env?.activeCount ?? views.agUid.length, views.agUid.length);
      indexBoxes(env);
      accum = Math.min(accum + dt, MAX_ACCUM);
      const n = Math.min(MAX_SUBSTEPS, Math.floor(accum / STEP + 1e-9));
      accum = Math.max(0, accum - n * STEP);
      if (!scanned) scan(players, views, env);
      for (let k = 0; k < n; k++) {
        if (simTime >= nextScan) scan(players, views, env);
        substep(views, players, env);
        simTime += STEP;
      }
      return snapshot(views);
    },
    flush(views) {
      for (const [uid, nr] of near) {
        const s = nr.slot;
        if (views.agUid[s] === uid && views.ctrl[s] === 1) views.ctrl[s] = 0;
      }
      near.clear();
      biteAt.clear();
      scanned = false;
    },
    promotedCount: () => near.size,
    knock(uid, vx, vz, staggerS) {
      const nr = near.get(uid);
      if (!nr) return false;
      nr.kx += vx;
      nr.kz += vz;
      const sp = Math.hypot(nr.kx, nr.kz);
      if (sp > KNOCK_MAX) { const k = KNOCK_MAX / sp; nr.kx *= k; nr.kz *= k; }
      nr.pause = Math.max(nr.pause, staggerS);
      return true;
    },
  };
}
