// Balance: tipping, righting and the stumble/fall state (mechanics §2). Pure.
import type { BalanceZone, CarrierState, InputState, Sim, Vec2 } from '../types';
import {
  A0, ACC_D, BRACE_K, CURRENT_D, DAMP, FALL, GNOME_COM, K0, LEAN_U, LOAD_A, POSTURE_TRIM, SLIP_SLOPE, SLOPE_D,
  STUMBLE, STUMBLE_T, TURN_D, WIND_D, WOBBLE,
} from '../config';
import type { MoveResult } from './move';
import { noise } from './rng';
import { centreOfMass, loadRatio, stackHeight } from './load';
import { windAt } from './weather';
import { sprinklerAt } from './wet';

export interface Disturb { pitch: number; roll: number }
export function tippingA(r: number, comHeight: number): number {
  return A0 * (1 + LOAD_A * r * comHeight / GNOME_COM);
}
export function rightingK(stamina: number, brace: boolean): number {
  return K0 * (0.55 + 0.45 * stamina / 100) * (brace ? BRACE_K : 1);
}
export function staticOffset(com: { side: number; height: number; fore: number }): Vec2 {
  return [-Math.atan2(com.fore, com.height) * (1 - POSTURE_TRIM), -Math.atan2(com.side, com.height)];
}
export function integrateAxis(
  theta: number, vel: number, a: number, k: number, offset: number, disturb: number, input: number, dt: number,
): [number, number] {
  const acc = (a - k) * theta + a * offset - DAMP * vel + disturb + LEAN_U * input;
  const v = vel + acc * dt;
  return [theta + v * dt, v];
}
export function zoneOf(tilt: Vec2): BalanceZone {
  const m = Math.max(Math.abs(tilt[0]), Math.abs(tilt[1]));
  if (m < WOBBLE) return 'steady';
  if (m < STUMBLE) return 'wobble';
  if (m < FALL) return 'stumble';
  return 'fall';
}
export interface DisturbIn {             // everything already in the gnome's frame; n1..n4 are noise values in -1..1
  slope: Vec2; accel: number; speed: number; yawRate: number; windSide: number; windAhead: number; stackH: number;
  currentSide: number; depth: number; pushSide: number; pushAhead: number; bump: number; slip: number; slopeDeg: number;
  comFore: number; n1: number; n2: number; n3: number; n4: number;
}
export function disturbValues(d: DisturbIn): Disturb {
  const slipOn = d.slopeDeg > SLIP_SLOPE;
  const pitch = -SLOPE_D * Math.sin(d.slope[0]) * (d.comFore >= 0 ? 1 : -1)
    - ACC_D * d.accel + WIND_D * d.windAhead * 0.5 + d.pushAhead * 0.5
    + d.n1 * d.bump * d.speed * 3 + (slipOn ? d.n3 * d.slip * 2 : 0);
  const roll = -SLOPE_D * Math.sin(d.slope[1]) + TURN_D * d.speed * d.yawRate
    + WIND_D * d.windSide * (1 + d.stackH) + CURRENT_D * d.currentSide * d.depth + d.pushSide
    + d.n2 * d.bump * d.speed * 3 + (slipOn ? d.n4 * d.slip * 2 : 0);
  return { pitch, roll };
}

type Com = { side: number; height: number; fore: number };

/** Load ratio and centre of mass; a set-down hod leaves the bare gnome. */
function loadOf(c: CarrierState): { r: number; com: Com; stackH: number } {
  if (!c.hodOn) return { r: 0, com: { side: 0, height: GNOME_COM, fore: 0 }, stackH: 0 };
  return { r: loadRatio(c.hod, c.oilcloth), com: centreOfMass(c.hod, c.oilcloth), stackH: stackHeight(c.hod) };
}

export function disturbances(sim: Sim, m: MoveResult, _dt: number): Disturb {
  const c = sim.carrier;
  const [x, y, z] = c.pos;
  const f: Vec2 = [Math.sin(c.facing), Math.cos(c.facing)];
  const r: Vec2 = [-Math.cos(c.facing), Math.sin(c.facing)];
  const exposed = x > 80 && y > 12;
  const wind = windAt(sim.env, y, exposed);
  const push = sprinklerAt(sim.t, x, z).push;
  const { com, stackH } = loadOf(c);
  const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
  return disturbValues({
    slope: m.slope, accel: m.accel, speed: m.speed, yawRate: c.yawRate,
    windSide: dot(wind, r), windAhead: dot(wind, f), stackH,
    currentSide: dot(m.surface.current, r), depth: m.surface.depth,
    pushSide: dot(push, r), pushAhead: dot(push, f),
    bump: m.surface.bump, slip: m.surface.slip,
    slopeDeg: Math.hypot(m.slope[0], m.slope[1]) * 180 / Math.PI,
    comFore: com.fore,
    n1: noise(sim), n2: noise(sim), n3: noise(sim), n4: noise(sim),
  });
}

export function stepBalance(
  sim: Sim, m: MoveResult, _input: InputState, dt: number,
): 'none' | 'stumbled' | 'recovered' | 'fell' {
  const c = sim.carrier;
  const { r, com } = loadOf(c);
  const a = tippingA(r, com.height);
  const k = rightingK(c.stamina, c.brace);
  const d = disturbances(sim, m, dt);
  const off = staticOffset(com);
  let [p, pv] = integrateAxis(c.tilt[0], c.tiltVel[0], a, k, off[0], d.pitch, 0, dt);
  let [q, qv] = integrateAxis(c.tilt[1], c.tiltVel[1], a, k, off[1], d.roll, c.lean, dt);
  if (sim.god) {
    const lim = 0.95 * STUMBLE;
    p = Math.max(-lim, Math.min(lim, p));
    q = Math.max(-lim, Math.min(lim, q));
  }
  c.tilt = [p, q];
  c.tiltVel = [pv, qv];
  c.zone = zoneOf(c.tilt);
  const max = Math.max(Math.abs(p), Math.abs(q));
  if (max > FALL || (c.mode === 'stumble' && c.stumbleT > STUMBLE_T)) return 'fell';
  if (c.mode === 'walk' && c.zone === 'stumble') {
    c.mode = 'stumble'; c.modeT = 0; c.stumbleT = 0;
    return 'stumbled';
  }
  if (c.mode === 'stumble' && max < STUMBLE) {
    c.mode = 'walk'; c.stumbleT = 0;
    return 'recovered';
  }
  if (c.mode === 'stumble') c.stumbleT += dt;
  return 'none';
}
