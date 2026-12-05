// Upper body solver: torso sway and arm carry from the load and the hod. Stub until A3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec3 } from '../types';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';

export interface UpperOut { body: Vec3; armL: Vec3; armR: Vec3 }

export function solveUpper(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut): UpperOut {
  return { body: [0, 0, 0], armL: [0, 0, 0], armR: [0, 0, 0] };
}
