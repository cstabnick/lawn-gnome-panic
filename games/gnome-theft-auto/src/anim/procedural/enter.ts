// The entry pose (getting into a vehicle), solved from the world instead of played from a table:
//  - the arm nearest the door reaches for its handle (pitch from the handle's height, sideways swing from where it is),
//  - the other arm reaches for the rim,
//  - a moving vehicle pulls the body along (it leans into the motion while reaching and climbing),
//  - through the climb the body tucks forward, and once seated the body follows the seat-weight spring (signals.lean).
// Plays through animator.playLayer, so it blends in and out like a keyframe row. Pure: no three.js.
import { lerp, type Signals } from '@lawn/procedural';
import type { AnimPose } from '../types';
import { createProceduralLayer, toSignals, type ProceduralLayer, type WorldSignals } from './layer';

/** Shoulder height of the gnome model (m), see armClear.ts. */
const SHOULDER_Y = 0.62;
/** Forward lean (rad) a vehicle at ENTER_FULL_SPEED pulls the body into while the gnome reaches or climbs. */
export const ENTER_SPEED_LEAN = 0.2;
/** The vehicle speed (m/s) at which the speed lean is full. */
export const ENTER_FULL_SPEED = 12;
/** Extra forward tuck (rad) at the top of the climb. */
const CLIMB_TUCK = 0.3;
/** Hand height range (rad of arm pitch): -1.57 is straight forward, -2.6 reaches high, -0.6 low. */
const ARM_PITCH_MIN = -2.6;
const ARM_PITCH_MAX = -0.6;
/** Largest sideways swing of the reaching arm (rad). */
const ARM_SWING = 1.0;

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

/** Which arm the door is on, for a target in the gnome's frame (x = its left). */
export function nearArm(target: { x: number }): 'armL' | 'armR' {
  return target.x >= 0 ? 'armL' : 'armR';
}

/** The entry pose for a game-side world: converts at the seam (toSignals), then solves. For tests and tools. */
export const solveEnter = (w: WorldSignals): AnimPose => solveEnterSignals(toSignals(w));

const num = (v: number | number[] | undefined): number => (typeof v === 'number' ? v : 0);

/** The entry pose for plain signals (`target` is [x, y, z], `seated` is 0 or 1). The layer calls it every frame. */
export function solveEnterSignals(s: Signals): AnimPose {
  const reach = clamp(num(s.reach), 0, 1);
  const climb = clamp(num(s.climb), 0, 1);
  const speedK = clamp(Math.abs(num(s.speed)) / ENTER_FULL_SPEED, 0, 1);
  const active = Math.max(reach, climb);
  // The body leans into the motion of the vehicle it is catching up with, tucks through the climb, then follows the seat.
  const body = num(s.lean) + ENTER_SPEED_LEAN * speedK * active + CLIMB_TUCK * climb;
  const pose: AnimPose = { body: [body, 0, 0] };
  if (num(s.seated) > 0) return pose;

  const stretch = -(1.5 * reach + 1.6 * climb);
  pose.armL = [stretch, 0, 0];
  pose.armR = [stretch, 0, 0];
  const t = Array.isArray(s.target) && s.target.length >= 3 ? s.target : null;
  if (t && reach > 0) {
    const [tx, ty, tz] = t;
    const flat = Math.hypot(tx, tz);
    const pitch = clamp(-(Math.PI / 2 + Math.atan2(ty - SHOULDER_Y, Math.max(flat, 0.05))), ARM_PITCH_MIN, ARM_PITCH_MAX);
    const swing = clamp(Math.atan2(tx, Math.max(tz, 0.05)), -ARM_SWING, ARM_SWING);
    const part = nearArm({ x: tx });
    // The reach toward the handle gives way to the overhead stretch as the climb takes over.
    pose[part] = [lerp(pitch * reach, stretch, climb), 0, swing * reach * (1 - climb)];
  }
  return pose;
}

/** One entry layer per gnome. */
export function createEnterLayer(): ProceduralLayer {
  return createProceduralLayer({ id: 'enter', parts: ['armL', 'armR', 'body'], solve: (_state, _dt, s) => solveEnterSignals(s) });
}
