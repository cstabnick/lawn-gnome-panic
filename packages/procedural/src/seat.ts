// Seat lean: an occupant is pushed forward when their vehicle brakes, then settles back into the seat. A damped spring
// follows the (smoothed) deceleration along the heading. No motion keeps the lean at zero.
import { newSpring, stepSpring, type SpringState } from './spring';

export interface SeatLeanConfig {
  /** Deceleration (m/s^2) that gives the full lean. */
  fullDecel: number;
  /** Largest lean, radians. */
  maxLean: number;
  spring?: { rate: number; damping: number; max: number };
  /** Deceleration smoothing, per second. */
  accelRate?: number;
  /** Fraction of maxLean reached when pressed back by acceleration. */
  backFraction?: number;
}

export interface SeatLeanState extends SpringState {
  /** Smoothed deceleration, m/s^2 (+ = braking). */
  decel: number;
}

export const newSeatLean = (): SeatLeanState => ({ ...newSpring(), decel: 0 });

const SPRING = { rate: 9, damping: 0.6, max: 0.04 };

/** Advance one frame; `decel` is deceleration along the heading (+ = slowing). Returns the lean (+ = forward). */
export function seatLean(state: SeatLeanState, decel: number, dt: number, cfg: SeatLeanConfig): number {
  if (!(dt > 0)) return state.value;
  const back = cfg.backFraction ?? 0.4;
  state.decel += (decel - state.decel) * Math.min(1, (cfg.accelRate ?? 10) * dt);
  const k = Math.max(-back, Math.min(1, state.decel / cfg.fullDecel));
  return stepSpring(state, k * cfg.maxLean, dt, cfg.spring ?? SPRING);
}
