// A 300 ms browser hitch at frame 60 of a fake-clock drive: the legacy app loop (dt clamped to 50 ms, look input raw)
// against the clocked loop (frameClock.ts: sub-stepped car, camera dt capped, look governed). Pure: no real timers,
// no DOM. The clocked mode must be hitch-proof; the legacy numbers are recorded in
// docs/roadmaps/gta-world-fill/wave4/w4-3/repro.md. Do not import from src/app.ts (top-level side effects).
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createChaseCamera } from '../engine/camera';
import { forEachStep, createLookGovernor, MAX_STEPS, timingFor } from './frameClock';
import type { InputState, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
// vehicles.ts -> simdrive.ts reads location.search when it loads; the test runs in node.
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { createVehicle, stepVehicle } = await import('../vehicle/vehicles');

// ---- Scenario ----
/** Normal frame length, ms. */
const FRAME_MS = 16.7;
/** Index of the hitch frame. */
const HITCH_FRAME = 60;
/** Raw length of the hitch frame, ms. */
const HITCH_MS = 300;
/** Frames 0..LAST_FRAME are simulated: 60 normal, the hitch, 60 normal. */
const LAST_FRAME = 120;
/** Mouse drag: radians of camera turn per real second. */
const TURN_RATE = 1.2;
/** Legacy app clamp on dt, seconds (app.ts frameBody). */
const LEGACY_DT_CAP = 0.05;
/** Frames the steer key stays down after the frame that first sees it. */
const STEER_HOLD_FRAMES = 10;
/** A frame shows turning once the steer visual has moved this far. */
const STEER_SHOWN = 0.02;
/** Key-down offset into the hitch frame, ms (the key goes down 100 ms into the hitch). */
const KEY_IN_HITCH_MS = 100;
/** Key-down offset into a normal frame, ms. */
const KEY_IN_NORMAL_MS = 5;
/** Frame whose key press is the main case (during the hitch). */
const KEY_HITCH = HITCH_FRAME;
/** Frame for the key-after-hitch latency case. */
const KEY_AFTER = 100;
/** Frame for the key-before-hitch latency case. */
const KEY_BEFORE = 20;

// ---- Thresholds ----
/** Normal-frame medians are taken from frames PRE_FROM..HITCH_FRAME-1 (skips the first-frame camera settle). */
const PRE_FROM = 10;
/** Frames after the hitch that the look-governor release covers. */
const RELEASE_WINDOW = 6;
/** Camera yaw on the hitch frame and the release window <= this times the normal-frame median. */
const YAW_MAX_X = 2.5;
/** Total yaw over the run within this fraction of the legacy total. */
const YAW_TOTAL_TOL = 0.03;
/** Camera position delta on the hitch frame <= POS_MAX_X * median + POS_SLACK_M. */
const POS_MAX_X = 2;
const POS_SLACK_M = 0.5;
/** Car distance on the hitch frame <= CAR_MAX_X * median (two sub-steps of 1/60 s is 2x a normal frame). */
const CAR_MAX_X = 2.2;
/** Legacy hitch car distance is expected above this times the median: documents the bug. */
const LEGACY_CAR_BUG_MIN_X = 2.5;
/** Latency after the hitch vs before it, frames. */
const LATENCY_TOL_FRAMES = 1;

export type Mode = 'legacy' | 'clocked';

export interface FrameRecord {
  i: number;
  rawMs: number;
  camYawDelta: number;
  camPosDelta: number;
  carDelta: number;
  simDtUsed: number;
  steps: number;
}

export interface ScenarioResult {
  frames: FrameRecord[];
  /** Real ms from the key-down to the end of the first frame that shows turning. */
  latencyMs: number;
  /** Frames from the first frame that sees the key to the first turning frame, inclusive. */
  latencyFrames: number;
  keyFrame: number;
}

const ZERO: InputState = {
  moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, switchGun: false, reload: false, radio: false, camYaw: 0, camPitch: 0,
};

function rawMsOf(i: number): number {
  return i === HITCH_FRAME ? HITCH_MS : FRAME_MS;
}

/**
 * Runs the scenario for one loop mode. `keyFrame` is the first frame that sees the steer key (the key goes down during
 * the previous frame's real interval, or 100 ms into the hitch when keyFrame is HITCH_FRAME). Returns per-frame records.
 */
export function runScenario(mode: Mode, keyFrame: number = KEY_HITCH): ScenarioResult {
  // Frame end times on the fake clock: frame 0 starts at 0 ms.
  const ends: number[] = [];
  let t = 0;
  for (let i = 0; i <= LAST_FRAME; i++) {
    t += rawMsOf(i);
    ends.push(t);
  }
  const keyDownMs = keyFrame === HITCH_FRAME ? ends[HITCH_FRAME - 1] + KEY_IN_HITCH_MS : ends[keyFrame - 1] + KEY_IN_NORMAL_MS;

  const scene = new THREE.Scene();
  const v = createVehicle(scene, 'taxi', 0, 0, 0);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);
  const chase = createChaseCamera(camera);
  const world = { boxes: [], half: 1800 } as unknown as World;
  const governor = createLookGovernor();
  const frames: FrameRecord[] = [];
  let firstTurn = -1;

  // Settle the camera on the car before the first frame, so frame 0 is not a cut.
  chase.update(1 / 60, { x: v.x, y: v.y, z: v.z }, v.yaw, 'drive', { ...ZERO }, world);

  for (let i = 0; i <= LAST_FRAME; i++) {
    const raw = rawMsOf(i) / 1000;
    const pressed = i >= keyFrame && i < keyFrame + STEER_HOLD_FRAMES;
    const ctrl = { throttle: 1, steer: pressed ? 1 : 0, lift: 0 };
    const rawLook = TURN_RATE * raw;

    const yaw0 = chase.yaw;
    const pos0 = camera.position.clone();
    const car0 = { x: v.x, z: v.z };

    let simDtUsed: number;
    let steps: number;
    if (mode === 'legacy') {
      const dt = Math.min(LEGACY_DT_CAP, raw);
      stepVehicle(v, ctrl, dt, world);
      chase.update(dt, { x: v.x, y: v.y, z: v.z }, v.yaw, 'drive', { ...ZERO, camYaw: rawLook }, world);
      simDtUsed = dt;
      steps = 1;
    } else {
      const timing = timingFor(raw);
      const look = governor.apply({ camYaw: rawLook, camPitch: 0 }, timing);
      forEachStep(timing, (d) => stepVehicle(v, ctrl, d, world));
      chase.update(timing.camDt, { x: v.x, y: v.y, z: v.z }, v.yaw, 'drive', { ...ZERO, camYaw: look.camYaw }, world);
      simDtUsed = timing.dt;
      steps = timing.steps;
    }

    const turning = v.steerVis > STEER_SHOWN;
    if (turning && firstTurn < 0 && i >= keyFrame) firstTurn = i;
    frames.push({
      i,
      rawMs: rawMsOf(i),
      camYawDelta: chase.yaw - yaw0,
      camPosDelta: camera.position.distanceTo(pos0),
      carDelta: Math.hypot(v.x - car0.x, v.z - car0.z),
      simDtUsed,
      steps,
    });
  }

  const latencyMs = firstTurn < 0 ? Number.POSITIVE_INFINITY : ends[firstTurn] - keyDownMs;
  const latencyFrames = firstTurn < 0 ? Number.POSITIVE_INFINITY : firstTurn - keyFrame + 1;
  return { frames, latencyMs, latencyFrames, keyFrame };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

const clocked = runScenario('clocked');
const legacy = runScenario('legacy');
const clockedAfter = runScenario('clocked', KEY_AFTER);
const clockedBefore = runScenario('clocked', KEY_BEFORE);
const legacyAfter = runScenario('legacy', KEY_AFTER);
const legacyBefore = runScenario('legacy', KEY_BEFORE);

function baseline(r: ScenarioResult, key: keyof Pick<FrameRecord, 'camYawDelta' | 'camPosDelta' | 'carDelta'>): number {
  return median(r.frames.filter((f) => f.i >= PRE_FROM && f.i < HITCH_FRAME).map((f) => f[key]));
}

const medYaw = baseline(clocked, 'camYawDelta');
const medPos = baseline(clocked, 'camPosDelta');
const medCar = baseline(clocked, 'carDelta');
const legacyMedYaw = baseline(legacy, 'camYawDelta');
const legacyMedPos = baseline(legacy, 'camPosDelta');
const legacyMedCar = baseline(legacy, 'carDelta');

const at = (r: ScenarioResult, i: number): FrameRecord => {
  const f = r.frames[i];
  if (!f) throw new Error(`no frame ${i}`);
  return f;
};

/** Car distance one normal frame either side of the hitch (the clocked run), mean. */
const carNeighbour = (at(clocked, HITCH_FRAME - 1).carDelta + at(clocked, HITCH_FRAME + 1).carDelta) / 2;

const probeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
if (probeEnv?.PROBE_LOG) {
  const row = (label: string, r: ScenarioResult, m: { yaw: number; pos: number; car: number }) => ({
    label,
    medianYaw: m.yaw,
    medianPos: m.pos,
    medianCar: m.car,
    hitchYaw: at(r, HITCH_FRAME).camYawDelta,
    hitchPos: at(r, HITCH_FRAME).camPosDelta,
    hitchCar: at(r, HITCH_FRAME).carDelta,
    afterYaw: at(r, HITCH_FRAME + 1).camYawDelta,
    afterPos: at(r, HITCH_FRAME + 1).camPosDelta,
    afterCar: at(r, HITCH_FRAME + 1).carDelta,
    neighbourCar: (at(r, HITCH_FRAME - 1).carDelta + at(r, HITCH_FRAME + 1).carDelta) / 2,
    latencyMsHitch: r.latencyMs,
    latencyFramesHitch: r.latencyFrames,
  });
  console.table([
    row('legacy', legacy, { yaw: legacyMedYaw, pos: legacyMedPos, car: legacyMedCar }),
    row('clocked', clocked, { yaw: medYaw, pos: medPos, car: medCar }),
  ]);
  console.table({
    legacyKeyAfterMs: legacyAfter.latencyMs,
    legacyKeyAfterFrames: legacyAfter.latencyFrames,
    legacyKeyBeforeMs: legacyBefore.latencyMs,
    legacyKeyBeforeFrames: legacyBefore.latencyFrames,
    clockedKeyAfterMs: clockedAfter.latencyMs,
    clockedKeyAfterFrames: clockedAfter.latencyFrames,
    clockedKeyBeforeMs: clockedBefore.latencyMs,
    clockedKeyBeforeFrames: clockedBefore.latencyFrames,
  });
}

describe('hitch regression', () => {
  it('clocked: camera yaw on the hitch frame and the release window stays near a normal frame', () => {
    const window = clocked.frames.filter((f) => f.i >= HITCH_FRAME && f.i < HITCH_FRAME + 1 + RELEASE_WINDOW);
    const worst = Math.max(...window.map((f) => f.camYawDelta));
    expect(worst, `max yaw delta ${worst.toFixed(4)} vs median ${medYaw.toFixed(4)}`).toBeLessThanOrEqual(YAW_MAX_X * medYaw);
  });

  it('clocked: total yaw over the run matches legacy (nothing is lost)', () => {
    const cl = sum(clocked.frames.map((f) => f.camYawDelta));
    const lg = sum(legacy.frames.map((f) => f.camYawDelta));
    expect(Math.abs(cl - lg) / Math.abs(lg)).toBeLessThanOrEqual(YAW_TOTAL_TOL);
  });

  it('clocked: camera position on the hitch frame moves about one normal frame', () => {
    const hitch = at(clocked, HITCH_FRAME).camPosDelta;
    expect(hitch, `hitch ${hitch.toFixed(3)} m, median ${medPos.toFixed(3)} m`).toBeLessThanOrEqual(POS_MAX_X * medPos + POS_SLACK_M);
  });

  it('clocked: car distance on the hitch frame is at most two sub-steps', () => {
    // The taxi is still accelerating, so a median over the whole run understates the speed at the hitch. The baseline is
    // the mean of the two normal frames either side of it (same speed, same steer).
    const hitch = at(clocked, HITCH_FRAME).carDelta;
    expect(hitch, `hitch ${hitch.toFixed(3)} m, neighbour mean ${carNeighbour.toFixed(3)} m`).toBeLessThanOrEqual(CAR_MAX_X * carNeighbour);
  });

  it('clocked: physics steps are capped (MAX_STEPS on the hitch, at most 2 on every frame)', () => {
    expect(at(clocked, HITCH_FRAME).steps).toBeLessThanOrEqual(MAX_STEPS);
    for (const f of clocked.frames) expect(f.steps, `frame ${f.i}`).toBeLessThanOrEqual(2);
  });

  it('clocked: latency after the hitch equals latency before it (+-1 frame)', () => {
    expect(Number.isFinite(clockedAfter.latencyFrames)).toBe(true);
    expect(Number.isFinite(clockedBefore.latencyFrames)).toBe(true);
    expect(Math.abs(clockedAfter.latencyFrames - clockedBefore.latencyFrames)).toBeLessThanOrEqual(LATENCY_TOL_FRAMES);
  });

  it('legacy documents the bug: the hitch frame car distance is more than 2.5x a normal frame', () => {
    // Recorded, not a fix: the legacy loop steps the car once with dt = 0.05 s, three frames of distance.
    const ratio = at(legacy, HITCH_FRAME).carDelta / legacyMedCar;
    expect(ratio).toBeGreaterThan(LEGACY_CAR_BUG_MIN_X);
  });
});
