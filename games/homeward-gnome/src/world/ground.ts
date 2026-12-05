// Painted ground type, tree cover and sprinkler pits. Stub until W3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { GroundType } from '../types';
import { GROUND } from '../types';
import type { PaintDoc } from './index';

export function createGround(_paint: PaintDoc): {
  groundAt(x: number, z: number): GroundType; coverAt(x: number, z: number): number; pitAt(x: number, z: number): boolean;
} {
  return {
    groundAt: () => GROUND.grass,
    coverAt: () => 0,
    pitAt: () => false,
  };
}
