// Walking pedestrians: walk to the target, then idle, pair up or stand. Moved verbatim from npcs.ts (epic 7).
import { biomeAt, PEDESTRIANS } from '../../config';
import { PAIR_GAP } from '../../anim/types';
import { idleFor, pairFor, yawToward } from '../../anim/persona';
import type { Npc, World } from '../../types';
import { getAux, moveAlong, pickTarget, resetStuck, STUCK_DIST, STUCK_WINDOW, type Aux, type Motion, type NpcState } from '../npcState';

/** Distance at which a walking gnome counts as arrived. */
const ARRIVE_DIST = 0.6;
const IDLE_MIN = 1;
const IDLE_MAX = 4;
/** Chance a pedestrian that arrives at a spot (and is not crowded) plays an idle loop, and its idle length then. */
const IDLE_ANIM_CHANCE = 0.7;
const IDLE_ANIM_MIN = 2.5;

/** An idle gnome within reach that is free to pair up with n, or null. */
function pairPartner(s: NpcState, n: Npc): Npc | null {
  for (const o of s.list) {
    if (o === n || o.state !== 'idle' || o.quest || o.calm) continue;
    const ao = getAux(s, o);
    if (ao.anim.current?.pair || ao.idle < 1.5) continue;
    if (Math.hypot(o.x - n.x, o.z - n.z) < PAIR_GAP + 1.3) return o;
  }
  return null;
}

/** n and o face each other and do a pair animation for a few seconds. */
function startPair(s: NpcState, n: Npc, a: Aux, o: Npc): void {
  const ao = getAux(s, o);
  const [mine, theirs] = pairFor(a.persona, ao.persona);
  n.yaw = yawToward(n.x, n.z, o.x, o.z);
  o.yaw = yawToward(o.x, o.z, n.x, n.z);
  n.state = 'idle';
  a.idle = 3 + Math.random() * 2;
  ao.idle = a.idle;
  a.anim.play(mine, { loop: true });
  ao.anim.play(theirs, { loop: true });
}

/** The walk branch of tick(): walk to the target, or stop there. Reports the motion in `m`. */
export function tickWalk(s: NpcState, n: Npc, a: Aux, dt: number, world: World, crowded: boolean, m: Motion): void {
  const dx = n.targetX - n.x;
  const dz = n.targetZ - n.z;
  if (Math.hypot(dx, dz) < ARRIVE_DIST) {
    n.state = 'idle';
    a.idle = crowded ? 0.35 : IDLE_MIN + Math.random() * (IDLE_MAX - IDLE_MIN);
    const partner = !n.quest && Math.random() < 0.6 ? pairPartner(s, n) : null;
    if (partner) {
      startPair(s, n, a, partner);
    } else if (!crowded && Math.random() < IDLE_ANIM_CHANCE) {
      a.anim.play(idleFor(a.persona, biomeAt(n.x, n.z)), { offset: Math.random() });
      a.idle = Math.max(a.idle, IDLE_ANIM_MIN);
    } else {
      a.anim.stop();
    }
  } else {
    moveAlong(n, world, dt, Math.atan2(dx, dz), PEDESTRIANS.walkSpeed * a.speedMul);
    m.moving = true;
    m.speed = PEDESTRIANS.walkSpeed * a.speedMul;
    a.stuckT += dt;
    if (a.stuckT >= STUCK_WINDOW) {
      if (Math.hypot(n.x - a.anchorX, n.z - a.anchorZ) < STUCK_DIST) pickTarget(n, world, s.list);
      resetStuck(n, a);
    }
  }
}
