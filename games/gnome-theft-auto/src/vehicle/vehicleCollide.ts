// Vehicle-vehicle bumps, NPC chassis lookup and bump slides (moved verbatim from vehicles.ts).
import * as THREE from 'three';
import { play } from '../engine/audio';
import { capsuleGap, clampToWorld, sweepCapsuleBoxes, vehicleCapsule, wallBounce } from './collide';
import { CRASH_MIN, CRASH_SCALE, damageVehicle, knockParts, pivotsById } from './vehicleDamage';
import type { SimDrive } from './simdrive';
import type { Vehicle, World } from '../types';

// ---- Vehicle-vehicle collisions: weight decides who gets thrown ---------------------------------------------------------
/** How bouncy a bump is (0 = stick, 1 = perfect bounce). */
const BUMP_RESTITUTION = 0.4;
/** Sideways slide from a bump dies off at this rate per second (tyres grip). */
const KNOCK_GRIP = 4.5;
const SPIN_GRIP = 3;
const SPIN_MAX = 4;
/** A bump never throws a vehicle backwards faster than this. */
const REBOUND_MAX = 10;

/** A vehicle's ground velocity: the sim chassis's own, or heading * speed plus any bump slide (a parked one only slides). */
/**
 * NPC cars on the sim chassis keep their chassis outside the vehicle (npcChassis.ts registers the lookup, so this module
 * does not import it): bumps must push that body, as they push the player's v.sim (HB3: they only set v.speed and
 * v.knock, which the chassis ignored from a standstill and sideways, so a car shunted by the player barely moved).
 */
let npcChassisLookup: (v: Vehicle) => SimDrive | undefined = () => undefined;
export function setNpcChassisLookup(fn: (v: Vehicle) => SimDrive | undefined): void {
  npcChassisLookup = fn;
}
/** The sim chassis driving v: the player's (v.sim) or an NPC's, or undefined on the arcade model. */
export function chassisOf(v: Vehicle): SimDrive | undefined {
  return v.sim ?? npcChassisLookup(v);
}

function groundVel(v: Vehicle): { x: number; z: number } {
  const sd = chassisOf(v);
  if (sd) return { x: sd.ctrl.body.vel.x, z: sd.ctrl.body.vel.z };
  const k = v.knock;
  // Nobody is driving it, so it only moves when something shoves it.
  if (v.driver === 'none') return { x: k ? k.x : 0, z: k ? k.z : 0 };
  return { x: Math.sin(v.yaw) * v.speed + (k ? k.x : 0), z: Math.cos(v.yaw) * v.speed + (k ? k.z : 0) };
}

/** Change a vehicle's velocity by (dx, dz) and kick its spin: the part along its heading changes its speed, the rest slides it. */
function kick(v: Vehicle, dx: number, dz: number, spinKick: number): void {
  if (v.driver === 'remote') return;
  const sd = chassisOf(v);
  if (sd) {
    const b = sd.ctrl.body;
    b.vel.x += dx;
    b.vel.z += dz;
    b.angVel.y = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, b.angVel.y + spinKick));
    return;
  }
  const fx = Math.sin(v.yaw);
  const fz = Math.cos(v.yaw);
  const k = v.knock ?? (v.knock = { x: 0, z: 0, spin: 0 });
  if (v.driver === 'none') {
    // A parked vehicle has no engine to change its speed: the whole shove is a slide that the tyres soon stop.
    k.x += dx;
    k.z += dz;
    k.spin = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, k.spin + spinKick));
    return;
  }
  const along = dx * fx + dz * fz;
  v.speed = Math.max(-REBOUND_MAX, Math.min(v.spec.maxSpeed, v.speed + along));
  k.x += dx - along * fx;
  k.z += dz - along * fz;
  k.spin = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, k.spin + spinKick));
}

/** Game-time clock (ms) for the crash-damage debounce (Vehicle.lastHit). Starts high so a fresh lastHit of 0 never blocks. */
let bumpClockMs = 1e6;

/**
 * Push overlapping vehicles apart (heavier moves less), then trade momentum along the contact normal: a combine barely
 * notices a push-bike, which gets thrown back, slid sideways and spun; two equals bounce off each other. A hit off-centre
 * (the contact is nearer a vehicle's front than its middle) also turns it. Ground distance and height both matter.
 */
export function collideVehicles(list: Vehicle[], dt = 1 / 60): void {
  // The crash-damage debounce runs on game time (E27): it used performance.now(), so a slow or loaded machine (fewer
  // frames per wall second) took more damage per simulated minute, and headless sims gave different answers per run.
  if (Number.isFinite(dt) && dt > 0) bumpClockMs += dt * 1000;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      const ca = vehicleCapsule(a.spec), cb = vehicleCapsule(b.spec);
      const rr = ca.r + cb.r;
      if (Math.abs(a.y - b.y) >= 1.5) continue;

      // Relative position of b from a now (p1) and at the start of the frame (p0), from the frame's velocities.
      const va = groundVel(a);
      const vb = groundVel(b);
      const p1x = b.x - a.x, p1z = b.z - a.z;
      const sgx = (vb.x - va.x) * dt, sgz = (vb.z - va.z) * dt; // p1 - p0
      const p0x = p1x - sgx, p0z = p1z - sgz;
      // Closest distance from the origin (a's centre) to the segment p0 -> p1: they may have passed through each other this frame.
      const seg2 = sgx * sgx + sgz * sgz;
      const t = seg2 > 1e-12 ? Math.max(0, Math.min(1, -(p0x * sgx + p0z * sgz) / seg2)) : 0;
      const cxp = p0x + sgx * t, czp = p0z + sgz * t;
      const gap = capsuleGap(a.x, a.z, a.yaw, ca, b.x, b.z, b.yaw, cb);
      const crossed = Math.hypot(cxp, czp) < rr;
      if (gap.dist >= rr && !crossed) continue;

      // Contact normal (from a to b): the capsules' closest points; when only the centres crossed this frame (a tunnel), from p0.
      let nx = gap.nx;
      let nz = gap.nz;
      let overlap = rr - gap.dist;
      const d = Math.hypot(p1x, p1z);
      if (gap.dist >= rr || p0x * p1x + p0z * p1z < 0 || d < 1e-6) {
        const p0l = Math.hypot(p0x, p0z);
        if (p0l > 1e-6) {
          nx = p0x / p0l; nz = p0z / p0l;
          overlap = rr - (p1x * nx + p1z * nz);
        }
      }

      const ma = a.spec.mass;
      const mb = b.spec.mass;
      const total = ma + mb;
      // Each vehicle moves by its share m_other / (ma + mb) of the overlap, directly away from the other.
      if (overlap > 0) {
        const sa = (overlap * mb) / total;
        const sb = (overlap * ma) / total;
        a.x -= nx * sa;
        a.z -= nz * sa;
        b.x += nx * sb;
        b.z += nz * sb;
      }

      // Closing speed along the contact normal, before the bump.
      const closingN = (va.x - vb.x) * nx + (va.z - vb.z) * nz;
      if (closingN > 0) {
        // Impulse magnitude for an inelastic-ish bump between two masses; each takes its share of the velocity change.
        const jImp = ((1 + BUMP_RESTITUTION) * closingN) / (1 / ma + 1 / mb);
        // Torque from the contact sitting toward each vehicle's front: lever arm r = 0.6 r_a along its heading (towards the hit) + 0.4 r_a along the normal.
        const spinOf = (v: Vehicle, sx: number, sz: number, jx: number, jz: number): number => {
          const fx = Math.sin(v.yaw);
          const fz = Math.cos(v.yaw);
          const front = fx * sx + fz * sz >= 0 ? 1 : -1;
          const r = v.spec.radius;
          const rx = fx * r * 0.6 * front + sx * r * 0.4;
          const rz = fz * r * 0.6 * front + sz * r * 0.4;
          // y component of r x J (positive = yaw increases), over the moment of inertia m r^2 / 2.
          return (0.25 * (rz * jx - rx * jz)) / (0.5 * v.spec.mass * r * r);
        };
        // a is hit from the b side (+n) and pushed along -n; b the other way.
        kick(a, (-jImp * nx) / ma, (-jImp * nz) / ma, spinOf(a, nx, nz, -jImp * nx, -jImp * nz));
        kick(b, (jImp * nx) / mb, (jImp * nz) / mb, spinOf(b, -nx, -nz, jImp * nx, jImp * nz));
      }

      // Damage follows the closing speed along the contact normal (before the bump), so grazing a car going the same way
      // costs nothing. The heavier vehicle hurts the lighter one more.
      const closing = Math.max(0, closingN);
      const now = bumpClockMs;
      if (closing > CRASH_MIN && now - Math.max(a.lastHit, b.lastHit) > 400) {
        const dmg = (closing - CRASH_MIN) / (CRASH_SCALE * 1.4);
        damageVehicle(a, dmg * (2 * mb) / total);
        damageVehicle(b, dmg * (2 * ma) / total);
        a.lastHit = now;
        b.lastHit = now;
        // The normal points from a to b: a is hit on its b side (+n), b on its a side (-n).
        knockParts(a, nx, nz, closing);
        knockParts(b, -nx, -nz, closing);
        if (a.driver === 'player' || b.driver === 'player') play('bump');
      }
    }
  }
}

/** Let bumped vehicles slide and spin for a moment (sideways motion and a turn the tyres soon kill), stopped by buildings. */
export function stepKnock(list: Vehicle[], dt: number, world: World): void {
  for (const v of list) {
    const k = v.knock;
    if (!k) continue;
    if (v.driver === 'remote' || v.exploded) { v.knock = undefined; continue; }
    if (Math.abs(k.x) + Math.abs(k.z) + Math.abs(k.spin) < 0.05) { v.knock = undefined; continue; }
    const x0 = v.x, z0 = v.z;
    v.x += k.x * dt;
    v.z += k.z * dt;
    v.yaw += k.spin * dt;
    const sw = sweepCapsuleBoxes(x0, z0, v.x, v.z, v.yaw, vehicleCapsule(v.spec), world.boxes, v.y);
    v.x = sw.x;
    v.z = sw.z;
    if (sw.hit) {
      const b = wallBounce(k.x, k.z, sw.nx, sw.nz);
      k.x = b.vx;
      k.z = b.vz;
      knockParts(v, -sw.nx, -sw.nz, b.impact);
    }
    const kept = clampToWorld(v.x, v.z, world.half, v.spec.radius);
    v.x = kept.x;
    v.z = kept.z;
    const fk = Math.exp(-KNOCK_GRIP * dt);
    const fs = Math.exp(-SPIN_GRIP * dt);
    k.x *= fk;
    k.z *= fk;
    k.spin *= fs;
  }
}

export function removeVehicle(scene: THREE.Scene, v: Vehicle): void {
  v.rig?.dispose();
  scene.remove(v.object);
  pivotsById.delete(v.id);
}
