// The frame clock and the look governor (docs/process/gta-loop.md). Pure: no DOM, no three.js, so it is testable.
//
// The game loop (app.ts frameBody) runs one variable-dt frame per requestAnimationFrame. A browser hitch (GC, shader
// compile, a background tab, a slow disk write) makes one frame's raw dt huge. This module turns that raw dt into:
//   - dt:    the simulation / UI dt, never more than MAX_FRAME_DT (the lost time is dropped, the game slows for the
//            hitch instead of leaping), so every `x += v * dt` and `1 - exp(-k * dt)` stays in the range it was tuned for;
//   - camDt: the camera's own dt, never more than MAX_CAM_DT, so the follow smoothing cannot snap in one frame;
//   - steps: how many fixed physics sub-steps (STEP each) the driven vehicle takes for this frame's dt, capped at MAX_STEPS.

/** The fixed physics step: vehicles are integrated in slices of at most this. */
export const STEP = 1 / 60;
/** Most physics sub-steps in one rendered frame; with STEP it bounds the simulated time of a frame (no spiral of death). */
export const MAX_STEPS = 2;
/** Longest dt any simulation system sees in one frame (= MAX_STEPS * STEP). */
export const MAX_FRAME_DT = MAX_STEPS * STEP;
/** Longest dt the camera sees: a hitch moves it by about one normal frame, not by the hitch. */
export const MAX_CAM_DT = STEP * 1.25;
/**
 * A frame longer than this is split in bulk sub-steps. Below it (60 Hz with jitter, up to 1.5 steps) the other systems
 * take one step, so ordinary frames cost what they always did; the driven car still uses ceil(dt / STEP).
 */
export const BULK_SPLIT_DT = STEP * 1.5;
/** A raw frame longer than this is a hitch: look deltas gathered during it are fed out over the next frames. */
export const HITCH_DT = 0.1;
/** Frames over which the look input gathered during a hitch is released. */
export const LOOK_CATCHUP_FRAMES = 12;

export interface FrameTiming {
  /** Raw frame time in seconds, as the browser measured it (0 on the first frame, never negative). */
  rawDt: number;
  /** Simulation dt: min(rawDt, MAX_FRAME_DT). */
  dt: number;
  /** Camera dt: min(rawDt, MAX_CAM_DT). */
  camDt: number;
  /** Physics sub-steps for this frame: ceil(dt / STEP), 1..MAX_STEPS. */
  steps: number;
  /** Size of one sub-step: dt / steps (<= STEP). */
  stepDt: number;
  /** Sub-steps for the other systems (NPC cars, gnomes): 2 only when the frame is clearly long (dt > BULK_SPLIT_DT), else 1. */
  bulkSteps: number;
  /** Size of one bulk sub-step: dt / bulkSteps (<= STEP when the frame is long, else the whole of a normal dt). */
  bulkDt: number;
  /** rawDt > HITCH_DT. */
  hitch: boolean;
  /** Seconds of real time the simulation skips this frame (rawDt - dt). */
  dropped: number;
}

/** Timing for a raw dt in seconds. */
export function timingFor(rawSeconds: number): FrameTiming {
  const rawDt = Number.isFinite(rawSeconds) ? Math.max(0, rawSeconds) : 0;
  const dt = Math.min(rawDt, MAX_FRAME_DT);
  const steps = Math.min(MAX_STEPS, Math.max(1, Math.ceil(dt / STEP - 1e-6)));
  const bulkSteps = dt > BULK_SPLIT_DT ? MAX_STEPS : 1;
  return { rawDt, dt, camDt: Math.min(rawDt, MAX_CAM_DT), steps, stepDt: dt / steps, bulkSteps, bulkDt: dt / bulkSteps, hitch: rawDt > HITCH_DT, dropped: rawDt - dt };
}

/** Turns requestAnimationFrame timestamps (ms) into FrameTiming. */
export function createFrameClock(startMs: number): { advance(nowMs: number): FrameTiming } {
  let last = startMs;
  return {
    advance(nowMs: number): FrameTiming {
      const t = timingFor((nowMs - last) / 1000);
      last = nowMs;
      return t;
    },
  };
}

/** Run `step(stepDt)` for each of the frame's physics sub-steps (the driven vehicle: steering and throttle act per step). */
export function forEachStep(t: FrameTiming, step: (stepDt: number) => void): void {
  for (let i = 0; i < t.steps; i++) step(t.stepDt);
}

/**
 * Run `step(bulkDt)` for each of the frame's bulk sub-steps: NPC cars (traffic) and gnomes (npcs, the player on foot),
 * which used to integrate once per frame with the whole dt. Same total time as one call, in slices of at most 1/60 s.
 */
export function forEachBulkStep(t: FrameTiming, step: (bulkDt: number) => void): void {
  for (let i = 0; i < t.bulkSteps; i++) step(t.bulkDt);
}

export interface Look { camYaw: number; camPitch: number }

/**
 * Look deltas (mouse, touch drag, pad stick) are amounts of turn, not rates, so a hitch that gathers three frames of
 * mouse movement would turn the camera in one go. On a hitch frame the governor lets through a dt-proportional share
 * and carries the rest over LOOK_CATCHUP_FRAMES frames: the total is kept, the jump is not. Normal frames pass untouched
 * (apart from releasing what is carried).
 */
export function createLookGovernor(): { apply(look: Look, t: FrameTiming): Look; pending(): Look; reset(): void } {
  let carryYaw = 0;
  let carryPitch = 0;
  let release = 0;
  return {
    apply(look: Look, t: FrameTiming): Look {
      let yaw = look.camYaw;
      let pitch = look.camPitch;
      if (t.hitch) {
        const share = t.dt / t.rawDt;
        carryYaw += yaw * (1 - share);
        carryPitch += pitch * (1 - share);
        yaw *= share;
        pitch *= share;
        release = LOOK_CATCHUP_FRAMES;
      } else if (release > 0) {
        const f = 1 / release;
        yaw += carryYaw * f;
        pitch += carryPitch * f;
        carryYaw -= carryYaw * f;
        carryPitch -= carryPitch * f;
        release--;
        if (release === 0) { carryYaw = 0; carryPitch = 0; }
      }
      return { camYaw: yaw, camPitch: pitch };
    },
    pending: () => ({ camYaw: carryYaw, camPitch: carryPitch }),
    reset(): void { carryYaw = 0; carryPitch = 0; release = 0; },
  };
}
