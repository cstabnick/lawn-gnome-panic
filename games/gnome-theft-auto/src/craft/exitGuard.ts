// Getting out of a flyer (L125): the height that matters is the height over the floor under it (ground, deck, rooftop
// or water, aircraft.ts floorUnder), never the world y. The guard used `v.y > 1.5`, which on the 3600 m world's raised
// ground (an airfield at y 20) said "Too low to jump. Land first." to a plane that had landed or crashed.
import { BAIL_MIN_ALTITUDE } from '../config';
import type { Vehicle } from '../types';
import { floorUnder } from './aircraft';

/** Below this height over the floor a flyer counts as down: the gnome climbs out. */
export const EXIT_FLOOR_H = 1.5;
/** A fixed-wing plane on the floor must be slower than this (m/s) to climb out. */
export const EXIT_MAX_ROLL = 6;
/** Slower than this (m/s, both ways) a flyer counts as stopped: perched on a tree, a wall or a wreck pile, let them out. */
const STOPPED = 1;

export type FlyerExit = 'bail' | 'tooLow' | 'slowDown' | 'out';

/** What getting out of flyer `v` does, given its height `h` over the floor under it. */
export function flyerExit(v: Pick<Vehicle, 'speed' | 'vy' | 'hp' | 'exploded' | 'spec'>, h: number): FlyerExit {
  if (h > BAIL_MIN_ALTITUDE) return 'bail';
  const wrecked = !!v.exploded || v.hp <= 0;
  const stopped = Math.abs(v.speed) < STOPPED && Math.abs(v.vy) < STOPPED;
  if (h > EXIT_FLOOR_H && !wrecked && !stopped) return 'tooLow';
  if (v.spec.fixedWing && !wrecked && Math.abs(v.speed) > EXIT_MAX_ROLL) return 'slowDown';
  return 'out';
}

/** Height of flyer `v` over the floor under it. */
export function flyerHeight(v: Pick<Vehicle, 'x' | 'y' | 'z'>): number {
  return v.y - floorUnder(v.x, v.z, v.y).y;
}
