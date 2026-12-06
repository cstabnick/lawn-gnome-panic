// Upper body solver: body lean and roll, and the arm pose for each carry situation. Owned by A3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec3 } from '../types';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';
import { stepSpring, type SpringState } from '@lawn/procedural';
import { LEAN_LOAD, LEAN_UP, LEAN_DOWN, LEAN_SPEED, ARM_SWING, ARM_SWING_LOAD, STRAP_X, STRAP_Z, FRONT_X, FRONT_Z, WOBBLE, STUMBLE, WALK_SPEED } from '../config';
import { clampArmZ } from './armClear';

export interface UpperOut { body: Vec3; armL: Vec3; armR: Vec3 }

const LEAN_SPRING = { rate: 10, damping: 0.9, max: 1 / 120 };
const HURRY_LEAN = 0.06;
const TIRED_LEAN = 0.05;
const TIRED_NOD = 0.03;
const FRONT_BOB = 0.03;
const BRACE_X = -0.2;
const BRACE_Z = 0.35;
const WADE_X = -0.7;
const WADE_Z = 0.45;
const WOBBLE_Z = 1.2;
const UNLOADED_Z = 0.05;
const LOAD_EPS = 0.05;

export function solveUpper(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut): UpperOut {
  const load = s.load;
  const front = s.front > 0.5;
  const handsFree = s.handsFree > 0.5;
  const hurry = s.hurry > 0.5;
  const tired = s.stamina < 0.25;
  const slope = s.slope;
  const tilt = s.tilt;

  // Posture: forward lean (rx) follows a target with a spring; the balance tilt is added on top.
  let target = LEAN_LOAD * load * (front ? -0.4 : 1)
    + LEAN_UP * Math.max(0, slope[0])
    - LEAN_DOWN * Math.max(0, -slope[0])
    + LEAN_SPEED * s.speed / WALK_SPEED;
  if (hurry) target += HURRY_LEAN;
  if (tired) target += TIRED_LEAN + TIRED_NOD * Math.sin(4 * Math.PI * g.phase);
  const spring: SpringState = { value: st.u_rx ?? 0, vel: st.u_rxv ?? 0 };
  stepSpring(spring, target, dt, LEAN_SPRING);
  st.u_rx = spring.value;
  st.u_rxv = spring.vel;
  const body: Vec3 = [spring.value + tilt[0], 0, tilt[1] + slope[1] / 2 + g.hike + s.bridgeRoll];

  // Arms: swing amplitude, then the situation's pose.
  let k = ARM_SWING;
  if (hurry) k *= 1.5;
  if (tired) k *= 0.5;
  const swingL = k * g.legR[0];
  const swingR = k * g.legL[0];
  const bob = FRONT_BOB * Math.sin(4 * Math.PI * g.phase);

  let xL: number, zL: number, xR: number, zR: number;
  if (front) {
    xL = xR = FRONT_X + bob;
    zL = -FRONT_Z;
    zR = FRONT_Z;
  } else if (load > LOAD_EPS) {
    const scale = 1 - ARM_SWING_LOAD * Math.min(1, load);
    xL = STRAP_X + swingL * scale;
    xR = STRAP_X + swingR * scale;
    zL = -STRAP_Z;
    zR = STRAP_Z;
  } else {
    xL = swingL;
    xR = swingR;
    zL = UNLOADED_Z;
    zR = -UNLOADED_Z;
  }

  if (s.brace > 0.5) {
    xL = xR = BRACE_X;
    zL = BRACE_Z;
    zR = -BRACE_Z;
  }
  if (s.depth > 0.15) {
    xL = xR = WADE_X;
    zL = WADE_Z;
    zR = -WADE_Z;
  }

  // Wobble: the high side's arm lifts out as a counterweight.
  if (handsFree && Math.abs(tilt[1]) > WOBBLE) {
    const amount = WOBBLE_Z * Math.min(1, (Math.abs(tilt[1]) - WOBBLE) / (STUMBLE - WOBBLE));
    if (tilt[1] > 0) zL = amount;
    else zR = -amount;
  }

  return {
    body,
    armL: [xL, 0, clampArmZ(true, xL, 0, zL)],
    armR: [xR, 0, clampArmZ(false, xR, 0, zR)],
  };
}
