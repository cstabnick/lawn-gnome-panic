// Hat Watch infantry: officers and guards (spawn, movement, shooting, ragdoll knock-down). Moved verbatim from police.ts (epic 7).
import * as THREE from 'three';
import { buildHeld } from '@lawn/prefabs';
import { WATCH } from '../config';
import { clearGunArms, muzzleWorld, placeInHand, poseGunArms } from '../weapons/gunHold';
import { clampToWorld, pushOutOfBoxes } from '../vehicle/collide';
import { isPlayerHidden } from '../npc/critters';
import { groundAt, heightAt } from '../terrain/terrain';
import { runOverHit } from './runOver';
import { clearHandsUp, makeGnome, poseHandsUp, randomGnomeName, randomTownLook } from '../npc/gnomes';
import { createRagdoll, impulse, poseRagdoll, ragdollCentre, resetPose, stepRagdoll } from '../npc/ragdoll';
import type { Npc, World } from '../types';
import { lineOfSight, SEEN_DISTANCE, type Unit, type WatchEnv, type WatchState } from './watchState';

/** Body radius for collisions with boxes and the world edge. */
const BODY_R = 0.4;

/** Chasers stop this far (horizontal) from their target. */
const STOP_DISTANCE = 4;
/** Only shoot while the target is below this height. */
const SPRAY_MAX_Y = 4;
const SPRAY_INTERVAL = 0.12;
/** Guards start chasing from this far outside the base, while heat is 2+. */
const GUARD_WAKE_DISTANCE = 6;
/** A surplus officer leaves once this far from the player. */
const LEAVE_DISTANCE = 60;
const POST_EPSILON = 0.3;

const muzzleAt = new THREE.Vector3();

export function newNpc(s: WatchState, env: WatchEnv, name: string, look: Npc['look'], x: number, z: number, yaw: number, state: Npc['state']): Npc {
  return {
    id: s.nextId--, name, x, z, yaw, state,
    fleeTime: 0, fromX: x, fromZ: z, targetX: x, targetZ: z,
    look, model: makeGnome(env.scene, look),
  };
}

export function makeUnit(s: WatchState, role: Unit['role'], npc: Npc, post: { x: number; z: number } | null): Unit {
  // A pistol sits in the right hand, held the way the player holds one.
  const held = buildHeld('gta-pistol');
  placeInHand(held, 'gta-pistol', npc.model.arms.right);
  const unit: Unit = {
    npc, role, hits: 0, post, leaving: false, sprayT: SPRAY_INTERVAL, held, aimed: false,
    state: {
      position: new THREE.Vector3(npc.x, heightAt(npc.x, npc.z), npc.z),
      velocity: new THREE.Vector3(),
      facing: npc.yaw,
      grounded: true,
      jumpsUsed: 0,
    },
    rag: null,
    upFromX: npc.x,
    upFromZ: npc.z,
  };
  s.units.set(npc.id, unit);
  return unit;
}

export function knockUnit(u: Unit, vx: number, vy: number, vz: number, spin: number, fromX: number, fromZ: number): void {
  const n = u.npc;
  u.upFromX = fromX;
  u.upFromZ = fromZ;
  if (n.state === 'ragdoll' && u.rag) {
    impulse(u.rag, vx, vy, vz, spin);
    return;
  }
  const sp = n.state === 'walk' || n.state === 'flee' ? WATCH.speed : 0;
  u.rag = createRagdoll(n.x, 0, n.z, n.yaw, Math.sin(n.yaw) * sp, Math.cos(n.yaw) * sp);
  impulse(u.rag, vx, vy, vz, spin);
  n.state = 'ragdoll';
  clearHandsUp(n.model);
}

export function removeUnit(s: WatchState, env: WatchEnv, u: Unit): void {
  env.scene.remove(u.npc.model.object);
  s.units.delete(u.npc.id);
}

/** Pick a random point from `pts`, preferring ones behind the player's heading. */
export function pickBehind<T extends { x: number; z: number }>(s: WatchState, pts: T[], px: number, pz: number): T | null {
  if (pts.length === 0) return null;
  const behind = pts.filter((p) => {
    const d = Math.hypot(p.x - px, p.z - pz) || 1;
    return ((p.x - px) / d) * s.hx + ((p.z - pz) / d) * s.hz < -0.2;
  });
  const from = behind.length > 0 ? behind : pts;
  return from[Math.floor(Math.random() * from.length)];
}

export function spawnOfficer(s: WatchState, env: WatchEnv, world: World, px: number, pz: number): boolean {
  const inBand = (min: number, max: number) => world.walkPoints.filter((p) => {
    const d = Math.hypot(p.x - px, p.z - pz);
    return d >= min && d <= max;
  });
  let p = pickBehind(s, inBand(WATCH.officerSpawnMin, WATCH.officerSpawnMax), px, pz);
  if (!p) p = pickBehind(s, inBand(Math.max(25, WATCH.spawnNever), WATCH.spawnDistance + 10), px, pz);
  if (!p) return false;
  const look = randomTownLook({ hat: WATCH.hat, shirt: WATCH.coat });
  const npc = newNpc(s, env, `Officer ${randomGnomeName()}`, look, p.x, p.z, Math.atan2(px - p.x, pz - p.z), 'walk');
  makeUnit(s, 'officer', npc, null);
  return true;
}

export function spawnGuards(s: WatchState, env: WatchEnv, world: World): void {
  s.guardsMade = true;
  const base = world.base;
  for (const post of base.guardPosts) {
    const look = randomTownLook({ hat: WATCH.guardHat, shirt: WATCH.guardCoat });
    const yaw = Math.atan2(base.gateX - post.x, base.gateZ - post.z);
    const npc = newNpc(s, env, `Sentry ${randomGnomeName()}`, look, post.x, post.z, yaw, 'idle');
    makeUnit(s, 'guard', npc, { x: post.x, z: post.z });
  }
}

/** Move a unit by `step` along the unit vector (ux, uz), out of boxes and inside the world. Guards stay in the base unless fleeing. */
export function nudge(u: Unit, ux: number, uz: number, step: number, world: World): void {
  const n = u.npc;
  const wx = n.x + ux * step, wz = n.z + uz * step;
  const p = pushOutOfBoxes(wx, wz, BODY_R, world.boxes, groundAt(wx, wz, u.state.position.y));
  const c = clampToWorld(p.x, p.z, world.half, BODY_R);
  n.x = c.x;
  n.z = c.z;
  if (u.role === 'guard' && n.state !== 'flee') {
    const b = world.base;
    n.x = Math.max(b.minX + 1, Math.min(b.maxX - 1, n.x));
    n.z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, n.z));
  }
}

/** Run the model's animation for this unit at a horizontal speed. Call poseHandsUp / arm tweaks after this. */
export function animate(u: Unit, dt: number, speed: number): void {
  const n = u.npc;
  const s = u.state;
  s.position.set(n.x, groundAt(n.x, n.z, s.position.y), n.z);
  s.velocity.set(Math.sin(n.yaw) * speed, 0, Math.cos(n.yaw) * speed);
  s.facing = n.yaw;
  n.model.update(s, dt);
}

export function distToRect(world: World, x: number, z: number): number {
  const b = world.base;
  const rx = Math.max(b.minX - x, 0, x - b.maxX);
  const rz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return Math.hypot(rx, rz);
}

/** Advance one unit by dt. Returns the damage it deals to the player this frame. */
export function stepUnit(s: WatchState, env: WatchEnv, u: Unit, dt: number, world: World, px: number, pz: number, tx: number, ty: number, tz: number): number {
  const n = u.npc;
  const model = n.model;

  if (n.state === 'ragdoll') {
    const r = u.rag;
    if (!r) { n.state = 'walk'; return 0; }
    stepRagdoll(r, dt, world.boxes);
    const c = { x: 0, y: 0, z: 0 };
    ragdollCentre(r, c);
    const cl = clampToWorld(c.x, c.z, world.half, BODY_R);
    n.x = cl.x;
    n.z = cl.z;
    poseRagdoll(model, r);
    if ((r.still > 1.2 && r.age > 0.6) || r.age > 4.0) {
      u.rag = null;
      resetPose(model);
      n.yaw = Math.atan2(tx - n.x, tz - n.z);
      model.object.position.set(n.x, groundAt(n.x, n.z, u.state.position.y), n.z);
      n.state = 'walk';
    }
    return 0;
  }

  // Fast vehicles fling standing officers/guards into ragdoll.
  for (const v of env.vehicles) {
    if (v.driver === 'police' || !runOverHit(v, n.x, n.z, BODY_R, dt)) continue;
    const dx = n.x - v.x, dz = n.z - v.z;
    const sp = v.speed;
    const dir = Math.sign(sp);
    const vx = Math.sin(v.yaw) * dir, vz = Math.cos(v.yaw) * dir;
    const side = (dx * vz - dz * vx) > 0 ? 1 : -1;
    const f = Math.min(Math.abs(sp), 30);
    knockUnit(u, vx * f * 0.9 - vz * side * 2, 3 + f * 0.35, vz * f * 0.9 + vx * side * 2, 1.2 + f * 0.05, v.x, v.z);
    return 0;
  }

  if (n.state === 'flee') {
    n.fleeTime -= dt;
    if (n.fleeTime > 0) {
      let ux = n.x - n.fromX;
      let uz = n.z - n.fromZ;
      const L = Math.hypot(ux, uz);
      if (L < 1e-3) {
        ux = Math.sin(n.yaw);
        uz = Math.cos(n.yaw);
      } else {
        ux /= L;
        uz /= L;
      }
      n.yaw = Math.atan2(ux, uz);
      nudge(u, ux, uz, WATCH.speed * dt, world);
      animate(u, dt, WATCH.speed);
      poseHandsUp(model, s.time);
      return 0;
    }
    if (u.role === 'officer') {
      removeUnit(s, env, u);
      return 0;
    }
    // A guard that ran off walks back to its post now.
    n.state = 'walk';
    u.hits = 0;
    clearHandsUp(model);
  }

  if (u.leaving) {
    const dx = n.x - px;
    const dz = n.z - pz;
    const d = Math.hypot(dx, dz);
    if (d >= LEAVE_DISTANCE) {
      removeUnit(s, env, u);
      return 0;
    }
    const ux = d > 1e-3 ? dx / d : Math.sin(n.yaw);
    const uz = d > 1e-3 ? dz / d : Math.cos(n.yaw);
    n.yaw = Math.atan2(ux, uz);
    nudge(u, ux, uz, WATCH.speed * dt, world);
    n.state = 'walk';
    animate(u, dt, WATCH.speed);
    return 0;
  }

  let chase: boolean;
  if (u.role === 'officer' || u.role === 'squad') {
    chase = true;
  } else {
    const b = world.base;
    const inBase = tx > b.minX && tx < b.maxX && tz > b.minZ && tz < b.maxZ;
    chase = inBase || (s.heat >= 2 && distToRect(world, tx, tz) <= GUARD_WAKE_DISTANCE);
  }

  let moving = false;
  let spraying = false;

  if (chase) {
    const dT = Math.hypot(tx - n.x, tz - n.z);
    // An officer with no line of sight, far away, heads for the search centre instead of straight at the player.
    let gx = tx, gz = tz;
    if (u.role === 'officer' && dT > 12 && !(dT <= SEEN_DISTANCE && lineOfSight(world.boxes, n.x, n.z, tx, tz))) {
      gx = s.searchX;
      gz = s.searchZ;
    }
    const dG = Math.hypot(gx - n.x, gz - n.z);
    if (dG > STOP_DISTANCE) {
      const ux = (gx - n.x) / dG;
      const uz = (gz - n.z) / dG;
      n.yaw = Math.atan2(ux, uz);
      nudge(u, ux, uz, Math.min(WATCH.speed * dt, dG - STOP_DISTANCE), world);
      moving = true;
    }
    const d = Math.hypot(tx - n.x, tz - n.z);
    if (d <= WATCH.shootRange && ty < SPRAY_MAX_Y && !isPlayerHidden()) {
      spraying = true;
      n.yaw = Math.atan2(tx - n.x, tz - n.z);
    }
    n.targetX = tx;
    n.targetZ = tz;
  } else if (u.post) {
    const dx = u.post.x - n.x;
    const dz = u.post.z - n.z;
    const d = Math.hypot(dx, dz);
    if (d > POST_EPSILON) {
      nudge(u, dx / d, dz / d, Math.min(WATCH.speed * dt, d), world);
      n.yaw = Math.atan2(dx, dz);
      moving = true;
    } else {
      // At the post: stand facing the gate.
      n.yaw = Math.atan2(world.base.gateX - n.x, world.base.gateZ - n.z);
    }
    n.targetX = u.post.x;
    n.targetZ = u.post.z;
  }

  n.state = moving ? 'walk' : 'idle';
  animate(u, dt, moving ? WATCH.speed : 0);

  if (spraying) {
    poseGunArms(model, 'gta-pistol', { aiming: true, pitch: 0 }, u.held);
    u.aimed = true;
    u.sprayT += dt;
    if (u.sprayT >= SPRAY_INTERVAL) {
      u.sprayT = 0;
      // From the pistol in the raised hand, not from the head.
      model.object.updateMatrixWorld(true);
      muzzleWorld(u.held, muzzleAt);
      env.fx.flash(muzzleAt.x, muzzleAt.y, muzzleAt.z);
      env.fx.tracer(muzzleAt.x, muzzleAt.y, muzzleAt.z, tx, ty + 0.7, tz);
      env.onShot?.(muzzleAt.x, muzzleAt.z);
    }
    return WATCH.damagePerSecond * dt;
  }
  if (u.aimed) {
    clearGunArms(model, u.held);
    u.aimed = false;
  }
  u.sprayT = SPRAY_INTERVAL;
  return 0;
}
