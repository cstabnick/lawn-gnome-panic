// Gait solver: leg swing, hip hike and footfall timing from the ground under each foot. Pure (no three.js).
// Design: docs/design/homeward-gnome/walk-and-animation.md "The gait". Tuning lives in config.ts.
import {
  ALPHA_SIN_MAX, BOB_FLATTEN, BOB_FLATTEN_LOAD, HIP_H, HIP_HIKE, HIP_HIKE_LOAD, KNEE_MAX, MUD_STICK, MUD_STRIDE,
  SETTLE_SPEED, STANCE, STANCE_LOADED, STEP_F0, STEP_FK, STEP_F_LOAD, STEP_F_MAX, STEP_F_MIN, SWING_SPLAY,
} from '../config';
import { GROUND, type Vec3 } from '../types';
import type { WalkSignals } from './signals';

export interface GaitOut {
  legL: Vec3; legR: Vec3; lift: number;
  hike: number;            // body roll added by the hip hike (rad)
  alpha: number;           // current leg swing amplitude
  phase: number;           // gait phase 0..1
  landed: 0 | 1 | 2;       // 1 left foot, 2 right foot landed this frame
}

// Local tuning (walk-and-animation.md "Ground types" and "Tuning"); move to config.ts if the planner wants them there.
const ROCK_STRIDE = 0.85;      // rock and moss
const ROCK_BOB = 0.2;          // extra bob flattening on rock and moss
const BRACE_STRIDE = 0.6;
const DEEP_DEPTH = 0.15;       // m of water at the gnome
const DEEP_STRIDE = 0.7;
const TIRED = 0.25;            // stamina below this
const TIRED_STRIDE = 0.8;
const ROUGH_BUMP = 0.25;
const ROUGH_HIKE = 1.5;
const BOB_MAX = 0.95;
const MUD_OVERSHOOT = 0.15;    // rad, the pull out of the mud
const SAMPLE_M = 0.3;          // ground samples sit at along -0.3, 0, +0.3 m
const STANCE_OVER = 0.3;       // stance x may run this far past alpha before the clamp
const SETTLE_RATE = 6;         // 1/s, how fast the legs fade at rest
const PHASE_EASE = 4;          // 1/s, how fast the phase eases to a double stance at rest

interface Leg { x: number; z: number; stance: boolean; entering: boolean; u: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (u: number) => u * u * (3 - 2 * u);
const wrap = (p: number) => p - Math.floor(p);

// Ground height at a fore-aft offset, from the samples at -0.3, 0, +0.3 m.
function sampleGround(g: number[], along: number): number {
  const a = clamp(along, -SAMPLE_M, SAMPLE_M);
  return a <= 0
    ? g[0] + (g[1] - g[0]) * (a + SAMPLE_M) / SAMPLE_M
    : g[1] + (g[2] - g[1]) * a / SAMPLE_M;
}

export function solveGait(dt: number, s: WalkSignals, st: Record<string, number>): GaitOut {
  const speed = Math.max(0, s.speed);
  const load = s.load;
  const pos = s.pos;
  const fx = Math.sin(s.facing), fz = Math.cos(s.facing);
  const terrain = s.terrain;
  const mud = terrain === GROUND.mud;
  const rough = terrain === GROUND.rock || terrain === GROUND.moss;

  // Stride from speed: step frequency, stride length, swing amplitude.
  const f = clamp(STEP_F0 + STEP_FK * speed, STEP_F_MIN, STEP_F_MAX) * (1 + STEP_F_LOAD * load);
  let mul = 1;
  if (mud) mul *= MUD_STRIDE;
  if (rough) mul *= ROCK_STRIDE;
  if (s.brace > 0.5) mul *= BRACE_STRIDE;
  if (s.depth > DEEP_DEPTH) mul *= DEEP_STRIDE;
  if (s.stamina < TIRED) mul *= TIRED_STRIDE;
  const stride = (speed / f) * mul;
  const alpha = Math.asin(clamp(stride / (2 * HIP_H), 0, ALPHA_SIN_MAX));
  const share = load > 0.5 ? STANCE_LOADED : STANCE;

  // At rest: the legs and lift fade to 0 (settle weight), the phase eases to a double stance (no shuffle).
  const prevSettle = st.g_settle ?? 1;
  const settle = prevSettle + ((speed < SETTLE_SPEED ? 0 : 1) - prevSettle) * Math.min(1, dt * SETTLE_RATE);
  st.g_settle = settle;
  let phase = st.g_phase ?? 0;
  if (speed < SETTLE_SPEED) {
    const ds = (share - 0.5) / 2;                       // centre of the double stance window
    const target = Math.round((phase - ds) / 0.5) * 0.5 + ds;
    const diff = target - phase - Math.round(target - phase);
    phase = wrap(phase + diff * Math.min(1, dt * PHASE_EASE));
  } else {
    phase = wrap(phase + (f / 2) * dt);
  }
  st.g_phase = phase;

  // One leg: stance pins the foot in the world; swing sweeps back to front. Mud holds the pin a little longer.
  const fwdOf = (px: number, pz: number) => (px - pos[0]) * fx + (pz - pos[2]) * fz;
  const leg = (k: 'L' | 'R', ph: number): Leg => {
    const nominal = ph < share;
    const wasIn = (st[`g_in${k}`] ?? 0) === 1;
    let stuck = st[`g_stuck${k}`] ?? 0;
    if (nominal) stuck = 0;
    let stance = nominal;
    if (!nominal && mud && (wasIn || stuck > 0)) {
      if (stuck < MUD_STICK) { stance = true; stuck += dt; } else stuck = 0;
    }
    const entering = stance && !wasIn;
    let x = 0, z = 0, u = 0;
    if (stance) {
      if (entering) {
        st[`g_px${k}`] = pos[0] + fx * HIP_H * Math.tan(alpha);
        st[`g_pz${k}`] = pos[2] + fz * HIP_H * Math.tan(alpha);
      }
      const along = fwdOf(st[`g_px${k}`] ?? pos[0], st[`g_pz${k}`] ?? pos[2]);
      x = clamp(Math.atan2(-along, HIP_H), -(alpha + STANCE_OVER), alpha + STANCE_OVER);
      st[`g_xs${k}`] = x;
    } else {
      u = clamp((ph - share) / (1 - share), 0, 1);
      const xs = st[`g_xs${k}`] ?? alpha;
      x = xs + (-alpha - xs) * smooth(u);
      if (mud) x -= MUD_OVERSHOOT * Math.sin(Math.PI * u);
      z = (k === 'L' ? 1 : -1) * SWING_SPLAY * Math.sin(Math.PI * u);
    }
    st[`g_in${k}`] = stance ? 1 : 0;
    st[`g_stuck${k}`] = stuck;
    return { x, z, stance, entering, u };
  };
  const L = leg('L', phase);
  const R = leg('R', wrap(phase + 0.5));
  const landed: 0 | 1 | 2 = L.entering ? 1 : R.entering ? 2 : 0;
  st.landed = landed;

  // Bob: a rigid stance leg vaults the hip; the knee-like flattening removes most of it.
  let bobSum = 0, n = 0;
  for (const g of [L, R]) if (g.stance) { bobSum += 1 - Math.cos(g.x); n++; }
  const flatten = Math.min(BOB_MAX, BOB_FLATTEN + BOB_FLATTEN_LOAD * load + (rough ? ROCK_BOB : 0));
  let lift = n ? -HIP_H * (bobSum / n) * (1 - flatten) : 0;

  // Uneven ground: the body drops to the lower foot; the higher leg is shortened by swinging it forward (or splayed).
  const alongL = HIP_H * Math.tan(-L.x), alongR = HIP_H * Math.tan(-R.x);
  const gL = sampleGround(s.groundL, alongL), gR = sampleGround(s.groundR, alongR);
  lift += Math.min(gL, gR);
  const dh = Math.abs(gL - gR);
  const thk = Math.acos(clamp(1 - dh / HIP_H, Math.cos(KNEE_MAX), 1));
  let xL = L.x, xR = R.x, zL = L.z, zR = R.z;
  if (gL >= gR) {
    if (alongL >= 0) xL -= thk; else zL += thk;
  } else if (alongR >= 0) xR -= thk; else zR -= thk;

  // Side slope: the uphill leg (slope[1] > 0 is uphill to the gnome's left) splays out.
  const side = s.slope[1] ?? 0;
  if (side >= 0) zL += Math.abs(side) / 2; else zR -= Math.abs(side) / 2;

  // Hip hike: roll toward the stance side while a leg swings; bigger on rough ground.
  const amp = (HIP_HIKE + HIP_HIKE_LOAD * load) * (s.bump > ROUGH_BUMP ? ROUGH_HIKE : 1);
  let hike = 0;
  if (!L.stance) hike += amp * Math.sin(Math.PI * L.u);
  if (!R.stance) hike -= amp * Math.sin(Math.PI * R.u);

  const lim = alpha + KNEE_MAX;
  const legX = (v: number) => clamp(v, -lim, lim) * settle;
  const legL: Vec3 = [legX(xL), 0, zL * settle];
  const legR: Vec3 = [legX(xR), 0, zR * settle];
  return {
    legL, legR, lift: lift * settle, hike: hike * settle, alpha, phase, landed,
  };
}
