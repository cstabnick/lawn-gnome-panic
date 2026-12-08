// Melee and shots against kernel agents; noise into the scent plane; Hatless bites on the player.
// Positions are scene-local metres = window tile * 2; forward = (sin yaw, cos yaw).
import type { KernelViews } from '../sim/kernelStream';
import { KIND_HUMAN, KIND_ZOMBIE, KIND_ANIMAL } from '../world/stream/types';
import type { ResolvedMove, ResolvedWeapon } from '../combat/types';
import { createMovePicker, type MovePickerState } from '../combat/picker';
import { resolveMove } from '../combat/resolve';
import { clipTiming } from '../combat/anims';

export type Weapon = 'fist' | 'tool' | 'gun';
export const WEAPONS: Record<Weapon, { damage: number; rangeM: number; cooldownS: number; noiseTiles: number }> = {
  fist: { damage: 8, rangeM: 1.2, cooldownS: 0.6, noiseTiles: 3 },
  tool: { damage: 18, rangeM: 1.6, cooldownS: 0.9, noiseTiles: 5 },
  gun: { damage: 60, rangeM: 40, cooldownS: 0.5, noiseTiles: 40 },
};

export interface Target { uid: number; slot: number; kind: number; folk: number; distM: number }

const TILE_M = 2;
const GRID_W = 2048;
const ZOM_ALPHA = 2;
const NOISE_HEAT = 200;
const HIT_CHANCE = 0.85;
const BITE_DAMAGE = 10;
const BITE_DAMAGE_ALPHA = 16;
const INFECT_CHANCE = 0.35;
const INFECT_CHANCE_SERUM = 0.2;

function slotOf(views: KernelViews, uid: number): number {
  const n = views.agUid.length;
  for (let i = 0; i < n; i++) if (views.agUid[i] === uid) return i;
  return -1;
}

/** Nearest living agent (kind 1..3, hp > 0, not the player, ctrl != 2) within rangeM and +-arcRad of yaw. */
export function findTarget(
  views: KernelViews, activeCount: number, px: number, pz: number, yaw: number, rangeM: number, arcRad = 0.9, excludeUid = 0,
): Target | null {
  const n = Math.min(activeCount, views.agUid.length);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const cosArc = Math.cos(arcRad);
  const r2 = rangeM * rangeM;
  let best = -1;
  let bd2 = Infinity;
  for (let i = 0; i < n; i++) {
    const kind = views.agKind[i];
    if (kind < KIND_HUMAN || kind > KIND_ANIMAL || views.agHp[i] === 0 || views.ctrl[i] === 2) continue;
    if (excludeUid !== 0 && views.agUid[i] === excludeUid) continue;
    const dx = views.agX[i] * TILE_M - px, dz = views.agY[i] * TILE_M - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 > r2 || d2 >= bd2) continue;
    // Almost on top of the player: any facing counts.
    if (d2 > 0.09 && (dx * fx + dz * fz) < Math.sqrt(d2) * cosArc) continue;
    best = i;
    bd2 = d2;
  }
  if (best < 0) return null;
  return { uid: views.agUid[best], slot: best, kind: views.agKind[best], folk: views.folk[best], distM: Math.sqrt(bd2) };
}

/** Raises the scent heat plane to at least NOISE_HEAT in a disc of `radius` tiles round (tx, ty). */
export function stampNoise(views: KernelViews, tx: number, ty: number, radius: number): void {
  const r = Math.ceil(radius);
  const r2 = radius * radius;
  const scent = views.scent;
  for (let y = Math.max(0, ty - r); y <= Math.min(GRID_W - 1, ty + r); y++) {
    for (let x = Math.max(0, tx - r); x <= Math.min(GRID_W - 1, tx + r); x++) {
      const dx = x - tx, dy = y - ty;
      if (dx * dx + dy * dy > r2) continue;
      const k = y * GRID_W + x;
      if (scent[k] < NOISE_HEAT) scent[k] = NOISE_HEAT;
    }
  }
}

/**
 * Applies one hit. A Weapon name uses its own numbers (only 'gun' never misses); a Blow uses its damage, noise and
 * hitChance and never auto-hits. Noise is stamped round the target tile whether or not the blow lands.
 */
export function attack(
  views: KernelViews, attackerUid: number, targetUid: number, weapon: Weapon | Blow, rng: () => number = Math.random,
): { hit: boolean; noise: number; killed: boolean; targetKind: number; targetSub: number } {
  void attackerUid;
  const blow: Blow = typeof weapon === 'string'
    ? { damage: WEAPONS[weapon].damage, noiseTiles: WEAPONS[weapon].noiseTiles, hitChance: HIT_CHANCE }
    : weapon;
  const s = slotOf(views, targetUid);
  if (s < 0 || views.agKind[s] < KIND_HUMAN || views.agKind[s] > KIND_ANIMAL || views.agHp[s] === 0) {
    return { hit: false, noise: 0, killed: false, targetKind: 0, targetSub: 0 };
  }
  const kind = views.agKind[s], sub = views.agSubkind[s];
  stampNoise(views, Math.floor(views.agX[s]), Math.floor(views.agY[s]), blow.noiseTiles);
  const hit = (typeof weapon === 'string' && weapon === 'gun') || rng() < blow.hitChance;
  let killed = false;
  if (hit) {
    const hp = Math.max(0, views.agHp[s] - blow.damage);
    views.agHp[s] = hp;
    if (hp === 0) {
      killed = true;
      // The kernel does not reap a ctrl != 0 Hatless or animal by hp, so zero the kind ourselves (humans: the kernel turns hp 0 into KIND_DEAD next tick).
      if (kind !== KIND_HUMAN) views.agKind[s] = 0;
    }
  }
  return { hit, noise: blow.noiseTiles, killed, targetKind: kind, targetSub: sub };
}

/** A Hatless bite on the player: hp -10 (alpha -16); may set infection 0 -> 1 (never lowers it). */
export function applyBite(
  views: KernelViews, playerUid: number, zombieUid: number, rng: () => number = Math.random,
): { hp: number; infected: boolean } {
  const ps = slotOf(views, playerUid);
  if (ps < 0) return { hp: 0, infected: false };
  const zs = slotOf(views, zombieUid);
  const alpha = zs >= 0 && views.agSubkind[zs] === ZOM_ALPHA && views.agKind[zs] === KIND_ZOMBIE;
  const hp = Math.max(0, views.agHp[ps] - (alpha ? BITE_DAMAGE_ALPHA : BITE_DAMAGE));
  views.agHp[ps] = hp;
  let infected = false;
  if (views.agInfection[ps] === 0) {
    const chance = views.serum && views.serum[ps] > 0 ? INFECT_CHANCE_SERUM : INFECT_CHANCE;
    if (rng() < chance) { views.agInfection[ps] = 1; infected = true; }
  }
  return { hp, infected };
}

/** Melee/shot cooldown holder for the player. */
export interface Fighter {
  swing(
    views: KernelViews, activeCount: number, player: { uid: number; pos: { x: number; z: number }; yaw: number }, weapon: Weapon, nowS: number,
  ): (ReturnType<typeof attack> & { target: Target }) | null;
}

export function createFighter(): Fighter {
  let readyAt = -Infinity;
  return {
    swing(views, activeCount, player, weapon, nowS) {
      if (nowS < readyAt) return null;
      const w = WEAPONS[weapon];
      const target = findTarget(views, activeCount, player.pos.x, player.pos.z, player.yaw, w.rangeM, 0.9, player.uid);
      if (!target) return null;
      readyAt = nowS + w.cooldownS;
      return { ...attack(views, player.uid, target.uid, weapon), target };
    },
  };
}

// ---- Weapon-system API (foundation stubs; the combat issue fills them in) ------------------------------------------

/** What one blow does to one target (resolved from a ResolvedMove). */
export interface Blow { damage: number; noiseTiles: number; hitChance: number }

/** One target of a strike. dirX/dirZ: unit vector from the attacker to the target (scene axes). */
export interface StrikeHit extends Target {
  sub: number;
  hit: boolean;
  killed: boolean;
  dirX: number;
  dirZ: number;
  /** Knockback speed to give the target (0 on a miss). */
  knockMps: number;
  /** Stagger seconds to give the target (0 on a miss). */
  staggerS: number;
}

/** Every living agent in the move's cone, nearest first, at most `max`. */
export function findTargets(
  views: KernelViews, activeCount: number, px: number, pz: number, yaw: number, rangeM: number, arcRad: number, max: number, excludeUid = 0,
): Target[] {
  if (max <= 0) return [];
  const n = Math.min(activeCount, views.agUid.length);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const cosArc = Math.cos(arcRad);
  const r2 = rangeM * rangeM;
  const found: Array<{ slot: number; d2: number }> = [];
  for (let i = 0; i < n; i++) {
    const kind = views.agKind[i];
    if (kind < KIND_HUMAN || kind > KIND_ANIMAL || views.agHp[i] === 0 || views.ctrl[i] === 2) continue;
    if (excludeUid !== 0 && views.agUid[i] === excludeUid) continue;
    const dx = views.agX[i] * TILE_M - px, dz = views.agY[i] * TILE_M - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 > r2) continue;
    // Almost on top of the player: any facing counts.
    if (d2 > 0.09 && (dx * fx + dz * fz) < Math.sqrt(d2) * cosArc) continue;
    found.push({ slot: i, d2 });
  }
  found.sort((a, b) => a.d2 - b.d2);
  return found.slice(0, max).map(({ slot, d2 }) => ({
    uid: views.agUid[slot], slot, kind: views.agKind[slot], folk: views.folk[slot], distM: Math.sqrt(d2),
  }));
}

/**
 * Applies one resolved move from `attacker` to every target in its cone (at most m.maxTargets, nearest first).
 * Empty when nothing is in reach; then only the noise is stamped, at the attacker's tile.
 */
export function strike(
  views: KernelViews, activeCount: number, attacker: { uid: number; pos: { x: number; z: number }; yaw: number }, m: ResolvedMove,
  rng: () => number = Math.random,
): StrikeHit[] {
  const targets = findTargets(
    views, activeCount, attacker.pos.x, attacker.pos.z, attacker.yaw, m.rangeM, m.arcRad, m.maxTargets, attacker.uid,
  );
  if (targets.length === 0) {
    stampNoise(views, Math.floor(attacker.pos.x / TILE_M), Math.floor(attacker.pos.z / TILE_M), m.noiseTiles);
    return [];
  }
  const blow: Blow = { damage: m.damage, noiseTiles: m.noiseTiles, hitChance: m.hitChance };
  const out: StrikeHit[] = [];
  for (const t of targets) {
    const r = attack(views, attacker.uid, t.uid, blow, rng);
    let dx = views.agX[t.slot] * TILE_M - attacker.pos.x;
    let dz = views.agY[t.slot] * TILE_M - attacker.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) {
      dx = Math.sin(attacker.yaw); dz = Math.cos(attacker.yaw);
    } else {
      dx /= len; dz /= len;
    }
    out.push({
      ...t, kind: r.targetKind, sub: r.targetSub, hit: r.hit, killed: r.killed, dirX: dx, dirZ: dz,
      knockMps: r.hit ? m.knockMps : 0, staggerS: r.hit ? m.staggerS : 0,
    });
  }
  return out;
}

/** A move that has started: the blow lands at hitS, the clip ends at endS (seconds, the clock passed to start). */
export interface StartedMove { move: ResolvedMove; startS: number; hitS: number; endS: number }

/** Times the player's moves: start picks the move and plays it; due hands it back once when the blow should land. */
export interface MoveFighter {
  /** Starts the next move of `w` at nowS, or null while the previous move's cooldown runs. */
  start(w: ResolvedWeapon, nowS: number): StartedMove | null;
  /** The started move, once, on the first call with nowS >= hitS; otherwise null. */
  due(nowS: number): StartedMove | null;
  /** The move whose blow has not landed yet, or null. */
  pending(): StartedMove | null;
  /** Drops a pending blow (bitten into a knockdown, entering a vehicle, death). */
  cancel(): void;
}

export function createMoveFighter(rng: () => number = Math.random): MoveFighter {
  let readyAt = -Infinity;
  let pendingMove: StartedMove | null = null;
  // One picker for the weapon currently held; rebuilt whenever its key (definition + attachments) changes.
  let picker: MovePickerState | null = null;
  let pickerKey = '';
  return {
    start(w, nowS) {
      if (nowS < readyAt) return null;
      const key = w.def.id + '|' + w.attachments.map((a) => a.id).join(',');
      if (!picker || key !== pickerKey) {
        picker = createMovePicker(w.picker, rng);
        pickerKey = key;
      }
      const move = resolveMove(w, picker.next(nowS));
      const { durationS, hitAt } = clipTiming(move.move.clip);
      const started: StartedMove = { move, startS: nowS, hitS: nowS + durationS * hitAt, endS: nowS + durationS };
      readyAt = nowS + Math.max(move.cooldownS, durationS * 0.8);
      pendingMove = started;
      return started;
    },
    due(nowS) {
      if (pendingMove && nowS >= pendingMove.hitS) {
        const p = pendingMove;
        pendingMove = null;
        return p;
      }
      return null;
    },
    pending: () => pendingMove,
    cancel() { pendingMove = null; },
  };
}
