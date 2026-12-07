// Per-frame mesh sync for vehicles: wheels, rotors, props, body springs and bank (moved verbatim from vehicles.ts).
import * as THREE from 'three';
import { clamp } from '../core/math';
import { FLY } from '../config';
import { setWheelPose } from '@lawn/glaze';
import { aboveGround, normalAt } from '../terrain/terrain';
import { bodyRollOf, stepBodyRoll } from './bodyRoll';
import { poseControl } from './driveGrips';
import { createSuspension, stepSuspension, type SuspensionBody } from './suspension';
import {
  BALL_ROLL_RADIUS, pivotsById, PROP_SPIN, PROP_SPIN_DOWN, ROTOR_SPIN, ROTOR_SPIN_DOWN, WHEEL_RADIUS,
} from './vehicleDamage';
import type { Vehicle } from '../types';

/** Each dressed vehicle's body springs (suspension.ts), keyed by vehicle. */
const suspensionBodies = new WeakMap<Vehicle, SuspensionBody>();
const suspensionOut = { heave: 0, pitch: 0, roll: 0 };
const SUSPENSION_REST = { heave: 0, pitch: 0, roll: 0 };
const bankQ = new THREE.Quaternion();
const BANK_AXIS = new THREE.Vector3(0, 0, 1);

/** Frame number from beginVehicleFrame (0 until app.ts calls it: then every sync steps, as in tests). */
let meshFrame = 0;
const syncedAt = new WeakMap<Vehicle, number>();
/** An online driver's yaw at their last timed sync (to read their steering off their turn rate). */
const remoteYaw = new WeakMap<Vehicle, number>();
/** Called once at the top of each game frame: the first timed syncVehicleMesh of a vehicle in it steps wheels and springs. */
export function beginVehicleFrame(): void {
  meshFrame++;
}

export function syncVehicleMesh(v: Vehicle, dt: number): void {
  const spec = v.spec;
  let pitch = 0;
  let roll = 0;
  if (v.air) {
    pitch = -v.air.pitch;
    roll = v.air.roll;
  } else if (spec.fixedWing) {
    roll = v.steerVis * 0.5;
    pitch = -clamp(v.vy / FLY.planeClimb, -1, 1) * 0.3;
  } else if (spec.flies) {
    roll = v.steerVis * 0.35;
    pitch = clamp(v.speed / spec.maxSpeed, -1, 1) * 0.15;
  }
  // Visual body roll (bodyRoll.ts, D31): a two-wheeler banks into the turn, a soft car without a rig rolls a little.
  const bank = !spec.flies && !spec.boat ? bodyRollOf(v).bank : 0;
  if (v.sim) {
    const s = v.sim;
    v.object.position.set(s.px, s.py, s.pz);
    v.object.quaternion.set(s.qx, s.qy, s.qz, s.qw);
    if (bank !== 0) v.object.quaternion.multiply(bankQ.setFromAxisAngle(BANK_AXIS, bank));
  } else {
    v.object.position.set(v.x, v.y, v.z);
    // A boat pitches and rolls on the water (boats.ts); a ground vehicle on a slope tilts onto the ground normal.
    if (v.boat) {
      pitch = -v.boat.pitch;
      roll = v.boat.roll;
    } else if (!spec.flies && aboveGround(v.x, v.y, v.z) <= 0.15) {
      const n = normalAt(v.x, v.z);
      if (n.x !== 0 || n.z !== 0) {
        const s = Math.sin(v.yaw);
        const c = Math.cos(v.yaw);
        pitch = Math.atan2(n.x * s + n.z * c, n.y);
        roll = Math.atan2(-(n.x * c - n.z * s), n.y);
      }
    }
    v.object.rotation.set(pitch, v.yaw, roll + bank, 'YXZ');
  }

  // A second timed sync of the same vehicle in one frame (traffic.ts or police.ts syncs its cars, then app.ts syncs every
  // vehicle) only places the mesh: wheels, rig and springs were already stepped, and stepping them twice spun wheels at
  // double speed.
  if (dt > 0 && meshFrame > 0) {
    if (syncedAt.get(v) === meshFrame) return;
    syncedAt.set(v, meshFrame);
  }

  if (dt > 0 && !spec.flies && !spec.boat) stepBodyRoll(v, dt);

  // An online driver's steering is not sent: read it off their turn rate (yaw -= steer * turnRate * dt), so their wheel turns and
  // their gnome's hands turn with it.
  if (v.driver === 'remote' && dt > 0) {
    const last = remoteYaw.get(v);
    remoteYaw.set(v, v.yaw);
    if (last !== undefined) {
      const dYaw = Math.atan2(Math.sin(v.yaw - last), Math.cos(v.yaw - last));
      const want = Math.abs(v.speed) > 0.3 ? clamp(-dYaw / (spec.turnRate * dt), -1, 1) : 0;
      v.steerVis += (want - v.steerVis) * Math.min(1, 8 * dt);
    }
  }
  // A plane's wheels only turn on the ground.
  if (v.air ? !v.air.airborne : (!spec.fixedWing || aboveGround(v.x, v.y, v.z) < 0.05)) v.wheelSpin += (v.speed * dt) / WHEEL_RADIUS;
  v.rig?.update(dt);
  // Body suspension (glaze rig only). dt <= 0 is a parked demo call: nothing moves.
  if (v.rig && dt > 0) {
    let body = suspensionBodies.get(v);
    if (!body) {
      body = createSuspension();
      suspensionBodies.set(v, body);
    }
    if (v.driver === 'none' && v.speed === 0) {
      // Parked and unmanned: the body goes back to rest and the next moving frame starts from fresh inputs.
      Object.assign(body, createSuspension());
      v.rig.setSuspension(SUSPENSION_REST);
    } else {
      // hopLowrider sets hopT to 0.65 s and counts it down; map it to a 0..1 sine bump over the hop.
      const hopT = v.hopT ?? 0;
      const hop = hopT > 0 ? Math.sin(Math.PI * clamp(1 - hopT / 0.65, 0, 1)) : 0;
      stepSuspension(body, {
        dt, speed: v.speed, yaw: v.yaw, groundY: v.y,
        grounded: !spec.flies && aboveGround(v.x, v.y, v.z) <= 0.15, hop,
      }, suspensionOut);
      suspensionOut.roll += bodyRollOf(v).shell;
      v.rig.setSuspension(suspensionOut);
    }
  }
  const p = pivotsById.get(v.id);
  if (!p) return;

  const steer = -v.steerVis * 0.45;
  const rig = v.rig;
  p.wheels.forEach((w, i) => {
    if (!w) return;
    if (rig) {
      setWheelPose(w, v.wheelSpin, i >= 2 ? steer : 0, rig.camberOf(i));
    } else if (i >= 2) {
      w.rotation.set(v.wheelSpin, steer, 0, 'YXZ');
    } else {
      w.rotation.x = v.wheelSpin;
    }
  });
  // The driver's control (wheel, bars, yoke...) turns about its own axis by its own lock (driveGrips.ts); the hands follow it.
  if (p.handle) poseControl(p.handle, v.kind, v.steerVis);
  if (p.steer) poseControl(p.steer, v.kind, v.steerVis);
  if (p.blade) p.blade.rotation.y = v.wheelSpin;
  if (p.ball) p.ball.rotation.x = (v.wheelSpin * WHEEL_RADIUS) / BALL_ROLL_RADIUS;
  if (p.reel) {
    if (v.kind === 'mulch-spreader') p.reel.rotation.y += dt * (Math.abs(v.speed) > 0.5 ? 8 : 1.5);
    else p.reel.rotation.x = v.wheelSpin;
  }

  const active = v.driver !== 'none' || aboveGround(v.x, v.y, v.z) > 0.05;
  if (active) p.rotorSpin = ROTOR_SPIN;
  else p.rotorSpin = Math.max(0, p.rotorSpin - ROTOR_SPIN_DOWN * dt);
  if (p.rotor) p.rotor.rotation.y += dt * p.rotorSpin;
  if (p.tailRotor) p.tailRotor.rotation.x += dt * p.rotorSpin * 1.5;

  if (active) p.propSpin += (PROP_SPIN - p.propSpin) * Math.min(1, 3 * dt);
  else p.propSpin = Math.max(0, p.propSpin - PROP_SPIN_DOWN * dt);
  if (p.prop) p.prop.rotation.z += dt * p.propSpin;
}
