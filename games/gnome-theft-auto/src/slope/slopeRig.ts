// Drives one vehicle along a strip of the test terrain (slopeTerrain.ts) and records the numbers W4-4 cares about.
// Imported by tests that mock '../terrain/terrain' with mockTerrain.
import * as THREE from 'three';
import { angleDiff } from '../vehicle/collide';
import type { InputState, VehicleKind, World } from '../types';
import { slopeWorld } from './slopeTerrain';
import { createSuspension, stepSuspension } from '../vehicle/suspension';
import { createVehicle, stepVehicle } from '../vehicle/vehicles';
import { createSimDrive, stepSimDrive } from '../vehicle/simdrive';

export interface Metrics {
  /** Peak-to-peak of the body height above the ground under it, after the settle time (m). */
  bounce: number;
  /** Standard deviation of (body vertical speed minus the ground's vertical speed under it) (m/s). */
  vyDev: number;
  /** Standard deviation of the forward speed on the incline (frames with a grade over 0.05; else the last half) (m/s). */
  speedDev: number;
  /** Mean forward speed over the same frames (m/s). */
  speedEnd: number;
  /** How far the lowest height above ground fell below its median (m). */
  sink: number;
  /** Fewest wheels touching the ground in a frame after settling (sim only; 4 for arcade). */
  minWheels: number;
  /** Median height of the body above the ground (m), for reference. */
  restH: number;
  /** The mesh body spring (suspension.ts, fed as vehicles.ts feeds it): mean and standard deviation of its heave (m). */
  heaveMean: number;
  heaveDev: number;
  /** W4-4 kink: per wheel (order of the controller's wheels), the biggest gap between the wheel's lowest point at full droop and the ground (m), 0 when it always touched (sim only). */
  wheelLift: number[];
  /** Frames each wheel spent off the ground after settling (sim only). */
  liftFrames: number[];
  /** Body compression (m): the biggest spring compression of any wheel minus its median (sim only). */
  compression: number;
  /** Peak-to-peak of the chassis pitch (rad) after settling (sim only). */
  pitchSpan: number;
}

export interface RunOpts {
  kind: VehicleKind;
  sim: boolean;
  /** Start point, heading (yaw, 0 = +z, pi/2 = +x) and run length (s). */
  x: number; z: number; yaw: number; seconds?: number;
  /** Seconds to ignore at the start of the run (default 3). */
  settle?: number;
  /** Target speed (m/s). */
  speed?: number;
}

const sd = (a: number[]): number => {
  const m = a.reduce((s, x) => s + x, 0) / (a.length || 1);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length || 1));
};
const median = (a: number[]): number => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)] ?? 0;

const world = { boxes: [], half: 5000, biomeAt: () => 'desert', airfield: { x: 1e6, z: 1e6, rx: 1, rz: 1 } } as unknown as World;

export function runStrip(o: RunOpts): Metrics {
  const dt = 1 / 60;
  const seconds = o.seconds ?? 14;
  const want = o.speed ?? 8;
  const v = createVehicle(new THREE.Scene(), o.kind, o.x, o.z, o.yaw);
  v.driver = 'player';
  const sdrv = o.sim ? createSimDrive(v) : null;
  if (sdrv) v.sim = sdrv;
  const inp: InputState = {
    moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, switchGun: false, reload: false,
    radio: false, camYaw: 0, camPitch: 0,
  };
  const frames = Math.round(seconds / dt);
  const settle = Math.round((o.settle ?? 3) / dt);
  const hs: number[] = [];
  const vys: number[] = [];
  const spd: number[] = [];
  const heave: number[] = [];
  const allSpd: number[] = [];
  const susp = createSuspension();
  const suspOut = { heave: 0, pitch: 0, roll: 0 };
  let minWheels = 99;
  const lift = [0, 0, 0, 0];
  const liftFrames = [0, 0, 0, 0];
  const comp: number[] = [];
  const pitches: number[] = [];
  let prevGround = 0;
  let prevY = 0;
  for (let i = 0; i < frames; i++) {
    // Speed hold: throttle from the speed error (a plain proportional driver), steer back onto the strip's heading.
    const err = want - v.speed;
    const th = Math.max(-1, Math.min(1, 0.35 + err * 0.6));
    const steerTo = o.sim ? -1 : 1;
    const steer = Math.max(-1, Math.min(1, steerTo * 2 * angleDiff(o.yaw, v.yaw)));
    inp.moveX = steer;
    inp.moveY = th;
    if (sdrv) stepSimDrive(v, sdrv, inp, dt, world);
    else stepVehicle(v, { throttle: th, steer, lift: 0 }, dt, world);
    const bodyY = sdrv ? sdrv.ctrl.body.pos.y : v.y;
    const bx = sdrv ? sdrv.ctrl.body.pos.x : v.x;
    const bz = sdrv ? sdrv.ctrl.body.pos.z : v.z;
    // The ground "under" the body is the mean under its two axles (0.6 m either side of the centre), so a crest or a foot of a
    // slope that a rigid body must straddle does not count as a bounce.
    const ax = Math.sin(v.yaw) * 0.6, az = Math.cos(v.yaw) * 0.6;
    const g = (slopeWorld.fn(bx + ax, bz + az) + slopeWorld.fn(bx - ax, bz - az)) / 2;
    if (i >= settle) {
      hs.push(bodyY - g);
      vys.push((bodyY - prevY) / dt - (g - prevGround) / dt);
      if (sdrv) {
        minWheels = Math.min(minWheels, sdrv.ctrl.telemetry.groundedWheels);
        const tl = sdrv.ctrl.telemetry;
        const sus = sdrv.ctrl.cfg.suspension;
        const q = new THREE.Quaternion(sdrv.ctrl.body.quat.x, sdrv.ctrl.body.quat.y, sdrv.ctrl.body.quat.z, sdrv.ctrl.body.quat.w);
        let c = 0;
        tl.wheels.forEach((w, wi) => {
          c = Math.max(c, w.compression);
          if (w.grounded) return;
          const m = new THREE.Vector3(w.mount.x, w.mount.y, w.mount.z).applyQuaternion(q);
          const wx = bx + m.x, wz = bz + m.z, wy = bodyY + m.y - sus.travelM - sus.wheelRadiusM;
          lift[wi] = Math.max(lift[wi], wy - slopeWorld.fn(wx, wz));
          liftFrames[wi]++;
        });
        comp.push(c);
        pitches.push(tl.pitch);
      }
    }
    stepSuspension(susp, { dt, speed: v.speed, yaw: v.yaw, groundY: v.y, grounded: true, hop: 0 }, suspOut);
    if (i >= settle) heave.push(suspOut.heave);
    const hx = Math.sin(v.yaw), hz = Math.cos(v.yaw);
    const grade = (slopeWorld.fn(bx + hx, bz + hz) - slopeWorld.fn(bx - hx, bz - hz)) / 2;
    if (i >= settle) { allSpd.push(v.speed); if (Math.abs(grade) > 0.05) spd.push(v.speed); }
    prevGround = g;
    prevY = bodyY;
  }
  const on = spd.length > 30 ? spd : allSpd.slice(Math.floor(allSpd.length / 2));
  const rest = median(hs);
  return {
    bounce: Math.max(...hs) - Math.min(...hs),
    vyDev: sd(vys),
    speedDev: sd(on),
    speedEnd: on.reduce((s, x) => s + x, 0) / (on.length || 1),
    sink: Math.max(0, rest - Math.min(...hs)),
    minWheels: minWheels === 99 ? 4 : minWheels,
    restH: rest,
    heaveMean: heave.reduce((a, b) => a + b, 0) / (heave.length || 1),
    heaveDev: sd(heave),
    wheelLift: lift.map((x) => Math.max(0, x)),
    liftFrames,
    compression: comp.length ? Math.max(...comp) - median(comp) : 0,
    pitchSpan: pitches.length ? Math.max(...pitches) - Math.min(...pitches) : 0,
  };
}
