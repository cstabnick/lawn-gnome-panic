// NPC driving on the sim chassis (L93): near NPC cars (traffic, race rivals, the follow-quest leader) drive on the same
// @lawn/vehicle physics as the player, always with the CASUAL tune and the stock setup, whatever handling mode the
// player picked (arcade, simcade, drift...). Far cars stay on the cheap arcade step (vehicles.ts stepVehicle).
// The chassis lives here (a WeakMap), never on v.sim: v.sim means "the player's chassis" everywhere else.
import { createChassis, stepChassis, type SimDrive } from './simdrive';
import { stockSetup, tuneById } from './handling';
import { setNpcChassisLookup, stepVehicle } from './vehicles';
import { pushOutOfDecks } from '../highways/deck';
import type { Vehicle, World } from '../types';

/** Tuning. */
export const NPC_CHASSIS = {
  /** Cars within this many metres of the focus (camera/player) may get a sim chassis. */
  radius: 60,
  /** At most this many NPC cars on the sim chassis at once (Hat Watch pursuits first, then the nearest; G7#5). */
  maxCars: 10,
  /** Leave the sim (back to arcade) only beyond radius * hysteresis, so a car on the edge does not flip each frame. */
  hysteresis: 1.15,
} as const;

/** NPC steering assist and candidate tuning. */
export const NPC_ASSIST = {
  /** Steer limit = clamp(steerBase - speed / maxSpeed, steerMin, 1). */
  steerBase: 1.2,
  steerMin: 0.35,
  /** Steer smoothing rate (1/s). */
  steerRate: 6,
  /** Lift the throttle when |steer| is above sharpSteer and speed is above sharpSpeed * maxSpeed. */
  sharpSteer: 0.8,
  sharpSpeed: 0.6,
  /** Frames a car stays a candidate after its last stepNpcCar call. */
  steppedFrames: 30,
} as const;

/**
 * The arcade-style command every NPC driver produces (traffic.ts finish): throttle -1..1 (negative = brake, then reverse from
 * rest), steer -1..1 (same sign as the player's moveX). `exact`: steer and throttle were made for the model the car drives on
 * now (steerForCurvature / throttleFor below), so the chassis takes them as they are, with no extra steer limit, lag or lift.
 */
export interface NpcCommand { throttle: number; steer: number; lift: number; exact?: boolean }

/**
 * How every NPC driver (traffic, police, race rivals, scripted drivers) plans a corner (HB3, L119 "gnomes continue to
 * regularly overshoot on turns"): steer by curvature (pure pursuit), and be slow enough at the start of each bend that the
 * tyres hold it, braking early enough to get there.
 */
export const NPC_DRIVE = {
  /** Sideways acceleration a driver takes a bend at (m/s^2): a gnome on a mower, not a racer. Never above half the tyres' grip. */
  latAccel: 3.4,
  /** Deceleration planned for when braking into a bend (m/s^2); the chassis brakes harder than this, so it gets there slow. */
  brakeDecel: 3.2,
  /** Arcade cars: plan with at most this share of the model's top yaw rate (spec.turnRate). */
  arcadeTurnShare: 0.8,
  /** Throttle gain on the speed error, and brake gain on the chassis (per m/s over the target). */
  throttleGain: 0.8,
  brakeGain: 0.45,
  /** Curvature (1/m) of the turn back toward an aim point more than 45 degrees off the nose. */
  turnRound: 0.25,
  /** Never plan a bend slower than this (m/s): a hairpin is crept round, not stopped at. */
  minCornerSpeed: 2.5,
} as const;

const chassis = new WeakMap<Vehicle, SimDrive>();
const steerState = new WeakMap<Vehicle, number>();
const lastStepped = new WeakMap<Vehicle, number>();
let frame = 0;

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Bumps (vehicles.ts collideVehicles) push an NPC's chassis body like the player's.
setNpcChassisLookup((v) => chassis.get(v));

/** A sim chassis for NPC car v, built from the CASUAL tune and the stock setup (simdrive.ts createChassis), placed at v's pose and speed. */
export function createNpcChassis(v: Vehicle): SimDrive {
  const sd = createChassis(v, tuneById('casual')!, stockSetup(v.spec.kind), 0);
  chassis.set(v, sd);
  steerState.set(v, 0);
  return sd;
}

/** v's NPC chassis, or undefined while it drives on the arcade step. */
export function npcChassisOf(v: Vehicle): SimDrive | undefined {
  return chassis.get(v);
}

/** Drop v's NPC chassis (it goes back to the arcade step from its current pose; no pop). */
export function dropNpcChassis(v: Vehicle): void {
  if (chassis.delete(v)) v.vy = 0;
  steerState.delete(v);
}

/**
 * Step NPC car v one frame with command c: on its sim chassis when it has one (stepChassis), else the arcade step
 * (vehicles.ts stepVehicle). Use this instead of stepVehicle for every NPC-driven ground car.
 */
export function stepNpcCar(v: Vehicle, c: NpcCommand, dt: number, world: World): void {
  stepNpcCarFree(v, c, dt, world);
  keepOnDeck(v);
}

/**
 * Skyway rails for NPC cars (the player's car gets them from highways/system.ts): a car on a deck stays inside its rails
 * instead of rolling over the edge and dropping to the street, and one beside a deck stays out of its side. A car on
 * the street under a viaduct passes (pushOutOfDecks looks at the body height). Without this, deck traffic that drifted
 * wide fell to the ground, where the next step put it on the street level.
 */
function keepOnDeck(v: Vehicle): void {
  const sd = chassis.get(v);
  const s = pushOutOfDecks(v.x, v.z, v.spec.radius, sd ? sd.py : v.y);
  if (!s.hit) return;
  if (sd) {
    const body = sd.ctrl.body;
    body.pos.x += s.x - v.x;
    body.pos.z += s.z - v.z;
    sd.lastX = s.x;
    sd.lastZ = s.z;
    const vn = body.vel.x * s.nx + body.vel.z * s.nz;
    if (vn < 0) { body.vel.x -= vn * s.nx; body.vel.z -= vn * s.nz; }
    sd.px = s.x;
    sd.pz = s.z;
  } else {
    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    const vn = fx * v.speed * s.nx + fz * v.speed * s.nz;
    if (vn < 0) v.speed = Math.max(0, v.speed * (1 - Math.min(1, -vn / Math.max(1e-3, Math.abs(v.speed)))));
  }
  v.x = s.x;
  v.z = s.z;
}

function stepNpcCarFree(v: Vehicle, c: NpcCommand, dt: number, world: World): void {
  lastStepped.set(v, frame);
  const sd = chassis.get(v);
  if (!sd) { stepVehicle(v, c, dt, world); return; }
  // A knock from outside (an explosion, a mulch slick, one left from the arcade step) becomes the body's slide and spin:
  // stepKnock would only nudge v.x/v.z, and the chassis drops any turn of v.yaw on its next step.
  if (v.knock) {
    const b = sd.ctrl.body;
    b.vel.x += v.knock.x;
    b.vel.z += v.knock.z;
    b.angVel.y = clamp(b.angVel.y + v.knock.spin, -4, 4);
    v.knock = undefined;
  }
  if (c.exact) {
    steerState.set(v, c.steer);
    // 'wheel': steering position maps straight to angle. A 'stick' goes through the analog dead zone and response curve, so
    // a planned 0.4 came out near 0.2 and every bend was taken at half the lock it needed (L119's overshoot).
    stepChassis(v, sd, { steer: c.steer, throttle: Math.max(0, c.throttle), brake: Math.max(0, -c.throttle), handbrake: 0, source: 'wheel' }, dt, world);
    return;
  }
  const A = NPC_ASSIST;
  const maxSpeed = v.spec.maxSpeed;
  const speed = Math.abs(v.speed);
  const limit = clamp(A.steerBase - speed / maxSpeed, A.steerMin, 1);
  const want = clamp(c.steer, -limit, limit);
  const prev = steerState.get(v) ?? 0;
  const steer = prev + (want - prev) * Math.min(1, A.steerRate * dt);
  steerState.set(v, steer);
  let throttle = Math.max(0, c.throttle);
  if (Math.abs(c.steer) > A.sharpSteer && speed > A.sharpSpeed * maxSpeed) throttle = 0;
  stepChassis(v, sd, { steer, throttle, brake: Math.max(0, -c.throttle), handbrake: 0, source: 'stick' }, dt, world);
}

/**
 * Once per frame, before stepping NPC cars: give the nearest NPC ground cars within NPC_CHASSIS.radius of (focusX, focusZ)
 * a chassis (at most maxCars, Hat Watch pursuit vans first) and drop it from cars beyond radius * hysteresis, exploded or
 * sunk cars, cars no longer driven by an NPC or the Hat Watch, boats and flyers.
 */
export function assignNpcChassis(vehicles: readonly Vehicle[], focusX: number, focusZ: number): void {
  frame++;
  const near: { v: Vehicle; d: number }[] = [];
  for (const v of vehicles) {
    const sp = v.spec;
    const ok = (v.driver === 'npc' || v.driver === 'police') && !v.exploded && !v.sunk && !sp.boat && !sp.flies && !sp.air && !v.sim
      && frame - (lastStepped.get(v) ?? -1e9) <= NPC_ASSIST.steppedFrames;
    if (ok) {
      const d = Math.hypot(v.x - focusX, v.z - focusZ);
      // A pursuit van ranks ahead of any traffic (the chase is where NPC driving is most watched, G7#5).
      if (d <= NPC_CHASSIS.radius * (chassis.has(v) ? NPC_CHASSIS.hysteresis : 1)) { near.push({ v, d: v.driver === 'police' ? d - 1e6 : d }); continue; }
    }
    dropNpcChassis(v);
  }
  near.sort((a, b) => a.d - b.d);
  near.forEach(({ v }, i) => {
    if (i < NPC_CHASSIS.maxCars) { if (!chassis.has(v)) createNpcChassis(v); } else dropNpcChassis(v);
  });
}

// ---- Corner planning shared by every NPC driver (NPC_DRIVE) -------------------------------------------------------------

/** Curvature (1/m, + = a right turn, the sign of steer) that takes v from its pose through (ax, az): pure pursuit. */
export function pursuitCurvature(v: Vehicle, ax: number, az: number): number {
  const dx = ax - v.x;
  const dz = az - v.z;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-6) return 0;
  // Right of the heading (sin yaw, cos yaw) is (-cos yaw, sin yaw): the side a positive steer turns toward.
  const right = -dx * Math.cos(v.yaw) + dz * Math.sin(v.yaw);
  const fwd = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw);
  // Behind the car (or far out to the side): turn round toward it on a tight circle.
  const k = (2 * right) / l2;
  if (fwd <= Math.abs(right)) return (Math.sign(right) || 1) * Math.max(Math.abs(k), NPC_DRIVE.turnRound);
  return k;
}

/** The steer command (-1..1) that makes v follow curvature `kappa` on the model it drives on now (sim chassis or arcade). */
export function steerForCurvature(v: Vehicle, kappa: number): number {
  const sd = chassis.get(v);
  const s = Math.abs(v.speed);
  if (sd) {
    const cfg = sd.ctrl.cfg;
    const L = cfg.chassis.wheelbaseM;
    const K = cfg.steeringAndAssists.escStabilityFactorKstab;
    const delta = Math.atan(kappa * L * (1 + K * s * s));
    return clamp(delta / ((cfg.steeringAndAssists.maxSteerAngleDeg * Math.PI) / 180), -1, 1);
  }
  // Arcade (vehicles.ts stepOther): yaw rate = steer * turnRate * grip, grip from rolling speed (the zero-turn always has it).
  const grip = v.kind === 'zero-turn' ? 1 : Math.min(1, s / 4);
  const rate = v.spec.turnRate * Math.max(grip, 0.05);
  return clamp((kappa * Math.max(s, 0.5) * Math.sign(v.speed || 1)) / rate, -1, 1);
}

/** The tightest circle v can drive at its current speed (m): near full lock on the chassis, the planned yaw rate on the arcade step. */
export function minTurnRadius(v: Vehicle): number {
  const sd = chassis.get(v);
  const s = Math.abs(v.speed);
  if (sd) {
    const cfg = sd.ctrl.cfg;
    const K = cfg.steeringAndAssists.escStabilityFactorKstab;
    const max = (cfg.steeringAndAssists.maxSteerAngleDeg * Math.PI) / 180;
    return (cfg.chassis.wheelbaseM * (1 + K * s * s)) / Math.tan(max * 0.9);
  }
  if (v.kind === 'zero-turn') return 0;
  return Math.max(s, 0.5) / (v.spec.turnRate * NPC_DRIVE.arcadeTurnShare);
}

/** Sideways acceleration v may plan a bend at (m/s^2): NPC_DRIVE.latAccel, never above half its tyres' grip on the chassis. */
function planLatAccel(v: Vehicle): number {
  const sd = chassis.get(v);
  if (!sd) return NPC_DRIVE.latAccel;
  const cfg = sd.ctrl.cfg;
  const mu = 0.5 * (cfg.tires.latPacejkaFront.D + cfg.tires.latPacejkaRear.D);
  const rollover = 0.9 * 9.81 * (cfg.chassis.trackWidthM / (2 * cfg.chassis.comHeightM));
  return Math.min(NPC_DRIVE.latAccel, 0.5 * Math.min(mu * 9.81, rollover));
}

/** The fastest v can follow a bend of curvature `kappa` (1/m) on the model it drives on now. */
export function speedForCurvature(v: Vehicle, kappa: number): number {
  const k = Math.abs(kappa);
  if (k < 1e-4) return Infinity;
  let s = Math.sqrt(planLatAccel(v) / k);
  if (!chassis.has(v)) s = Math.min(s, (v.spec.turnRate * NPC_DRIVE.arcadeTurnShare) / k);
  return Math.max(NPC_DRIVE.minCornerSpeed, s);
}

/** The fastest v may go now to be down to `cornerSpeed` after `dist` metres (braking at NPC_DRIVE.brakeDecel). */
export function approachSpeed(cornerSpeed: number, dist: number): number {
  return Math.sqrt(cornerSpeed * cornerSpeed + 2 * NPC_DRIVE.brakeDecel * Math.max(0, dist));
}

/**
 * Throttle (-1..1) that holds v at `target` m/s: drive in proportion below it; above it the chassis brakes in proportion,
 * the arcade model (whose brake is all or nothing) brakes once it is half a metre per second over and coasts before that.
 */
export function throttleFor(v: Vehicle, target: number): number {
  const err = target - v.speed;
  if (err >= 0) return clamp(err * NPC_DRIVE.throttleGain, 0, 1);
  if (chassis.has(v)) return err > -0.2 ? 0 : clamp(err * NPC_DRIVE.brakeGain, -1, 0);
  return err < -0.5 && v.speed > 0.5 ? -1 : 0;
}

/**
 * Drive NPC car v one frame toward (tx, tz) at up to `speed` m/s on the shared model (stepNpcCar): pure pursuit to the point,
 * slowed for the turn it needs. For scripted drivers with a target and no road (Hat Watch pursuits, event cars, quest
 * attackers). `wobble` is added to the steer (a runaway's weave). Returns the command it drove with.
 */
export function driveToward(v: Vehicle, tx: number, tz: number, speed: number, dt: number, world: World, wobble = 0): NpcCommand {
  const kappa = pursuitCurvature(v, tx, tz);
  const steer = clamp(steerForCurvature(v, kappa) + wobble, -1, 1);
  const target = Math.min(speed, speedForCurvature(v, kappa) * 1.15);
  const c: NpcCommand = { throttle: throttleFor(v, target), steer, lift: 0, exact: true };
  stepNpcCar(v, c, dt, world);
  return c;
}
