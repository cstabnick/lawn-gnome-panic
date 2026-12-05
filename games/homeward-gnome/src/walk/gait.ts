// Gait solver: leg swing, hip hike and footfall timing from the ground under each foot. Stub until A2 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec3 } from '../types';
import type { WalkSignals } from './signals';

export interface GaitOut {
  legL: Vec3; legR: Vec3; lift: number;
  hike: number;            // body roll added by the hip hike (rad)
  alpha: number;           // current leg swing amplitude
  phase: number;           // gait phase 0..1
  landed: 0 | 1 | 2;       // 1 left foot, 2 right foot landed this frame
}

export function solveGait(dt: number, s: WalkSignals, st: Record<string, number>): GaitOut {
  return { legL: [0, 0, 0], legR: [0, 0, 0], lift: 0, hike: 0, alpha: 0, phase: 0, landed: 0 };
}
