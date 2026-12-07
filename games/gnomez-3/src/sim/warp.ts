// Time warp controller (E12.1).
// Speed N = N kernel ticks per real second (1 = the normal play rate, 1 tick per second). 0 = paused.
import { CLOCK } from '../config';

export const WARP_SPEEDS = [0, 1, 5, 15, 40] as const;

export interface WarpDeps {
  /** Runs n kernel ticks plus the host's per-tick hooks (politics, society, windows). The host decides how often hooks run inside a long run. */
  step(n: number): void;
  /** Current world tick. */
  tick(): number;
  /** Clock in ms (default performance.now). */
  now?: () => number;
}

export interface WarpState {
  speed: number;
  paused: boolean;
  skipping: boolean;
  skipFromTick: number;
  skipToTick: number;
  /** 0..1 progress of the current skip (0 when not skipping). */
  progress01: number;
  /** Ticks run since the controller was created. */
  totalTicks: number;
}

export interface Warp {
  /** 0 pauses; 1, 5, 15, 40 are the usual choices, any positive number works. */
  setSpeed(s: number): void;
  speed(): number;
  /** Run `days` world days (1440 ticks each) as fast as the budget allows, then return to the speed it had. */
  skip(days: number): void;
  cancelSkip(): void;
  /** Once per frame. Runs as many ticks as the speed (or the skip) asks for within budgetMs; returns ticks run. */
  frame(dt: number, budgetMs: number): number;
  state(): WarpState;
  /** Called once when a skip ends (finished or cancelled) with the whole days actually run. */
  onSkipEnd(fn: (daysRun: number) => void): void;
}

const NORMAL_CHUNK = 4;
const SKIP_CHUNK = 30;
/** The accumulator never holds more than this many seconds of ticks, so a stalled tab cannot spiral. */
const MAX_ACCUM_SECONDS = 2;

export function createWarp(deps: WarpDeps): Warp {
  const now = deps.now ?? (() => performance.now());
  const st: WarpState = { speed: 1, paused: false, skipping: false, skipFromTick: 0, skipToTick: 0, progress01: 0, totalTicks: 0 };
  const listeners: Array<(daysRun: number) => void> = [];
  let accum = 0;

  const run = (n: number): void => {
    deps.step(n);
    st.totalTicks += n;
  };

  const progress = (): number => {
    const span = st.skipToTick - st.skipFromTick;
    if (span <= 0) return 1;
    return Math.max(0, Math.min(1, (deps.tick() - st.skipFromTick) / span));
  };

  const endSkip = (): void => {
    if (!st.skipping) return;
    const daysRun = Math.max(0, Math.floor((deps.tick() - st.skipFromTick) / CLOCK.dayTicks));
    st.skipping = false;
    st.progress01 = 0;
    accum = 0;
    for (const fn of listeners.slice()) fn(daysRun);
  };

  return {
    setSpeed(s) {
      st.speed = Math.max(0, s);
      st.paused = st.speed <= 0;
      accum = 0;
    },
    speed: () => st.speed,
    skip(days) {
      if (st.skipping || !(days > 0)) return;
      st.skipping = true;
      st.skipFromTick = deps.tick();
      st.skipToTick = st.skipFromTick + Math.round(days * CLOCK.dayTicks);
      st.progress01 = 0;
    },
    cancelSkip() {
      endSkip();
    },
    frame(dt, budgetMs) {
      const start = now();
      let ran = 0;
      if (st.skipping) {
        do {
          const left = st.skipToTick - deps.tick();
          if (left <= 0) break;
          const n = Math.min(SKIP_CHUNK, left);
          run(n);
          ran += n;
        } while (now() - start < budgetMs);
        st.progress01 = progress();
        if (deps.tick() >= st.skipToTick) endSkip();
        return ran;
      }
      if (st.paused || st.speed <= 0) return 0;
      accum = Math.min(accum + dt * st.speed, st.speed * MAX_ACCUM_SECONDS);
      let toRun = Math.floor(accum);
      while (toRun > 0) {
        const n = Math.min(toRun, NORMAL_CHUNK);
        run(n);
        ran += n;
        toRun -= n;
        accum -= n;
        if (now() - start >= budgetMs) break;
      }
      return ran;
    },
    state: () => ({ ...st }),
    onSkipEnd(fn) {
      listeners.push(fn);
    },
  };
}
