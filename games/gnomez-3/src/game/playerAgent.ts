// The player's kernel agent (ctrl 2): pose written each frame, needs read back.
import type { KernelViews } from '../sim/kernelStream';
import { KIND_HUMAN } from '../world/stream/types';
import type { PlayerState } from './types';

/** All 0..100 except infection (0..255) and serum (kernel units of 8 ticks left, 0 = none). hunger/thirst/energy: 100 = fine. */
export interface Needs { hp: number; hunger: number; thirst: number; energy: number; infection: number; serum: number }

const CTRL_KERNEL_VALUE = 0;
const CTRL_PLAYER_VALUE = 2;
const TILE_M = 2;
const MAX_TILE = 65535;

/** Last slot the player was found in. Verified on every use (a slot can be reused by another agent). */
let cache: { uid: number; slot: number } | null = null;

/** uid of the living, ctrl 0, human-kind, gnome-folk agent nearest to (sceneX, sceneZ) metres, or -1. */
export function findPlayerAgent(views: KernelViews, activeCount: number, sceneX: number, sceneZ: number): number {
  const n = Math.min(activeCount, views.agUid.length);
  let best = -1;
  let bestD2 = Infinity;
  for (let i = 0; i < n; i++) {
    if (views.agKind[i] !== KIND_HUMAN) continue;
    if (views.agHp[i] <= 0) continue;
    if (views.ctrl[i] !== CTRL_KERNEL_VALUE) continue;
    if (views.folk[i] !== 0) continue;
    const dx = views.agX[i] * TILE_M - sceneX;
    const dz = views.agY[i] * TILE_M - sceneZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = views.agUid[i];
    }
  }
  return best;
}

/** A slot whose agent exists (kind != 0). Partial test fixtures without a kind plane count as live. */
function isLive(views: KernelViews, i: number): boolean {
  return !views.agKind || views.agKind[i] !== 0;
}

/** Slot holding `uid` (verified through the cache, rescanning on mismatch), or -1. Updates the cache. */
export function playerSlot(views: KernelViews, uid: number): number {
  if (cache && cache.uid === uid && views.agUid[cache.slot] === uid && isLive(views, cache.slot)) return cache.slot;
  const n = views.agUid.length;
  // A freed slot keeps its uid (kind 0), and a window snapshot or move can leave a stale copy at a lower or higher index:
  // prefer the live one, fall back to the first dead match (a gnome that died keeps its record until reused).
  let dead = -1;
  for (let i = 0; i < n; i++) {
    if (views.agUid[i] !== uid) continue;
    if (isLive(views, i)) {
      cache = { uid, slot: i };
      return i;
    }
    if (dead < 0) dead = i;
  }
  cache = dead >= 0 ? { uid, slot: dead } : null;
  return dead;
}

/** Sets ctrl 2 on the slot holding `uid`. Throws if there is no such live agent. */
export function bindPlayer(views: KernelViews, uid: number): void {
  const slot = playerSlot(views, uid);
  if (slot < 0 || views.agHp[slot] === 0) throw new Error(`bindPlayer: no live agent ${uid}`);
  views.ctrl[slot] = CTRL_PLAYER_VALUE;
}

/** Sets ctrl 0 on the slot holding `uid` (no-op if gone). */
export function unbindPlayer(views: KernelViews, uid: number): void {
  const slot = playerSlot(views, uid);
  if (slot >= 0) views.ctrl[slot] = CTRL_KERNEL_VALUE;
  cache = null;
}

/** Writes p.pos (scene-local metres) as the agent's tile position (agX = pos.x / 2) and p.vel as agVx/agVy (tiles per tick = m/s / 2). originX/originY are ignored. */
export function writePlayer(views: KernelViews, p: PlayerState, originX: number, originY: number): void {
  void originX; void originY;
  const slot = playerSlot(views, p.uid);
  if (slot < 0) return;
  views.agX[slot] = p.pos.x / TILE_M;
  views.agY[slot] = p.pos.z / TILE_M;
  views.agVx[slot] = p.vel.x / TILE_M;
  views.agVy[slot] = p.vel.z / TILE_M;
  views.agTargetX[slot] = clampTile(Math.floor(p.pos.x / TILE_M));
  views.agTargetY[slot] = clampTile(Math.floor(p.pos.z / TILE_M));
  views.ctrl[slot] = CTRL_PLAYER_VALUE;
}

export function readNeeds(views: KernelViews, uid: number): Needs {
  const slot = playerSlot(views, uid);
  if (slot < 0) return { hp: 0, hunger: 0, thirst: 0, energy: 0, infection: 0, serum: 0 };
  return {
    hp: views.agHp[slot],
    hunger: views.agHunger[slot],
    thirst: views.agThirst[slot],
    energy: views.agEnergy[slot],
    infection: views.agInfection[slot],
    serum: views.serum[slot],
  };
}

function clampTile(t: number): number {
  return Math.min(MAX_TILE, Math.max(0, t));
}
