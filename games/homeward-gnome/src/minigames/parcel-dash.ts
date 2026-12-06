// Parcel Dash: a Gnome Party slice of homeward-gnome. Four carriers with the same lopsided stack race across a
// short wet lawn. Built from the game's own rules (rules/move, rules/balance, rules/load); see course.ts.
// init/step/cpu/result are pure: no DOM, no three objects in the state, only the rng argument for randomness.
import type { MinigameDef, SeatInfo, SliceReport } from '@lawn/party';
import { FALL, FALL_T, GETUP_T, STUMBLE, STUMBLE_T, WOBBLE } from '../config';
import { disturbValues, integrateAxis, rightingK, staticOffset, tippingA, zoneOf } from '../rules/balance';
import { approachVelocity, speedFor, turnToward } from '../rules/move';
import { centreOfMass, loadRatio, stackHeight } from '../rules/load';
import { createParcelView } from './parcel-dash-view';
import { courseSlope, courseSlopeDeg, courseSurface, dashHod, FINISH_Z, LANE_X, POSTS_Z } from './course';

export interface DashSeat {
  x: number; z: number; f: number; vx: number; vz: number;
  p: number; q: number; pv: number; qv: number;   // tilt [pitch, roll] and their rates
  mode: 0 | 1 | 2 | 3;                            // 0 walk, 1 stumble, 2 down (fall + get-up), 3 finished
  mt: number;                                     // seconds in the mode
  post: number;                                   // z of the last waypost passed (respawn)
  fin: number;                                    // finish time in s, -1 until finished
  falls: number;
}
export interface DashState { t: number; seats: DashSeat[] }
export interface DashInput { x: number; y: number }   // the stick, -1..1, y = forward (toward the finish)
export const meta = {
  id: 'parcel-dash', title: 'Parcel Dash', game: 'homeward-gnome',
  goal: 'Carry a lopsided stack across the wet lawn to Burnet first.',
  controls: 'Steer with the stick or WASD; ease off to steady yourself. A fall sends you back to the last waypost.',
  maxSeconds: 45,
};

// The stack and its balance are fixed for the slice, so they are computed once from the game's own rules.
const HOD = dashHod();
const LOAD_R = loadRatio(HOD);
const COM = centreOfMass(HOD);
const STACK_H = stackHeight(HOD);
const TIP_A = tippingA(LOAD_R, COM.height);
const RIGHT_K = rightingK(100, false);
const OFFSET = staticOffset(COM);
const LANE_HALF = 1.4;                 // m either side of the lane centre
const Z_MAX = 8;                       // m behind the start line
const JITTER = 0.1;                    // CPU stick noise (full width)

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const RAD_DEG = 180 / Math.PI;

function fall(d: DashSeat): void {
  d.mode = 2;
  d.mt = 0;
  d.falls += 1;
  d.vx = 0;
  d.vz = 0;
  d.pv = 0;
  d.qv = 0;
}

function stepSeat(d: DashSeat, i: number, input: DashInput | null, dt: number, t: number, rng: () => number): void {
  if (d.mode === 3) return;
  if (d.mode === 2) {
    d.mt += dt;
    if (d.mt >= FALL_T + GETUP_T) {
      d.mode = 0;
      d.mt = 0;
      d.x = LANE_X[i];
      d.z = d.post;
      d.vx = 0;
      d.vz = 0;
      d.p = 0; d.q = 0; d.pv = 0; d.qv = 0;
    }
    return;
  }

  // Stick to world: x right, y toward -z (the finish). Length over 1 is scaled back to 1.
  const ix = input ? clamp(input.x, -1, 1) : 0;
  const iy = input ? clamp(input.y, -1, 1) : 0;
  const len = Math.hypot(ix, iy);
  const m = Math.min(1, len);
  const dir: [number, number] = len > 1e-6 ? [ix / len, -iy / len] : [0, 0];
  const steer: [number, number] = d.mode === 1 ? [0, 0] : dir;

  // Speed from the game's walk rules; a stumbling carrier stops.
  const surface = courseSurface(d.x, d.z);
  const wobble = zoneOf([d.p, d.q]) === 'wobble';
  const sp = d.mode === 1 ? 0 : m * speedFor(surface, courseSlopeDeg(d.x, d.z), LOAD_R, 'walk', false, wobble);
  const tv = approachVelocity([d.vx, d.vz], [dir[0] * sp, dir[1] * sp], dt);
  d.vx = tv.vel[0];
  d.vz = tv.vel[1];
  const turn = turnToward(d.f, steer, dt, LOAD_R);
  d.f = turn.facing;

  // Move, held inside the lane and short of the start line.
  let nx = d.x + d.vx * dt;
  const nz = Math.min(Z_MAX, d.z + d.vz * dt);
  const lo = LANE_X[i] - LANE_HALF, hi = LANE_X[i] + LANE_HALF;
  if (nx < lo || nx > hi) {
    nx = clamp(nx, lo, hi);
    d.vx = 0;
  }
  const oldZ = d.z;
  d.x = nx;
  d.z = nz;
  for (const pz of POSTS_Z) if (oldZ > pz && nz <= pz) d.post = pz;

  if (nz <= FINISH_Z) {
    d.mode = 3;
    d.fin = t;
    d.vx = 0;
    d.vz = 0;
    return;
  }

  // Balance: the stack's tilt, disturbed by the ground and the walk.
  const slope = courseSlope(d.x, d.z, d.f);
  const speed = Math.hypot(d.vx, d.vz);
  const dist = disturbValues({
    slope, accel: tv.accel, speed, yawRate: turn.yawRate, windSide: 0, windAhead: 0, stackH: STACK_H,
    currentSide: 0, depth: surface.depth, pushSide: 0, pushAhead: 0, bump: surface.bump, slip: surface.slip,
    slopeDeg: Math.hypot(slope[0], slope[1]) * RAD_DEG, comFore: COM.fore,
    n1: rng() * 2 - 1, n2: rng() * 2 - 1, n3: rng() * 2 - 1, n4: rng() * 2 - 1,
  });
  const [p, pv] = integrateAxis(d.p, d.pv, TIP_A, RIGHT_K, OFFSET[0], dist.pitch, 0, dt);
  const [q, qv] = integrateAxis(d.q, d.qv, TIP_A, RIGHT_K, OFFSET[1], dist.roll, 0, dt);
  d.p = p; d.pv = pv; d.q = q; d.qv = qv;

  // Stumble, recover or fall.
  const zone = zoneOf([p, q]);
  if (d.mode === 0) {
    if (zone === 'fall') fall(d);
    else if (zone === 'stumble') { d.mode = 1; d.mt = 0; }
  } else {
    d.mt += dt;
    if (zone === 'fall' || d.mt > STUMBLE_T) fall(d);
    else if (Math.max(Math.abs(p), Math.abs(q)) < STUMBLE) { d.mode = 0; d.mt = 0; }
  }
}

const def: MinigameDef<DashState, DashInput> = {
  meta,
  init(seats) {
    return {
      t: 0,
      seats: seats.map((_, i) => ({
        x: LANE_X[i], z: 0, f: Math.PI, vx: 0, vz: 0, p: 0, q: 0, pv: 0, qv: 0, mode: 0, mt: 0, post: 0, fin: -1, falls: 0,
      })),
    };
  },
  step(s, inputs, dt, rng) {
    s.t += dt;
    s.seats.forEach((d, i) => stepSeat(d, i, inputs[i] ?? null, dt, s.t, rng));
  },
  cpu(s, seat, rng) {
    const d = s.seats[seat];
    // Ease off while wobbling; stop while stumbling. Steer back to the lane centre.
    const scale = d.mode === 1 ? 0 : Math.max(Math.abs(d.p), Math.abs(d.q)) > 0.8 * WOBBLE ? 0.35 : 1;
    const steer = clamp(LANE_X[seat] - d.x, -1, 1);
    const jitter = (): number => (rng() - 0.5) * JITTER;
    return { x: clamp(steer * scale + jitter(), -1, 1), y: clamp(scale + jitter(), -1, 1) };
  },
  result(s, timeUp) {
    const allDone = s.seats.every((d) => d.fin >= 0);
    if (!timeUp && !allDone) return null;
    // Finished first (by time), then the rest by distance left (the smaller z is nearer the finish).
    const better = (b: DashSeat, a: DashSeat): boolean => {
      if (b.fin >= 0 || a.fin >= 0) return b.fin >= 0 && (a.fin < 0 || b.fin < a.fin);
      return b.z < a.z;
    };
    return s.seats.map((a) => s.seats.filter((b) => better(b, a)).length);
  },
  report(s, places, seats: readonly SeatInfo[]): SliceReport {
    const winners = places.flatMap((p, i) => (p === 0 ? [i] : []));
    const out: SliceReport = {
      stats: [
        { key: 'time', label: 'Time', unit: 's', format: '1dp', better: 'lower' },
        { key: 'left', label: 'Left', unit: 'm', format: '1dp', better: 'lower' },
      ],
      values: s.seats.map((d) => ({ time: d.fin >= 0 ? d.fin : null, left: d.fin >= 0 ? 0 : d.z - FINISH_Z })),
      notes: s.seats.map((d) => (d.fin >= 0 && d.falls === 0 ? 'No falls!' : null)),
    };
    const w = winners.length === 1 ? winners[0] : -1;
    if (w >= 0 && s.seats[w].fin >= 0) {
      out.headline = `${seats[w].name} delivered first in ${s.seats[w].fin.toFixed(1)}s!`;
    }
    return out;
  },
  createView: createParcelView,
};

export default def;
