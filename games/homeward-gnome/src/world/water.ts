// Creek and ditch water depth, surface and current. Stub until W2 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec2, WaterSample } from '../types';
import type { FarBedsLevel, PaintDoc } from './index';

export function createWater(
  _level: FarBedsLevel, _paint: PaintDoc, heightAt: (x: number, z: number) => number,
): { waterAt(x: number, z: number, creekLevel: number): WaterSample } {
  return {
    waterAt: (x, z) => {
      const current: Vec2 = [0, 0];
      return { depth: 0, surfaceY: heightAt(x, z), current };
    },
  };
}
