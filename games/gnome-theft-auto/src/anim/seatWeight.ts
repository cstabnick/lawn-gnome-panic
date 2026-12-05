// Seated weight: a driver or passenger is pushed forward when their vehicle brakes, then settles back into the seat.
// The smoothing and the damped spring are the package's `seatLean` (@lawn/procedural); this file only holds GTA's tuning
// and the state. Pure: no DOM, no allocation.
import { newSeatLean, seatLean, type SeatLeanConfig, type SeatLeanState } from '@lawn/procedural';
import { SEAT_LEAN_FULL_DECEL, SEAT_LEAN_MAX } from '../config';

const CONFIG: SeatLeanConfig = {
  fullDecel: SEAT_LEAN_FULL_DECEL,
  maxLean: SEAT_LEAN_MAX,
  // Below critical damping so the occupant rocks a little past the stop and back; max is the largest sub-step.
  spring: { rate: 9, damping: 0.6, max: 0.04 },
  accelRate: 10,
  // Pressed back into the seat by acceleration, an occupant leans less than they lurch forward when braking.
  backFraction: 0.4,
};

/** The package's lean state (`decel` smoothed deceleration, `value` lean, `vel` lean velocity) plus `lean`, a copy of `value`. */
export interface SeatWeight extends SeatLeanState {
  /** Current lean, radians (+ = forward). */
  lean: number;
}

export function newSeatWeight(): SeatWeight {
  return { ...newSeatLean(), lean: 0 };
}

/** Back to rest (not seated, or a new ride). */
export function resetSeatWeight(state: SeatWeight): void {
  state.decel = state.value = state.vel = state.lean = 0;
}

/**
 * Advance one frame. `decelMs2` is the vehicle's deceleration along its forward direction (+ = slowing down when moving
 * forward, - = speeding up), `dt` > 0 seconds. Returns the lean in radians (+ = pitches forward), also stored in state.lean.
 */
export function stepSeatWeight(state: SeatWeight, decelMs2: number, dt: number): number {
  state.lean = seatLean(state, decelMs2, dt, CONFIG);
  return state.lean;
}
