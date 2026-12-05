// Seated weight: a driver or passenger is pushed forward when their vehicle brakes, then settles back into the seat.
// A damped spring (the same style as bodyRoll.ts) follows the vehicle's longitudinal deceleration, so a hard stop leans
// the occupant forward a little, a touch past the target as the car stops, and eases back. Pure: no DOM, no allocation.
import { stepSpring } from '@lawn/procedural';
import { SEAT_LEAN_FULL_DECEL, SEAT_LEAN_MAX } from '../config';

/** Natural rate of the lean spring, rad/s. */
const SPRING_RATE = 9;
/** Damping ratio: below 1 so the occupant rocks a little past the stop and back. */
const DAMPING = 0.6;
/** Deceleration smoothing, per second. */
const ACCEL_RATE = 10;
/** Largest step fed to the spring, so a hitch cannot blow it up. */
const MAX_STEP = 0.04;
/** Pressed back into the seat by acceleration, an occupant leans less than they lurch forward when braking. */
const BACK_FRACTION = 0.4;

export interface SeatWeight {
  /** Smoothed deceleration along the vehicle's heading, m/s^2 (+ = braking). */
  decel: number;
  /** Current lean, radians (+ = forward). */
  lean: number;
  /** Lean velocity, rad/s. */
  vel: number;
}

export function newSeatWeight(): SeatWeight {
  return { decel: 0, lean: 0, vel: 0 };
}

/**
 * Advance one frame. `decelMs2` is the vehicle's deceleration along its forward direction (+ = slowing down when moving
 * forward, - = speeding up), `dt` > 0 seconds. Returns the lean in radians (+ = pitches forward), also stored in state.lean.
 */
export function stepSeatWeight(state: SeatWeight, decelMs2: number, dt: number): number {
  if (!(dt > 0)) return state.lean;
  state.decel += (decelMs2 - state.decel) * Math.min(1, ACCEL_RATE * dt);
  const k = Math.max(-BACK_FRACTION, Math.min(1, state.decel / SEAT_LEAN_FULL_DECEL));
  const target = k * SEAT_LEAN_MAX;
  // The spring state is the lean and its velocity; the package integrates it.
  const sp = { value: state.lean, vel: state.vel };
  stepSpring(sp, target, dt, { rate: SPRING_RATE, damping: DAMPING, max: MAX_STEP });
  state.lean = sp.value;
  state.vel = sp.vel;
  return state.lean;
}
