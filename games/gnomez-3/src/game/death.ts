// Death detection and the rise of the body as a Hatless.
import type { KernelViews } from '../sim/kernelStream';
import { playerSlot } from './playerAgent';

const KIND_DEAD = 0, KIND_ZOMBIE = 2;
const SUBKIND_RUNNER = 1;
const CTRL_KERNEL = 0;
const RISE_HP = 85;
const CHANCE_PLAIN = 0.35;
const CHANCE_INFECTED = 0.8;

export interface DeathInfo { cause: string; turned: boolean /* became Hatless by infection */; hpZero: boolean }

export interface DeathWatch {
  /** Call each frame. Returns null while alive; the first frame the bound agent is dead or turned returns DeathInfo, then keeps returning the same object. */
  check(views: KernelViews, uid: number): DeathInfo | null;
  reset(): void;
}

export function createDeathWatch(): DeathWatch {
  let watchUid = -1;
  let fired: DeathInfo | null = null;
  // Last alive-frame facts, kept because the slot is cleared or reused after death.
  let seen = false;
  let lastHunger = 0, lastThirst = 0, lastInfection = 0;

  function reset(): void {
    watchUid = -1;
    fired = null;
    seen = false;
    lastHunger = 0; lastThirst = 0; lastInfection = 0;
  }

  return {
    check(views, uid) {
      if (uid !== watchUid) reset();
      watchUid = uid;
      if (fired) return fired;

      const slot = playerSlot(views, uid);
      if (slot >= 0 && views.agKind[slot] === KIND_ZOMBIE) {
        fired = { cause: 'bitten and turned', turned: true, hpZero: views.agHp[slot] === 0 };
        return fired;
      }
      const dead = slot < 0 || views.agKind[slot] === KIND_DEAD || views.agHp[slot] === 0;
      if (!dead) {
        seen = true;
        lastHunger = views.agHunger[slot];
        lastThirst = views.agThirst[slot];
        lastInfection = views.agInfection[slot];
        return null;
      }

      // Dead: use the last alive facts; if the watch never saw the agent alive, read what is left.
      let hunger = lastHunger, thirst = lastThirst, infection = lastInfection;
      if (!seen && slot >= 0) {
        hunger = views.agHunger[slot];
        thirst = views.agThirst[slot];
        infection = views.agInfection[slot];
      }
      const hpZero = slot < 0 ? true : views.agHp[slot] === 0;
      let cause: string;
      if (hunger === 0) cause = 'starved';
      else if (thirst === 0) cause = 'thirst';
      else if (infection > 0) cause = 'bitten';
      else cause = 'shattered';
      fired = { cause, turned: false, hpZero };
      return fired;
    },
    reset,
  };
}

/**
 * Rise: the body becomes a Hatless. If the agent is already KIND_ZOMBIE (turned) set ctrl 0 so the kernel and near tier take it.
 * If it is KIND_DEAD (0) and the slot still holds the uid, rise with probability `chance` (default 0.35, 0.8 when infected).
 * Returns true when the body is a Hatless now.
 */
export function riseAsHatless(
  views: KernelViews,
  uid: number,
  wasInfected: boolean,
  chance: number = wasInfected ? CHANCE_INFECTED : CHANCE_PLAIN,
  rng: () => number = Math.random,
): boolean {
  const slot = playerSlot(views, uid);
  if (slot < 0) return false;
  const kind = views.agKind[slot];
  if (kind === KIND_ZOMBIE) {
    views.ctrl[slot] = CTRL_KERNEL;
    return true;
  }
  if (kind !== KIND_DEAD) return false;
  if (rng() >= chance) return false;
  views.agKind[slot] = KIND_ZOMBIE;
  views.agSubkind[slot] = SUBKIND_RUNNER;
  views.agHp[slot] = RISE_HP;
  views.agInfection[slot] = 0;
  views.ctrl[slot] = CTRL_KERNEL;
  return true;
}

