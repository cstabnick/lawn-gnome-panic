// A damped spring that follows a target. Pure: no allocation, no clock, no DOM.
export interface SpringState {
  value: number;
  vel: number;
}
export interface SpringOpts {
  /** Natural rate, rad/s: higher snaps faster. */
  rate: number;
  /** Damping ratio: below 1 overshoots a little and rocks back, 1 is critical. */
  damping: number;
  /** Largest sub-step (s) fed to the integrator, so a long frame cannot blow it up. */
  max: number;
}

export const newSpring = (value = 0): SpringState => ({ value, vel: 0 });

/** Advance the spring by dt seconds toward target (semi-implicit Euler in sub-steps). Returns the new value. */
export function stepSpring(state: SpringState, target: number, dt: number, opts: SpringOpts): number {
  if (!(dt > 0)) return state.value;
  const { rate, damping, max } = opts;
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(left, max);
    left -= h;
    state.vel += (rate * rate * (target - state.value) - 2 * damping * rate * state.vel) * h;
    state.value += state.vel * h;
  }
  return state.value;
}
