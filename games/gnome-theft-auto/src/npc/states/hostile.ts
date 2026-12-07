// Hostile pedestrians: chase the player, throw punches, give up after a while. Moved verbatim from npcs.ts (epic 7).
import { PEDESTRIANS } from '../../config';
import { SOCIAL } from '../../social/types';
import { angerFor, yawToward } from '../../anim/persona';
import type { Npc, World } from '../../types';
import { moveAlong, type Aux, type Motion, type NpcState } from '../npcState';

/** A hostile gnome gives up: back to idle, cooled down, shakes a fist and walks off. */
function endHostile(n: Npc, a: Aux): void {
  n.state = 'idle';
  a.idle = 2.5;
  a.hostileT = 0;
  a.hitT = 0;
  a.mem.anger = Math.min(a.mem.anger, 0.4);
  a.anim.play(angerFor(), { loop: false });
}

/** The hostile branch of tick(): chase, punch, or give up. Reports the motion in `m`. */
export function tickHostile(s: NpcState, n: Npc, a: Aux, dt: number, world: World, m: Motion): void {
  a.hostileT -= dt;
  const d = Math.hypot(s.curPlayerX - n.x, s.curPlayerZ - n.z);
  if (a.hostileT <= 0 || d > SOCIAL.giveUpDistance || !s.playerOnFoot) {
    endHostile(n, a);
  } else if (d > SOCIAL.swingReach * 0.9) {
    // Chase: run at the player.
    const chase = PEDESTRIANS.fleeSpeed * SOCIAL.chaseSpeedMul;
    moveAlong(n, world, dt, Math.atan2(s.curPlayerX - n.x, s.curPlayerZ - n.z), chase);
    m.moving = true;
    m.speed = chase;
  } else {
    // In reach: face the player and throw punches.
    n.yaw = yawToward(n.x, n.z, s.curPlayerX, s.curPlayerZ);
    a.swingT -= dt;
    if (a.swingT <= 0) {
      a.swingT = SOCIAL.swingEvery;
      a.anim.play('punch', { loop: false });
      a.hitT = 0.25;
    }
    if (a.hitT > 0) {
      a.hitT -= dt;
      if (a.hitT <= 0 && d <= SOCIAL.swingReach * 1.3) s.api?.onSwing?.(n);
    }
  }
}
