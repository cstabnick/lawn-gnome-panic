// Walking: speed, slopes, step-ups, drops, mud, pits, the last safe spot and the last waypost. Pure: no three.js, no DOM.
import type { InputState, Sim, Surface, Terrain, Vec2 } from '../types';
import { GROUND } from '../types';
import {
  BRACE_MUL, DROP_FALL_H, DROP_JOLT_H, HURRY_MUL, MUD_SINK, MUD_SINK_MAX, MUD_WET, PIT_JOLT, SLOPE_SLOW, STEEP_DEG,
  STEP_UP_HANDS_MAX, STEP_UP_MAX, STEP_UP_MIN, STEP_UP_T, TOO_STEEP_DEG, WALK_SPEED, WET_STEEP_DEG, WET_TOO_STEEP_DEG,
} from '../config';
import { loadFactor, loadRatio } from './load';
import { nearestPiece } from './pieces';
import { surfaceAt } from './surface';

// Local tuning (not in config.ts; the planner may move them).
const SLOW_DEG = 8;              // slope where the slow penalty starts
const STEEP_MUL = 0.4;           // speed on a steep slope
const ACCEL_UP = 4;              // m/s^2 speeding up
const ACCEL_DOWN = 6;            // m/s^2 slowing down
const TURN_RATE = 4;             // rad/s
const TURN_RATE_LOADED = 2.5;    // rad/s when r > 1
const WOBBLE_MUL = 0.8;
const TIRED_MUL = 0.5;
const SINK_SLOW_MUL = 0.5;       // speed while sunk in mud
const STILL_EPS = 0.01;          // input length under this counts as standing still
const SINK_DECAY = 0.2;          // m/s
const SINK_SLOW = 0.05;          // sink above this halves the speed
const STEP_STAMINA = 2;          // stamina cost of one step-up
const JOLT_MIN_R = 0.3;
const WAYPOST_NEAR = 2;          // m
const RAD_DEG = 180 / Math.PI;

export interface MoveResult {
  speed: number; accel: number; surface: Surface; slope: Vec2; grade: number;
  drop: number;            // metres stepped down this step (0 when none)
  enteredDeep: boolean;    // stepped into deep water this step
  slid: boolean;           // slid back off a too-steep slope
  pit: boolean;            // stepped into a sprinkler pit this step
}

export function slopeClass(deg: number, wet: boolean): 'ok' | 'slow' | 'steep' | 'tooSteep' {
  const too = wet ? WET_TOO_STEEP_DEG : TOO_STEEP_DEG;
  const steep = wet ? WET_STEEP_DEG : STEEP_DEG;
  if (deg > too) return 'tooSteep';
  if (deg > steep) return 'steep';
  if (deg >= SLOW_DEG) return 'slow';
  return 'ok';
}

export function slopeFactor(deg: number, wet: boolean): number {
  switch (slopeClass(deg, wet)) {
    case 'ok': return 1;
    case 'slow': return 1 - SLOPE_SLOW * (deg - SLOW_DEG);
    case 'steep': return STEEP_MUL;
    default: return 0;
  }
}

export function speedFor(
  surface: Surface, slopeDeg: number, r: number, mode: 'walk' | 'hurry' | 'brace', tired: boolean, wobble: boolean,
): number {
  const modeMul = mode === 'brace' ? BRACE_MUL : mode === 'hurry' && !tired ? HURRY_MUL : 1;
  return WALK_SPEED * surface.speed * slopeFactor(slopeDeg, surface.wetness > MUD_WET) * loadFactor(r) * modeMul *
    (tired ? TIRED_MUL : 1) * (wobble ? WOBBLE_MUL : 1);
}

/** Moves vel toward target: up when speeding up, down when slowing. accel = signed change of speed / dt. */
export function approachVelocity(vel: Vec2, target: Vec2, dt: number): { vel: Vec2; accel: number } {
  if (dt <= 0) return { vel: [vel[0], vel[1]], accel: 0 };
  const v0 = Math.hypot(vel[0], vel[1]);
  const v1 = Math.hypot(target[0], target[1]);
  const dx = target[0] - vel[0], dz = target[1] - vel[1];
  const dist = Math.hypot(dx, dz);
  const step = (v1 > v0 ? ACCEL_UP : ACCEL_DOWN) * dt;
  const out: Vec2 = dist <= step ? [target[0], target[1]] : [vel[0] + (dx / dist) * step, vel[1] + (dz / dist) * step];
  return { vel: out, accel: (Math.hypot(out[0], out[1]) - v0) / dt };
}

function wrapAngle(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
function clamp(v: number, lo: number, hi: number): number { return Math.min(hi, Math.max(lo, v)); }
function isWater(s: Surface): boolean {
  return s.depth > 0 || s.type === GROUND.shallow || s.type === GROUND.wade || s.type === GROUND.deep;
}

/** Turns facing toward dir (yaw f faces (sin f, cos f)) at up to 4 rad/s, 2.5 when r > 1. */
export function turnToward(facing: number, dir: Vec2, dt: number, r: number): { facing: number; yawRate: number } {
  const len = Math.hypot(dir[0], dir[1]);
  if (len < 1e-6 || dt <= 0) return { facing, yawRate: 0 };
  const d = wrapAngle(Math.atan2(dir[0], dir[1]) - facing);
  const lim = (r > 1 ? TURN_RATE_LOADED : TURN_RATE) * dt;
  const step = clamp(d, -lim, lim);
  return { facing: wrapAngle(facing + step), yawRate: step / dt };
}

export function stepMove(sim: Sim, t: Terrain, input: InputState, dt: number): MoveResult {
  const c = sim.carrier;
  const px = c.pos[0], pz = c.pos[2];
  const r = loadRatio(c.hod, c.oilcloth);
  const here = surfaceAt(t, sim, px, pz);
  const mv = input.move;
  const still = Math.hypot(mv[0], mv[1]) < STILL_EPS;
  const v0 = Math.hypot(c.vel[0], c.vel[2]);

  // mud: standing still sinks, otherwise the sink drains away
  if (still && here.type === GROUND.mud) c.sink = Math.min(MUD_SINK_MAX, c.sink + MUD_SINK * dt);
  else c.sink = Math.max(0, c.sink - SINK_DECAY * dt);

  // target velocity: speed along the move, halved while sunk
  let target: Vec2 = [0, 0];
  if (!still && c.mode !== 'stumble') {
    const along = t.slopeAt(px, pz, Math.atan2(mv[0], mv[1]))[0];
    const mode = input.brace ? 'brace' : input.hurry ? 'hurry' : 'walk';
    let speed = speedFor(here, Math.abs(along) * RAD_DEG, r, mode, c.stamina <= 0, c.zone === 'wobble');
    if (c.sink > SINK_SLOW) speed *= SINK_SLOW_MUL;
    target = [mv[0] * speed, mv[1] * speed];
  }
  const tv = approachVelocity([c.vel[0], c.vel[2]], target, dt);
  const turn = still ? { facing: c.facing, yawRate: 0 } : turnToward(c.facing, mv, dt, r);

  const b = t.bounds;
  const nx = clamp(px + tv.vel[0] * dt, b.minX, b.maxX);
  const nz = clamp(pz + tv.vel[1] * dt, b.minZ, b.maxZ);
  const next = nx === px && nz === pz ? here : surfaceAt(t, sim, nx, nz);

  let vel: Vec2 = tv.vel;
  let fx = px, fz = pz;
  let sFinal = here;
  let drop = 0, enteredDeep = false, slid = false, pit = false;

  if (next.type === GROUND.deep) {
    enteredDeep = true;
    vel = [0, 0];
  } else {
    const dh = next.height - here.height;
    if (dh > 0 && slopeClass(t.slopeDeg(nx, nz), next.wetness > MUD_WET) === 'tooSteep') {
      // slide back to the last safe spot
      fx = c.lastSafe[0]; fz = c.lastSafe[2];
      sFinal = surfaceAt(t, sim, fx, fz);
      vel = [0, 0];
      slid = true;
    } else if (dh > STEP_UP_MAX || (dh >= STEP_UP_MIN && c.hod.hands !== null && dh > STEP_UP_HANDS_MAX)) {
      vel = [0, 0];   // blocked, or refused with hands full
    } else {
      fx = nx; fz = nz; sFinal = next;
      if (dh >= STEP_UP_MIN) {
        if (c.mode !== 'stumble') {
          c.mode = 'stepup';
          c.modeT = 0;
          c.stepUp = { from: c.pos[1], to: next.height };
          c.stamina = Math.max(0, c.stamina - STEP_STAMINA);
        }
      } else if (dh < -DROP_JOLT_H) {
        drop = -dh;
        if (drop < DROP_FALL_H) c.tilt[0] += 0.3 * Math.max(r, JOLT_MIN_R);
      }
      if (t.pitAt(nx, nz) && !t.pitAt(px, pz)) {
        pit = true;
        c.tilt[0] += PIT_JOLT * Math.max(r, JOLT_MIN_R);
      }
    }
  }

  // height: a step-up eases up over STEP_UP_T, otherwise stand on the surface less the mud sink
  let y = sFinal.height - c.sink;
  if (c.mode === 'stepup' && c.stepUp) {
    const f = Math.min(1, c.modeT / STEP_UP_T);
    y = c.stepUp.from + (c.stepUp.to - c.stepUp.from) * f * f * (3 - 2 * f);
    if (f >= 1) {
      c.mode = 'walk';
      c.modeT = 0;
      c.stepUp = null;
    }
  }

  const v1 = Math.hypot(vel[0], vel[1]);
  const accel = dt > 0 ? (v1 - v0) / dt : 0;
  const moved = Math.hypot(fx - px, fz - pz);
  const grade = !slid && moved > 1e-6 ? (sFinal.height - here.height) / moved : 0;

  c.pos = [fx, y, fz];
  c.vel = [vel[0], 0, vel[1]];
  c.accel = accel;
  c.facing = turn.facing;
  c.yawRate = turn.yawRate;

  // the last safe spot (dry, not too steep) and the last waypost passed
  if (!isWater(sFinal) && slopeClass(t.slopeDeg(fx, fz), sFinal.wetness > MUD_WET) !== 'tooSteep') {
    c.lastSafe = [fx, sFinal.height, fz];
  }
  const wp = nearestPiece(sim.world.pieces, fx, fz, WAYPOST_NEAR, (p) => p.kind === 'waypost');
  if (wp) c.respawn = [wp.a[0], wp.a[1], wp.a[2]];

  return {
    speed: v1, accel, surface: sFinal, slope: t.slopeAt(fx, fz, c.facing), grade,
    drop, enteredDeep, slid, pit,
  };
}
