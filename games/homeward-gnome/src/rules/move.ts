// Walking: speed, slopes, velocity and turning. Stub until R6 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { InputState, Sim, Surface, Terrain, Vec2 } from '../types';
import { WALK_SPEED } from '../config';
import { surfaceAt } from './surface';

export interface MoveResult {
  speed: number; accel: number; surface: Surface; slope: Vec2; grade: number;
  drop: number;            // metres stepped down this step (0 when none)
  enteredDeep: boolean;    // stepped into deep water this step
  slid: boolean;           // slid back off a too-steep slope
  pit: boolean;            // stepped into a sprinkler pit this step
}
export function slopeClass(_deg: number, _wet: boolean): 'ok' | 'slow' | 'steep' | 'tooSteep' { return 'ok'; }
export function slopeFactor(_deg: number, _wet: boolean): number { return 1; }
export function speedFor(
  _surface: Surface, _slopeDeg: number, _r: number, _mode: 'walk' | 'hurry' | 'brace', _tired: boolean, _wobble: boolean,
): number { return WALK_SPEED; }
export function approachVelocity(_vel: Vec2, target: Vec2, _dt: number): { vel: Vec2; accel: number } {
  return { vel: target, accel: 0 };
}
export function turnToward(facing: number, _dir: Vec2, _dt: number, _r: number): { facing: number; yawRate: number } {
  return { facing, yawRate: 0 };
}
export function stepMove(sim: Sim, t: Terrain, _input: InputState, _dt: number): MoveResult {
  const p = sim.carrier.pos;
  return {
    speed: 0, accel: 0, surface: surfaceAt(t, sim, p[0], p[2]), slope: [0, 0], grade: 0,
    drop: 0, enteredDeep: false, slid: false, pit: false,
  };
}
