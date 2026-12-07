// A simple racing driver for the Speedway: aims ahead on the centre line and brakes for the corners ahead at a given
// nerve. track.test.ts uses it to prove the minimum lap time; `?autopilot[=grip]` lets it drive the player's vehicle
// round the track (demos, scripted checks, the lap GIF).
import type { InputState, Vehicle } from '../types';
import { angleDiff } from '../vehicle/collide';
import { SPEEDWAY } from './track';
import type { Track } from './trackDef';
import { flag } from '../core/flags';

/** Where to aim (distance along the lap) and the speed to hold, at distance `s` going `speed`, with cornering nerve `grip` (lateral g). */
export function racingLine(s: number, speed: number, grip: number, track: Track = SPEEDWAY): { aimS: number; target: number } {
  let target = Infinity;
  const reach = 15 + speed * 1.6;
  for (let d = 0; d <= reach; d += 2) {
    const R = 1 / Math.max(Math.abs(track.sampleAt(s + d).curv), 1e-4);
    target = Math.min(target, Math.sqrt(grip * 9.81 * R + 2 * 7 * d));
  }
  return { aimS: s + 5 + speed * 0.45, target };
}

/** Steer (-1..1, +1 = right) towards the racing line from (x, z) heading `yaw`. */
export function steerTo(x: number, z: number, yaw: number, aimS: number, track: Track = SPEEDWAY): number {
  const aim = track.frame(aimS);
  return Math.max(-1, Math.min(1, -2 * angleDiff(Math.atan2(aim.x - x, aim.z - z), yaw)));
}

const autopilot = flag('autopilot', { doc: 'Dev hook: autopilot the race; the value sets the grip (default 0.9).', kind: 'dev' });
const ON = autopilot !== null;
const GRIP = Number(autopilot) || 0.9;
let hint = -1;

/** With `?autopilot`, the player's ground vehicle is driven round the track (input replaced); otherwise `inp` unchanged. */
export function autopilotInput<T extends InputState>(inp: T, v: Vehicle | null, track: Track = SPEEDWAY): T {
  if (!ON || !v || v.spec.flies || v.spec.boat || v.driver !== 'player') return inp;
  const spot = track.locate(v.x, v.z, 60, hint);
  if (!spot) return inp;
  hint = spot.i;
  const { aimS, target } = racingLine(spot.s, v.speed, GRIP, track);
  const moveY = v.speed < target ? 1 : v.speed > target + 1.5 ? -1 : 0;
  return { ...inp, moveX: steerTo(v.x, v.z, v.yaw, aimS, track), moveY, pad: false };
}
