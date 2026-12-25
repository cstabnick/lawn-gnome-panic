import { flag } from '../core/flags';
// Driving model for every ground vehicle the player drives: @lawn/vehicle (raycast chassis, Pacejka tyres, assists), shaped by
// the vehicle's profile and setup (handling.ts). Traffic and the flyers (Crop Duster, Whirligig) stay arcade.
// "Driving realism" is a CHEAT in Options (options.ts): the default is the Casual sim; Arcade brings back the original flat model.
// Online play works: remote players see the driven vehicle's broadcast pose (see main.ts).
import { VehicleController, qRotate, qYaw, v3, type GroundProbe, type TuningValues, type VehicleInput } from '@lawn/vehicle';
import { play } from '../engine/audio';
import { angleDiff, clampToWorld, sweepCapsuleBoxes, vehicleCapsule, wallBounce } from './collide';
import {
  DEFAULT_MODE_ID, TUNES, clampSetup, profileFor, riderLean, stockSetup, tuneById, vehicleConfig, type Tune,
} from './handling';
import type { InputState, Vehicle, VehicleKind, VehicleSpec, World } from '../types';
import { groundAt, terrainFlat, terrainProbe } from '../terrain/terrain';
import { hopVelocity, SKIM, skimSurfaceAt, stepSkim } from './skim';
import { CRASH_MIN, CRASH_SCALE, damageVehicle, knockParts } from './vehicles';
import { DEBRIS } from './debris';
import { notifySaveChanged } from '../save/saveHook';

export { TUNES, type Tune } from './handling';


// ---- Driving mode (realism), saved per browser ---------------------------------------------------------------------------
// A new key: the old `gta-sim-tune` (from the ?drive=sim proof of concept) may hold a mode picked while trying it out.
const MODE_KEY = 'gta-driving-mode';
const GARAGE_KEY = 'gta-garage';

function readStore(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStore(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* storage may be blocked */ }
}

/** ?tune= / ?preset= pick a mode for this visit; ?drive=arcade forces the original model; otherwise the saved mode, otherwise the default. */
function initialTune(): Tune {
  const asked = tuneById(flag('tune', { doc: 'driving tune id to use (see handling.ts TUNES)', kind: 'dev' })) ?? tuneById(flag('preset', { doc: 'alias of tune: the driving tune id to use', kind: 'dev' }));
  if (asked) return asked;
  if (flag('drive', { doc: 'driving model: arcade or sim', kind: 'dev' }) === 'arcade') return tuneById('arcade')!;
  const saved = tuneById(readStore(MODE_KEY));
  // ?drive=sim means "the physics model", even if arcade was saved.
  if (saved && !(saved.arcade && flag('drive', { doc: 'driving model: arcade or sim', kind: 'dev' }) === 'sim')) return saved;
  return tuneById(DEFAULT_MODE_ID) ?? TUNES[0];
}
let current: Tune = initialTune();
export const getTune = (): Tune => current;
/** True while the physics model is in use (any mode but Arcade). */
export const simActive = (): boolean => !current.arcade;
export function setTune(id: string): Tune {
  current = tuneById(id) ?? current;
  writeStore(MODE_KEY, current.id);
  return current;
}

// ---- Garage: each vehicle's setup (the 11 knobs), stock until changed. Edited in the Handling modal (garages.ts) and Pay 'n' Glaze's Handling tab; ?debug exposes it as __gta.garage ------------
const garage: Partial<Record<VehicleKind, Partial<TuningValues>>> = (() => {
  try { return JSON.parse(readStore(GARAGE_KEY) ?? '{}') as Partial<Record<VehicleKind, Partial<TuningValues>>>; } catch { return {}; }
})();
/** The setup this vehicle model drives with right now (stock plus anything saved), clamped to its ranges. */
export const getSetup = (kind: VehicleKind): TuningValues => clampSetup(kind, { ...stockSetup(kind), ...garage[kind] });
/** Change some knobs of a vehicle's setup (clamped to its ranges) and save it. Re-create a running chassis with `createSimDrive` to feel it. */
export function setSetup(kind: VehicleKind, patch: Partial<TuningValues>): TuningValues {
  garage[kind] = getSetup(kind);
  garage[kind] = clampSetup(kind, { ...garage[kind], ...patch });
  writeStore(GARAGE_KEY, JSON.stringify(garage));
  notifySaveChanged();
  return getSetup(kind);
}
export function resetSetup(kind: VehicleKind): TuningValues {
  delete garage[kind];
  writeStore(GARAGE_KEY, JSON.stringify(garage));
  notifySaveChanged();
  return getSetup(kind);
}

export interface SimDrive {
  ctrl: VehicleController;
  /** Interpolated chassis pose for the mesh: object origin (road level), orientation. */
  px: number; py: number; pz: number;
  qx: number; qy: number; qz: number; qw: number;
  /** What the game saw last frame, to notice outside changes (vehicle bumps, teleports). */
  lastX: number; lastZ: number; lastSpeed: number;
  /** Seconds spent tipped past TIPPED_DEG; the chassis is stood back up after RIGHT_AFTER. */
  tippedT: number;
  /** Seconds with no wheel on the ground (SIM_AIR), and seconds of landing settle left. */
  airT?: number;
  settleT?: number;
}

/** The chassis config for one vehicle model in the current mode, with its saved setup and the loadout's ride height (-1..1). */
export const mowerConfig = (spec: VehicleSpec, tune: Tune = current, rideHeight = 0) =>
  vehicleConfig(spec, tune, getSetup(spec.kind), rideHeight);

/**
 * VehicleController.place() finds the road by casting down from 50 m above the spot, so a car standing on the street
 * under a skyway deck was set ON the deck (and an NPC chassis made under one climbed up to it). While placing, the cast
 * starts at most this far above the ground we mean (placeCap), so a deck higher up is never reached.
 */
const PLACE_LIFT = 1.5;
let placeCap: number | null = null;
/** On while a chassis is skimming (or fast enough to start): deep water is a flat ground the wheels can ride on (skim.ts). */
let skimPlane = false;
const GUARDED_PROBE: GroundProbe = {
  cast(origin, dir, maxDist) {
    const o = placeCap !== null && origin.y > placeCap ? { x: origin.x, y: placeCap, z: origin.z } : origin;
    const hit = terrainProbe().cast(o, dir, maxDist);
    if (!skimPlane || dir.y > -1e-6) return hit;
    const surface = skimSurfaceAt(o.x, o.z);
    if (surface === null || o.y < surface) return hit;
    const t = (surface - o.y) / dir.y;
    if (t > maxDist || (hit && hit.distance <= t)) return hit;
    return { distance: t, normal: { x: 0, y: 1, z: 0 }, point: { x: o.x + dir.x * t, y: surface, z: o.z + dir.z * t } };
  },
};
/** ctrl.place at (x, groundY, z), with the ground search kept to the level of groundY. */
function placeOn(ctrl: VehicleController, x: number, groundY: number, z: number, yaw: number, speed: number): void {
  placeCap = groundY + PLACE_LIFT;
  try { ctrl.place(v3(x, groundY, z), yaw, speed); } finally { placeCap = null; }
}

export function createSimDrive(v: Vehicle): SimDrive {
  return createChassis(v, current, getSetup(v.spec.kind), v.look?.rideHeight ?? 0);
}

/**
 * Game-side damper scaling on top of the shared suspension (W4-4b). The foot of a 15 degree grade break at 8 m/s drives the front
 * springs hard: a firmer bump damper takes the compression down about 30 percent without lifting the wheels or raising the
 * pitch (a stiffer spring does both); the softer rebound keeps the smooth-hill bounce under its limit. Spring rate and travel are
 * untouched. See docs/roadmaps/gta-world-fill/wave4/w4-4b/cause.md.
 */
export const SUSPENSION_GAME = { bumpDamper: 1.4, reboundDamper: 0.8 };

/**
 * A sim chassis for `v` with an explicit mode, setup and ride height (createSimDrive uses the player's current mode and
 * saved setup; npcChassis.ts uses the Casual tune and the stock setup, whatever the player picked).
 */
export function createChassis(v: Vehicle, tune: Tune, setup: TuningValues, rideHeight = 0): SimDrive {
  const cfg = vehicleConfig(v.spec, tune, setup, rideHeight);
  cfg.suspension.bumpDamperNsPerM *= SUSPENSION_GAME.bumpDamper;
  cfg.suspension.reboundDamperNsPerM *= SUSPENSION_GAME.reboundDamper;
  const ctrl = new VehicleController(cfg, { ground: GUARDED_PROBE });
  placeOn(ctrl, v.x, groundAt(v.x, v.z, v.y), v.z, v.yaw, v.speed);
  const sd: SimDrive = { ctrl, px: v.x, py: 0, pz: v.z, qx: 0, qy: 0, qz: 0, qw: 1, lastX: v.x, lastZ: v.z, lastSpeed: v.speed, tippedT: 0 };
  writePose(v, sd);
  return sd;
}

function writePose(v: Vehicle, sd: SimDrive): void {
  const p = sd.ctrl.renderPose();
  const up = qRotate(p.quat, v3(0, 1, 0));
  const h = sd.ctrl.rideHeight;
  sd.px = p.pos.x - up.x * h;
  sd.py = p.pos.y - up.y * h;
  sd.pz = p.pos.z - up.z * h;
  sd.qx = p.quat.x; sd.qy = p.quat.y; sd.qz = p.quat.z; sd.qw = p.quat.w;
  v.x = sd.px;
  v.z = sd.pz;
  v.y = groundAt(v.x, v.z, sd.py);
  if (v.skim?.active) v.y = Math.max(v.y, skimSurfaceAt(v.x, v.z) ?? v.y);
  v.yaw = qYaw(p.quat);
  v.speed = sd.ctrl.telemetry.forwardSpeed;
  sd.lastX = v.x;
  sd.lastZ = v.z;
  sd.lastSpeed = v.speed;
}

/** Lowest the chassis's centre of mass may sit above the terrain (m), on hills. */
const SIM_FLOOR = 0.08;

/** A vehicle tipped past this many degrees for RIGHT_AFTER seconds is stood back up where it is (a safety net: no stock setup should get there). */
const TIPPED_DEG = 70;
const RIGHT_AFTER = 1.5;

/**
 * Airtime and landing tuning for every sim chassis (the player's and NPCs'), L55. The controller runs real 9.81 gravity
 * (its tyre loads and springs are tuned for that), so jumps off ramps hang: while no wheel touches the ground the chassis
 * gets `airGravity` m/s^2 of extra pull. On the frame the wheels touch down after a jump, the body's upward velocity is
 * multiplied by `landingRebound` (and keeps doing so for `landingSettle` seconds), so it does not bounce back up.
 * E14's dirt bike and rally jumps rely on these numbers.
 */
export const SIM_AIR = {
  /** Extra downward acceleration while airborne (m/s^2), on top of the controller's 9.81. */
  airGravity: 9,
  /** Upward body velocity kept on touchdown (0..1, 1 = unchanged). */
  landingRebound: 0.25,
  /** Seconds after touchdown during which landingRebound keeps applying. */
  landingSettle: 0.35,
};

/**
 * Ground-following at a grade break (W4-4). A chassis that rolls over a crest or the foot of a slope at 8 m/s leaves the
 * ground by a few centimetres: that is a bump in the road, not a jump, and it must not fly off the slope and slam back down.
 * While the body is within `maxGap` of the ground and its vertical speed differs from the ground's by less than `maxRel`,
 * the vertical speed is eased toward the ground's at `rate` per second, on every frame, not only once a wheel has left the
 * ground (that was too late: the wheels lift while the body still carries the old grade's climb rate). The ground's rate is
 * the mean of the grades under the two axles (read over +-`probe` m along the heading) times the ground speed. A ramp jump
 * leaves the ground faster than `maxRel`, so it is untouched. With all four wheels on the ground the window is the tighter
 * `maxRelGrounded`: a stunt ramp's lip drops away under the car, and the hug must not pull the launch speed down to the
 * ground's before the wheels leave (a grade break's mismatch is well under it).
 */
export const SIM_HUG = { maxGap: 0.45, maxRel: 3, rate: 18, probe: 0.3, maxRelGrounded: 1 };

/** Extra pull while airborne, and the short settle after a jump lands (SIM_AIR, SIM_HUG). */
function applyAir(sd: SimDrive, dt: number): void {
  const body = sd.ctrl.body;
  const wheels = sd.ctrl.telemetry.groundedWheels;
  if (!terrainFlat()) {
    const g = groundAt(body.pos.x, body.pos.z, body.pos.y);
    if (body.pos.y - g < SIM_HUG.maxGap) {
      // The ground's rise rate under the body is the mean of the grades under its two axles times its ground speed (a rigid body
      // on a grade break rises at half the new grade while only the front axle is on it), not the grade 0.1 s ahead of the centre.
      const hs = Math.hypot(body.vel.x, body.vel.z);
      let groundVy = 0;
      if (hs > 0.5) {
        const hx = body.vel.x / hs, hz = body.vel.z / hs;
        const half = sd.ctrl.cfg.chassis.wheelbaseM / 2;
        const grade = (cx: number, cz: number): number =>
          (groundAt(cx + hx * SIM_HUG.probe, cz + hz * SIM_HUG.probe, body.pos.y) - groundAt(cx - hx * SIM_HUG.probe, cz - hz * SIM_HUG.probe, body.pos.y)) / (2 * SIM_HUG.probe);
        groundVy = hs * (grade(body.pos.x + hx * half, body.pos.z + hz * half) + grade(body.pos.x - hx * half, body.pos.z - hz * half)) / 2;
      }
      if (Math.abs(body.vel.y - groundVy) < (wheels >= 4 ? SIM_HUG.maxRelGrounded : SIM_HUG.maxRel)) body.vel.y += (groundVy - body.vel.y) * Math.min(1, SIM_HUG.rate * dt);
    }
  }
  if (wheels === 0) {
    body.vel.y -= SIM_AIR.airGravity * dt;
    sd.airT = (sd.airT ?? 0) + dt;
    return;
  }
  if ((sd.airT ?? 0) >= 0.15) sd.settleT = SIM_AIR.landingSettle;
  sd.airT = 0;
  if ((sd.settleT ?? 0) > 0) {
    sd.settleT = Math.max(0, (sd.settleT ?? 0) - dt);
    if (body.vel.y > 0) body.vel.y *= SIM_AIR.landingRebound;
    const k = (1 + SIM_AIR.landingRebound) / 2;
    body.angVel.x *= k;
    body.angVel.z *= k;
  }
}

/** Step the player's sim-driven vehicle for one frame: game input in, game-space pose out. Returns true on the frame a tipped vehicle is stood back up. */
export function stepSimDrive(v: Vehicle, sd: SimDrive, inp: InputState, dt: number, world: World): boolean {
  const binary = !inp.pad && (inp.moveX === 0 || Math.abs(inp.moveX) === 1);
  return stepChassis(v, sd, {
    steer: inp.moveX,
    throttle: Math.max(0, inp.moveY),
    brake: Math.max(0, -inp.moveY),
    handbrake: inp.lift > 0 ? 1 : 0,
    source: inp.pad ? 'gamepad' : binary ? 'keyboard' : 'stick',
  }, dt, world);
}

/**
 * Step any sim chassis one frame from controller input (steer -1..1, throttle/brake/handbrake 0..1; brake from rest
 * reverses): world collision, bump stop, righting, then the game pose (v.x/y/z/yaw/speed). Shared by the player
 * (stepSimDrive) and NPC cars (npcChassis.ts). Returns true on the frame a tipped vehicle is stood back up.
 */
export function stepChassis(v: Vehicle, sd: SimDrive, input: VehicleInput, dt: number, world: World): boolean {
  const body = sd.ctrl.body;
  // Anything the game did to the vehicle since last frame (a bump pushed it, or slowed it): carry it into the body.
  const dx = v.x - sd.lastX;
  const dz = v.z - sd.lastZ;
  if (Math.abs(dx) + Math.abs(dz) > 1e-4) { body.pos.x += dx; body.pos.z += dz; }
  if (Math.abs(sd.lastSpeed) > 0.5 && v.speed !== sd.lastSpeed) {
    const k = v.speed / sd.lastSpeed;
    body.vel.x *= k; body.vel.z *= k;
  }

  const x0 = body.pos.x, z0 = body.pos.z;
  const hSpeed = Math.hypot(body.vel.x, body.vel.z);
  const skimIn = !v.spec.flies && !v.spec.boat && !v.sunk && !v.exploded;
  const wasSkimming = skimIn && !!v.skim?.active;
  skimPlane = skimIn && (wasSkimming || hSpeed >= SKIM.enterSpeed);
  try {
    sd.ctrl.update(dt, wasSkimming ? { ...input, throttle: 0, steer: input.steer * SKIM.steer } : input);
  } finally { skimPlane = false; }
  applyAir(sd, dt);
  if (skimIn) {
    const moved = Math.hypot(body.pos.x - x0, body.pos.z - z0);
    if (stepSkim(v, hSpeed, body.pos.y - sd.ctrl.rideHeight, moved, dt)) {
      const drag = SKIM.dragPerS ** dt;
      body.vel.x *= drag; body.vel.z *= drag;
      if (v.skim?.event === 'bounce') {
        body.vel.y += hopVelocity(hSpeed);
        body.vel.x *= SKIM.hopKeep; body.vel.z *= SKIM.hopKeep;
      }
    }
  }

  // Buildings: sweep the chassis from where it started the frame, so it cannot tunnel through a wall; a hit bounces it off
  // the wall's normal (a glancing hit keeps most of its speed along the wall, as the arcade model's wall slide does).
  // The altitude is the chassis's own height, not the terrain under it: a car flying over a wall (a ramp jump) clears it (L16).
  const sw = sweepCapsuleBoxes(x0, z0, body.pos.x, body.pos.z, v.yaw, vehicleCapsule(v.spec), world.boxes, Math.max(groundAt(body.pos.x, body.pos.z, body.pos.y), body.pos.y - sd.ctrl.rideHeight));
  if (sw.hit) {
    body.pos.x = sw.x; body.pos.z = sw.z;
    const b = wallBounce(body.vel.x, body.vel.z, sw.nx, sw.nz);
    body.vel.x = b.vx; body.vel.z = b.vz;
    body.angVel.y *= 0.6;
    if (b.impact > 6 && v.driver === 'player') play('bump');
    if (b.impact > CRASH_MIN) damageVehicle(v, (b.impact - CRASH_MIN) / CRASH_SCALE);
    knockParts(v, -sw.nx, -sw.nz, b.impact);
  }
  const kept = clampToWorld(body.pos.x, body.pos.z, world.half, v.spec.radius);
  if (kept.hit) { body.pos.x = kept.x; body.pos.z = kept.z; body.vel.x *= 0.5; body.vel.z *= 0.5; }
  // Bump stop on hills: @lawn/vehicle has none, so hitting the foot of a slope at top speed (about 2 g of extra load) bottoms
  // the short mower suspension out and the body sinks into the ground. Keep its centre of mass above the terrain. Off
  // while the terrain is flat, so the flat world drives exactly as before.
  if (!terrainFlat()) {
    const floor = groundAt(body.pos.x, body.pos.z, body.pos.y) + SIM_FLOOR;
    if (body.pos.y < floor) { body.pos.y = floor; if (body.vel.y < 0) body.vel.y = 0; }
  }

  // Safety net: stuck on its side or roof for a moment, stand it back up in place, facing where it was heading.
  const tilt = Math.acos(Math.min(1, qRotate(body.quat, v3(0, 1, 0)).y)) * (180 / Math.PI);
  sd.tippedT = tilt > TIPPED_DEG ? sd.tippedT + dt : 0;
  let righted = false;
  if (sd.tippedT > RIGHT_AFTER) {
    // A roll-over knocks parts off the side the body is tipped toward (its up vector, projected on the ground).
    const upDir = qRotate(body.quat, v3(0, 1, 0));
    const ul = Math.hypot(upDir.x, upDir.z);
    if (ul > 1e-3) for (let i = 0; i < 2; i++) knockParts(v, upDir.x / ul, upDir.z / ul, 2 * DEBRIS.knockMin);
    placeOn(sd.ctrl, body.pos.x, groundAt(body.pos.x, body.pos.z, body.pos.y), body.pos.z, qYaw(body.quat), 0);
    sd.tippedT = 0;
    righted = true;
  }

  writePose(v, sd);
  v.steerVis += (sd.ctrl.input.steer - v.steerVis) * Math.min(1, 8 * dt);
  return righted;
}

// ---- Rider weight shift ----------------------------------------------------------------------------------------------------
const lean = { id: -1, prevYaw: 0, accel: 0, angle: 0 };

/**
 * The seated rider's roll (radians, + = towards the rider's right) for this frame. The body is thrown to the outside of a
 * turn, so turning left leans the rider right. Sideways acceleration comes from the chassis telemetry under the sim and from
 * speed x yaw rate under Arcade, so both models lean. Pass null when not riding; it eases back to upright.
 */
export function updateRiderLean(v: Vehicle | null, dt: number): number {
  if (!v || v.spec.flies || dt <= 0) {
    lean.id = -1;
    lean.angle = 0;
    return 0;
  }
  if (lean.id !== v.id) { lean.id = v.id; lean.prevYaw = v.yaw; lean.accel = 0; lean.angle = 0; }
  let raw: number;
  if (v.sim) raw = v.sim.ctrl.telemetry.latAccelRight;
  else raw = (-angleDiff(v.yaw, lean.prevYaw) / dt) * v.speed;
  lean.prevYaw = v.yaw;
  lean.accel += (raw - lean.accel) * Math.min(1, 10 * dt);
  const target = riderLean(lean.accel, profileFor(v.kind));
  lean.angle += (target - lean.angle) * Math.min(1, 8 * dt);
  return lean.angle;
}
