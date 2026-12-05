// Heights, normals and slopes of the far beds. Stub until W1 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec2, Vec3 } from '../types';
import type { FarBedsLevel } from './index';

export interface Heights {
  heightAt(x: number, z: number): number; normalAt(x: number, z: number): Vec3;
  slopeAt(x: number, z: number, facing: number): Vec2; slopeDeg(x: number, z: number): number;
}

export function createHeights(_level: FarBedsLevel): Heights {
  return {
    heightAt: () => 0,
    normalAt: () => [0, 1, 0],
    slopeAt: () => [0, 0],
    slopeDeg: () => 0,
  };
}
