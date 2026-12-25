// E8.2 The chassis: forks games/gnome-theft-auto/src/handling.ts (vehicleConfig, profiles) and simdrive.ts (createChassis,
// stepChassis, SUSPENSION_GAME, SIM_AIR, SIM_HUG) with GTA's default driving mode, Casual (no overrides on the casual preset).
// Dropped from GTA: other modes, garage, skim, damage, audio, debris. Rule: do not change a number without the parity test
// (E8.6, drive.parity.test.ts): driving must feel exactly like GTA's Casual model.
import {
  PRESETS, VehicleController, clampTuning, qRotate, qYaw, retuneDirectDrive, scaleConfig, tuneVehicle, v3, withOverrides,
  type GroundProbe, type TuningRanges, type TuningValues, type VehicleConfig, type VehicleInput,
} from '@lawn/vehicle';
import type { Box } from '../view/buildings';
import { sweepCapsule, vehicleCapsule, wallBounce } from './groundProbe';
import { VEHICLE_SPECS, type Vehicle, type VehicleKind, type VehicleSpec } from './vehicles';

/** A reference car is about this long (m); a vehicle's collision radius scales the whole family from it (GTA REFERENCE_RADIUS). */
const REFERENCE_RADIUS = 2.3;

interface Profile { stock: Partial<TuningValues>; ranges: TuningRanges }
/** GTA PROFILES for the 8 kinds GnomeZ 3 has. */
const PROFILES: Partial<Record<VehicleKind, Profile>> = {
  'push-bike': {
    stock: { acceleration: 1.1, grip: 0.95, balance: -0.1, steering: 1.15, assists: 0.85, handbrake: 1.2, stiffness: 0.9, comHeight: 1.15 },
    ranges: { grip: [0.7, 1.3], balance: [-0.5, 0.4], steering: [0.8, 1.4], assists: [0, 1.6], mass: [0.8, 1.3], comHeight: [0.9, 1.4] },
  },
  'ride-on': {
    stock: { balance: 0.1 },
    ranges: { balance: [-0.4, 0.6], steering: [0.7, 1.4], assists: [0.2, 1.8] },
  },
  'zero-turn': {
    stock: { grip: 1.1, balance: -0.1, steering: 1.3, assists: 0.85, brakes: 1.1, handbrake: 1.3, stiffness: 1.1, comHeight: 0.9 },
    ranges: { grip: [0.8, 1.4], balance: [-0.5, 0.5], steering: [0.9, 1.5], assists: [0, 1.6], topSpeed: [0.7, 1.4], acceleration: [0.7, 1.6] },
  },
  'golf-cart': {
    stock: { grip: 1.1, balance: 0.1, steering: 1.05, assists: 1.2, stiffness: 1.0, comHeight: 1.0 },
    ranges: { grip: [0.8, 1.4], balance: [-0.3, 0.5], steering: [0.8, 1.3], assists: [0.4, 1.8], stiffness: [0.7, 1.3], comHeight: [0.85, 1.3] },
  },
  'pot-rod': {
    stock: { grip: 0.9, balance: -0.2, steering: 1.2, assists: 0.8, stiffness: 0.85, comHeight: 1.1 },
    ranges: { grip: [0.7, 1.2], balance: [-0.5, 0.3], steering: [0.8, 1.4], assists: [0, 1.5], stiffness: [0.7, 1.2] },
  },
  'ranger-buggy': {
    stock: { grip: 1.15, balance: 0.05, steering: 1.1, assists: 1.1, stiffness: 1.1, comHeight: 0.95 },
    ranges: { grip: [0.8, 1.5], balance: [-0.4, 0.5], steering: [0.8, 1.4], assists: [0.3, 1.8], stiffness: [0.8, 1.4], comHeight: [0.85, 1.3] },
  },
  'euro-hatch': {
    stock: { grip: 1.1, balance: 0.05, steering: 1.25, assists: 1.1, stiffness: 1.05, comHeight: 0.95 },
    ranges: { grip: [0.8, 1.4], balance: [-0.4, 0.5], steering: [0.9, 1.5], assists: [0.3, 1.8], stiffness: [0.8, 1.3], comHeight: [0.85, 1.3] },
  },
  'hoa-van': {
    stock: { grip: 1.1, balance: 0.1, steering: 1.05, assists: 1.15, brakes: 1.1, stiffness: 1.1, comHeight: 0.88 },
    ranges: { grip: [0.85, 1.35], balance: [-0.3, 0.5], steering: [0.75, 1.3], assists: [0.5, 1.7] },
  },
};
const FALLBACK: Profile = { stock: {}, ranges: {} };
const profileFor = (kind: VehicleKind): Profile => PROFILES[kind] ?? FALLBACK;

/** Stock setup per kind (GTA PROFILES[kind].stock and ranges for the 8 kinds); exported for the parity test. */
export function stockSetupOf(kind: VehicleKind): Record<string, number> {
  const p = profileFor(kind);
  return { ...clampTuning(p.stock, p.ranges) };
}
export const SUSPENSION_GAME = { bumpDamper: 1.4, reboundDamper: 0.8 };

/** GTA's centre-of-mass multiplier at ride height 0: the stock comHeight inside the global limits. */
function comHeightFor(kind: VehicleKind): number {
  return clampTuning({ comHeight: profileFor(kind).stock.comHeight ?? 1 }).comHeight;
}

/** The chassis config WITHOUT the game damper factors: GTA's `vehicleConfig(spec, CASUAL, stockSetup(kind), 0)`. */
export function baseVehicleConfig(spec: VehicleSpec): VehicleConfig {
  let cfg = scaleConfig(withOverrides(PRESETS.casual, {}), spec.radius / REFERENCE_RADIUS, { suspension: 'geometric' });
  cfg = withOverrides(cfg, { drivetrain: { mode: 'DirectDrive' }, mobileInput: { autoAccelerate: false } });
  cfg = retuneDirectDrive(cfg, spec.maxSpeed, spec.accel);
  const p = profileFor(spec.kind);
  const values: TuningValues = { ...clampTuning(clampTuning(p.stock, p.ranges), p.ranges), comHeight: comHeightFor(spec.kind) };
  return tuneVehicle(cfg, values, { topSpeedMs: spec.maxSpeed, accelMs2: spec.accel });
}

/** The chassis config of one vehicle: GTA's `vehicleConfig(spec, CASUAL tune, stockSetup(kind), 0)` plus SUSPENSION_GAME damper factors. */
export function vehicleConfig(spec: VehicleSpec): VehicleConfig {
  const cfg = baseVehicleConfig(spec);
  cfg.suspension.bumpDamperNsPerM *= SUSPENSION_GAME.bumpDamper;
  cfg.suspension.reboundDamperNsPerM *= SUSPENSION_GAME.reboundDamper;
  return cfg;
}

/** What stepChassis needs from the world. All scene-local metres. */
export interface DriveWorld {
  heightAt(x: number, z: number): number;
  boxes: readonly Box[];
  /** Window-local tile blocked (water, wall, fence, tree, out of window). */
  tileBlocked(tx: number, ty: number): boolean;
  /** The ground probe over heightAt (createGroundProbe). */
  probe: import('@lawn/vehicle').GroundProbe;
}
export interface Chassis {
  ctrl: VehicleController;
  /** Interpolated chassis pose for the mesh (object origin at road level). */
  px: number; py: number; pz: number; qx: number; qy: number; qz: number; qw: number;
  /** What the game saw last frame, to notice outside changes (teleports, window shifts). */
  lastX: number; lastZ: number; lastSpeed: number;
  tippedT: number; airT?: number; settleT?: number;
}
export interface DriveEvents {
  /** Speed into a wall this frame, m/s (0 = no hit). */
  impact: number;
  /** True on the frame a tipped vehicle was stood back up. */
  righted: boolean;
  /** Seconds with no wheel on the ground. */
  airT: number;
}
/** Edge of the 4096 m window: the chassis stays inside [radius, WINDOW - radius]. */
const WINDOW_M = 4096;

/**
 * VehicleController.place() finds the road by casting down from 50 m above the spot. While placing, the cast starts at most this
 * far above the ground we mean (placeCap), so a deck higher up is never reached (GTA PLACE_LIFT).
 */
const PLACE_LIFT = 1.5;

function guarded(probe: GroundProbe, cap: { y: number | null }): GroundProbe {
  return {
    cast(origin, dir, maxDist) {
      const o = cap.y !== null && origin.y > cap.y ? { x: origin.x, y: cap.y, z: origin.z } : origin;
      return probe.cast(o, dir, maxDist);
    },
  };
}
const placeCaps = new WeakMap<VehicleController, { y: number | null }>();

function placeOn(ctrl: VehicleController, x: number, groundY: number, z: number, yaw: number, speed: number): void {
  const cap = placeCaps.get(ctrl)!;
  cap.y = groundY + PLACE_LIFT;
  try { ctrl.place(v3(x, groundY, z), yaw, speed); } finally { cap.y = null; }
}

/** Lowest the chassis's centre of mass may sit above the terrain (m). */
const SIM_FLOOR = 0.08;
/** Tipped past this many degrees for RIGHT_AFTER seconds: stood back up where it is. */
const TIPPED_DEG = 70;
const RIGHT_AFTER = 1.5;

/** Airtime and landing tuning (GTA SIM_AIR). */
export const SIM_AIR = { airGravity: 9, landingRebound: 0.25, landingSettle: 0.35 };
/** Ground-following at a grade break (GTA SIM_HUG). */
export const SIM_HUG = { maxGap: 0.45, maxRel: 3, rate: 18, probe: 0.3, maxRelGrounded: 1 };

function applyAir(ch: Chassis, dt: number, world: DriveWorld): void {
  const body = ch.ctrl.body;
  const wheels = ch.ctrl.telemetry.groundedWheels;
  const g = world.heightAt(body.pos.x, body.pos.z);
  if (body.pos.y - g < SIM_HUG.maxGap) {
    const hs = Math.hypot(body.vel.x, body.vel.z);
    let groundVy = 0;
    if (hs > 0.5) {
      const hx = body.vel.x / hs, hz = body.vel.z / hs;
      const half = ch.ctrl.cfg.chassis.wheelbaseM / 2;
      const grade = (cx: number, cz: number): number =>
        (world.heightAt(cx + hx * SIM_HUG.probe, cz + hz * SIM_HUG.probe) - world.heightAt(cx - hx * SIM_HUG.probe, cz - hz * SIM_HUG.probe)) / (2 * SIM_HUG.probe);
      groundVy = hs * (grade(body.pos.x + hx * half, body.pos.z + hz * half) + grade(body.pos.x - hx * half, body.pos.z - hz * half)) / 2;
    }
    if (Math.abs(body.vel.y - groundVy) < (wheels >= 4 ? SIM_HUG.maxRelGrounded : SIM_HUG.maxRel)) body.vel.y += (groundVy - body.vel.y) * Math.min(1, SIM_HUG.rate * dt);
  }
  if (wheels === 0) {
    body.vel.y -= SIM_AIR.airGravity * dt;
    ch.airT = (ch.airT ?? 0) + dt;
    return;
  }
  if ((ch.airT ?? 0) >= 0.15) ch.settleT = SIM_AIR.landingSettle;
  ch.airT = 0;
  if ((ch.settleT ?? 0) > 0) {
    ch.settleT = Math.max(0, (ch.settleT ?? 0) - dt);
    if (body.vel.y > 0) body.vel.y *= SIM_AIR.landingRebound;
    const k = (1 + SIM_AIR.landingRebound) / 2;
    body.angVel.x *= k;
    body.angVel.z *= k;
  }
}

function writePose(v: Vehicle, ch: Chassis, world: DriveWorld): void {
  const p = ch.ctrl.renderPose();
  const up = qRotate(p.quat, v3(0, 1, 0));
  const h = ch.ctrl.rideHeight;
  ch.px = p.pos.x - up.x * h;
  ch.py = p.pos.y - up.y * h;
  ch.pz = p.pos.z - up.z * h;
  ch.qx = p.quat.x; ch.qy = p.quat.y; ch.qz = p.quat.z; ch.qw = p.quat.w;
  v.x = ch.px;
  v.z = ch.pz;
  v.y = world.heightAt(v.x, v.z);
  v.yaw = qYaw(p.quat);
  v.speed = ch.ctrl.telemetry.forwardSpeed;
  v.qx = p.quat.x; v.qy = p.quat.y; v.qz = p.quat.z; v.qw = p.quat.w;
  ch.lastX = v.x;
  ch.lastZ = v.z;
  ch.lastSpeed = v.speed;
}

/** A chassis for `v` placed on the ground at v.x, v.z, v.yaw with v.speed. */
export function createChassis(v: Vehicle, world: DriveWorld): Chassis {
  const cap = { y: null as number | null };
  const ctrl = new VehicleController(vehicleConfig(VEHICLE_SPECS[v.kind]), { ground: guarded(world.probe, cap) });
  placeCaps.set(ctrl, cap);
  placeOn(ctrl, v.x, world.heightAt(v.x, v.z), v.z, v.yaw, v.speed);
  const ch: Chassis = { ctrl, px: v.x, py: 0, pz: v.z, qx: 0, qy: 0, qz: 0, qw: 1, lastX: v.x, lastZ: v.z, lastSpeed: v.speed, tippedT: 0 };
  writePose(v, ch, world);
  return ch;
}

/**
 * Step one frame: controller input in; world collision, bump stop, air gravity, ground hug and righting; then write
 * v.x/y/z, v.yaw, v.qx..qw, v.speed (forward speed), v.wheelSpin, v.steerVis. Window shifts: if v.x/v.z changed since the last
 * frame the body moves with them (GTA's lastX/lastZ rule). Does NOT touch hp or fuel (the caller applies crash/burn).
 */
export function stepChassis(v: Vehicle, ch: Chassis, input: VehicleInput, dt: number, world: DriveWorld): DriveEvents {
  const body = ch.ctrl.body;
  const dx = v.x - ch.lastX;
  const dz = v.z - ch.lastZ;
  if (Math.abs(dx) + Math.abs(dz) > 1e-4) { body.pos.x += dx; body.pos.z += dz; }
  if (Math.abs(ch.lastSpeed) > 0.5 && v.speed !== ch.lastSpeed) {
    const k = v.speed / ch.lastSpeed;
    body.vel.x *= k; body.vel.z *= k;
  }

  const x0 = body.pos.x, z0 = body.pos.z;
  ch.ctrl.update(dt, input);
  applyAir(ch, dt, world);

  let impact = 0;
  const sw = sweepCapsule(x0, z0, body.pos.x, body.pos.z, v.yaw, vehicleCapsule(VEHICLE_SPECS[v.kind]), world.boxes, world.tileBlocked,
    Math.max(world.heightAt(body.pos.x, body.pos.z), body.pos.y - ch.ctrl.rideHeight));
  if (sw.hit) {
    body.pos.x = sw.x; body.pos.z = sw.z;
    const b = wallBounce(body.vel.x, body.vel.z, sw.nx, sw.nz);
    body.vel.x = b.vx; body.vel.z = b.vz;
    body.angVel.y *= 0.6;
    impact = b.impact;
  }
  // The window edge (replaces GTA's clampToWorld).
  const r = VEHICLE_SPECS[v.kind].radius;
  const cx = Math.min(WINDOW_M - r, Math.max(r, body.pos.x));
  const cz = Math.min(WINDOW_M - r, Math.max(r, body.pos.z));
  if (cx !== body.pos.x || cz !== body.pos.z) { body.pos.x = cx; body.pos.z = cz; body.vel.x *= 0.5; body.vel.z *= 0.5; }
  // Bump stop: keep the centre of mass above the terrain.
  const floor = world.heightAt(body.pos.x, body.pos.z) + SIM_FLOOR;
  if (body.pos.y < floor) { body.pos.y = floor; if (body.vel.y < 0) body.vel.y = 0; }

  // Safety net: stuck on its side or roof, stand it back up in place.
  const tilt = Math.acos(Math.min(1, qRotate(body.quat, v3(0, 1, 0)).y)) * (180 / Math.PI);
  ch.tippedT = tilt > TIPPED_DEG ? ch.tippedT + dt : 0;
  let righted = false;
  if (ch.tippedT > RIGHT_AFTER) {
    placeOn(ch.ctrl, body.pos.x, world.heightAt(body.pos.x, body.pos.z), body.pos.z, qYaw(body.quat), 0);
    ch.tippedT = 0;
    righted = true;
  }

  writePose(v, ch, world);
  const wheelR = ch.ctrl.cfg.suspension?.wheelRadiusM ?? 0.3;
  v.wheelSpin += v.speed / wheelR * dt;
  v.steerVis += (ch.ctrl.input.steer - v.steerVis) * Math.min(1, 8 * dt);
  return { impact, righted, airT: ch.airT ?? 0 };
}
