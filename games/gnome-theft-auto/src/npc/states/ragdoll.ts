// Knocked-down pedestrians: the ragdoll state (knock, tumble, get up or run). Moved verbatim from npcs.ts (epic 7).
import { clampToWorld } from '../../vehicle/collide';
import { PEDESTRIANS } from '../../config';
import { heightAt } from '../../terrain/terrain';
import type { Npc, World } from '../../types';
import { createRagdoll, impulse, poseRagdoll, ragdollCentre, resetPose, stepRagdoll } from '../ragdoll';
import { clearHandsUp } from '../gnomes';
import { BODY_R, resetStuck, rnd, startFlee, type Aux } from '../npcState';

/** A downed gnome gets up after lying this still for this long, or after RAGDOLL_MAX seconds in all. */
const RAGDOLL_LIE = 1.1;
const RAGDOLL_MAX = 7;
/** A knock slower than this (m/s) leaves a gnome dazed rather than running. */
const SOFT_KNOCK = 9;

export function knockNpc(n: Npc, a: Aux, vx: number, vy: number, vz: number, spin: number, fromX: number, fromZ: number): boolean {
  a.upFromX = fromX;
  a.upFromZ = fromZ;
  a.knock = Math.max(n.state === 'ragdoll' ? a.knock : 0, Math.hypot(vx, vy, vz));
  if (n.state === 'ragdoll' && a.rag) {
    impulse(a.rag, vx, vy, vz, spin);
    return false;
  }
  const sp = n.state === 'flee' ? PEDESTRIANS.fleeSpeed : 0;
  a.anim.cancel(n.model);
  a.panic = false;
  a.rag = createRagdoll(n.x, heightAt(n.x, n.z), n.z, n.yaw, Math.sin(n.yaw) * sp, Math.cos(n.yaw) * sp);
  impulse(a.rag, vx, vy, vz, spin);
  n.state = 'ragdoll';
  clearHandsUp(n.model);
  return true;
}

/** The ragdoll branch of tick(): tumble the skeleton, then get up (dazed, hostile again, or running). */
export function tickRagdoll(n: Npc, a: Aux, dt: number, world: World): void {
  const r = a.rag;
  if (!r) { n.state = 'walk'; return; }
  stepRagdoll(r, dt, world.boxes);
  const c = { x: 0, y: 0, z: 0 };
  ragdollCentre(r, c);
  const cl = clampToWorld(c.x, c.z, world.half, BODY_R);
  n.x = cl.x;
  n.z = cl.z;
  poseRagdoll(n.model, r);
  // Up again once it has lain still, or after a long tumble.
  if ((r.still > RAGDOLL_LIE && r.age > 0.6) || r.age > RAGDOLL_MAX) {
    a.rag = null;
    resetPose(n.model);
    n.yaw = Math.atan2(n.x - a.upFromX, n.z - a.upFromZ);
    n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
    resetStuck(n, a);
    // A hostile gnome that was still in its fight gets up swinging again.
    if (a.hostileT > 0 && !n.calm) {
      n.state = 'hostile';
      a.anim.play('get-up', { loop: false });
    // A soft knock (a nudge, a slow bump), a calm gnome, or now and then anyone: get up dazed and stay put. Else run.
    } else if (n.calm || a.knock < SOFT_KNOCK || Math.random() < 0.3) {
      n.state = 'idle';
      a.idle = 4;
      const after = rnd(['dizzy', 'dust-off', 'shake-fist', 'hurt-arm', 'dust-hat'] as const);
      a.anim.play('get-up', { onEnd: () => { if (n.state === 'idle') a.anim.play(after, { loop: false }); } });
    } else {
      startFlee(n, a, a.upFromX, a.upFromZ);
    }
    a.knock = 0;
  }
}
