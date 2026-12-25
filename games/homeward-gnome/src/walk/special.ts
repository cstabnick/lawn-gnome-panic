// Special poses of the walk (step-up, stumble, fall and get-up, climbing, zip, haul, sitting and resting) over the gait.
// Each mode returns a whole pose; a mode change blends from the last pose over 0.2 s (walk-and-animation.md).
import { blendPose, seatLean, type Pose, type Vec3 } from '@lawn/procedural';
import { FALL_T, GETUP_T, HAUL_T, STEP_UP_T } from '../config';
import { MODE_CODE } from '../types';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';
import type { UpperOut } from './upper';
import type { Part } from './layer';

const M = MODE_CODE;
const PART_KEYS: Part[] = ['legL', 'legR', 'armL', 'armR', 'body'];
const BLEND_T = 0.2;          // mode change blend, s
const GETUP_SIT = 0.4;        // lying -> sitting, s
const GETUP_HOLD = 1.0;       // sitting hold, s
const REST_T = 1.5;           // sit -> lie back, s
const ZIP_FULL_DECEL = 3;     // m/s^2 for the full zip lean (ZIP_ACCEL)
const ZIP_MAX_LEAN = 0.3;     // rad

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
/** z out: positive on the gnome's left side, negative on the right. */
const outZ = (left: boolean, v: number) => (left ? v : -v);
const vec = (x: number, y = 0, z = 0): Vec3 => [x, y, z];
const halfStride = (v: Vec3): Vec3 => [v[0] * 0.5, v[1], v[2]];

function sitPose(): Pose<Part> {
  return { legL: vec(-1.57), legR: vec(-1.57), armL: vec(0.5), armR: vec(0.5), body: vec(0), lift: -0.26 };
}

/** Lying after a fall at fraction k (k = 1 is the lying pose). */
function fallPose(s: WalkSignals, k: number): Pose<Part> {
  const forward = Math.abs(s.fallDir[0]) >= Math.abs(s.fallDir[1]);
  return {
    legL: vec(0), legR: vec(0),
    armL: vec(0, 0, outZ(true, 1.2)), armR: vec(0, 0, outZ(false, 1.2)),
    body: forward ? vec(s.fallDir[0] * 1.57 * k) : vec(0, 0, s.fallDir[1] * 1.4 * k),
    lift: -0.2 * k,
  };
}

function getupPose(s: WalkSignals, g: GaitOut, u: UpperOut): Pose<Part> {
  const lying = fallPose(s, 1);
  const sit = sitPose();
  const stand: Pose<Part> = { legL: g.legL, legR: g.legR, armL: u.armL, armR: u.armR, body: u.body, lift: g.lift };
  const t = s.modeT;
  if (t < GETUP_SIT) return blendPose(lying, sit, smooth(t / GETUP_SIT));
  if (t < GETUP_HOLD) return sit;
  if (t < GETUP_T) return blendPose(sit, stand, smooth((t - GETUP_HOLD) / (GETUP_T - GETUP_HOLD)));
  return stand;
}

function climbPose(s: WalkSignals, g: GaitOut): Pose<Part> {
  const a = Math.sin(2 * Math.PI * s.climbPhase);
  if (s.climb === 2 || s.climb === 3) {
    // rope up (2) and rope down (3): lean back, hand over hand, legs at half stride (reversed going down)
    const up = s.climb === 2;
    return {
      legL: halfStride(up ? g.legL : g.legR),
      legR: halfStride(up ? g.legR : g.legL),
      armL: vec(-1.5 + 0.25 * a), armR: vec(-1.5 - 0.25 * a),
      body: vec(-0.35), lift: 0,
    };
  }
  // ladder (1): upright, arms and legs alternate on the rungs
  return {
    legL: vec(-0.375 - 0.225 * a), legR: vec(-0.375 + 0.225 * a),
    armL: vec(-2.35 - 0.25 * a), armR: vec(-2.35 + 0.25 * a),
    body: vec(-0.05), lift: 0,
  };
}

function resetZip(st: Record<string, number>, speed: number) {
  st.s_zipV = 0;
  st.s_zipVel = 0;
  st.s_zipDecel = 0;
  st.s_zipPrev = speed;
}

function zipPose(dt: number, s: WalkSignals, st: Record<string, number>): Pose<Part> {
  const decel = dt > 0 ? (st.s_zipPrev - s.speed) / dt : 0;
  const state = { value: st.s_zipV, vel: st.s_zipVel, decel: st.s_zipDecel };
  const lean = seatLean(state, decel, dt, { fullDecel: ZIP_FULL_DECEL, maxLean: ZIP_MAX_LEAN });
  st.s_zipV = state.value;
  st.s_zipVel = state.vel;
  st.s_zipDecel = state.decel;
  st.s_zipPrev = s.speed;
  return { legL: vec(-0.3), legR: vec(-0.3), armL: vec(-2.9), armR: vec(-2.9), body: vec(lean), lift: 0 };
}

function hauledPose(s: WalkSignals): Pose<Part> {
  const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * s.climbPhase);   // 0 at the start of a stroke, 1 at the end
  const rock = 0.15 * (2 * k - 1) * smooth(s.modeT / HAUL_T);
  return {
    legL: vec(0, 0, outZ(true, 0.1)), legR: vec(0, 0, outZ(false, 0.1)),
    armL: vec(-1.6 + 1.2 * k), armR: vec(-1.6 + 1.2 * k),
    body: vec(rock), lift: 0,
  };
}

function stepUpPose(s: WalkSignals, g: GaitOut, u: UpperOut): Pose<Part> {
  const k = smooth(s.modeT / STEP_UP_T);
  const leadLeft = g.legL[0] <= g.legR[0];   // the leg swung furthest forward leads
  const lead = vec(-1.1 * k);
  const trail = vec(0);
  const handsFree = s.handsFree > 0.5;
  return {
    legL: leadLeft ? lead : trail,
    legR: leadLeft ? trail : lead,
    armL: handsFree ? vec(-0.8, u.armL[1], u.armL[2]) : u.armL,
    armR: handsFree ? vec(-0.8, u.armR[1], u.armR[2]) : u.armR,
    body: vec(u.body[0] + (s.load > 0.3 ? 0.35 : 0.25) * k, u.body[1], u.body[2]),
    lift: 0,
  };
}

function stumblePose(s: WalkSignals, g: GaitOut, u: UpperOut): Pose<Part> {
  const w = Math.sin(8 * Math.PI * s.modeT);
  return {
    legL: vec(0, 0, outZ(true, 0.1)), legR: vec(0, 0, outZ(false, 0.1)),
    armL: vec(-1.5 + 1.2 * w, 0, outZ(true, 0.9)), armR: vec(-1.5 - 1.2 * w, 0, outZ(false, 0.9)),
    body: u.body, lift: g.lift,
  };
}

function restPose(s: WalkSignals): Pose<Part> {
  const k = smooth(s.modeT / REST_T);
  return { ...sitPose(), body: vec(-1.57 * k), lift: -0.26 + 0.5 * k };
}

function specialPose(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut, u: UpperOut): Pose<Part> {
  if (s.mode !== M.zip || st.s_zipV === undefined) resetZip(st, s.speed);
  switch (s.mode) {
    case M.stepup: return stepUpPose(s, g, u);
    case M.stumble: return stumblePose(s, g, u);
    case M.fall: return fallPose(s, smooth(s.modeT / FALL_T));
    case M.getup: return getupPose(s, g, u);
    case M.climb: return climbPose(s, g);
    case M.zip: return zipPose(dt, s, st);
    case M.haul: return hauledPose(s);
    case M.sit: return sitPose();
    case M.rest: return restPose(s);
    default:
      return { legL: g.legL, legR: g.legR, armL: u.armL, armR: u.armR, body: u.body, lift: g.lift };
  }
}

function packPose(prefix: string, pose: Pose<Part>, st: Record<string, number>) {
  for (const part of PART_KEYS) {
    const v = pose[part] ?? vec(0);
    for (let i = 0; i < 3; i++) st[`${prefix}_${part}${i}`] = v[i];
  }
  st[`${prefix}_lift`] = pose.lift ?? 0;
}

function unpackPose(prefix: string, st: Record<string, number>): Pose<Part> {
  const pose: Pose<Part> = {};
  for (const part of PART_KEYS) {
    pose[part] = vec(st[`${prefix}_${part}0`], st[`${prefix}_${part}1`], st[`${prefix}_${part}2`]);
  }
  pose.lift = st[`${prefix}_lift`];
  return pose;
}

export function solveSpecial(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut, u: UpperOut): Pose<Part> {
  const raw = specialPose(dt, s, st, g, u);
  if (st.s_mode === undefined) {
    st.s_mode = s.mode;
    st.s_blend = 1;
  } else if (st.s_mode !== s.mode) {
    packPose('s_from', unpackPose('s_last', st), st);
    st.s_mode = s.mode;
    st.s_blend = 0;
  }
  let out = raw;
  if (st.s_blend < 1) {
    st.s_blend = Math.min(1, st.s_blend + dt / BLEND_T);
    out = blendPose(unpackPose('s_from', st), raw, smooth(st.s_blend));
  }
  packPose('s_last', out, st);
  return out;
}
