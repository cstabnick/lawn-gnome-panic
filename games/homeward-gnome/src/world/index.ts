// Builds the one Terrain every module reads, from the level document and the paint file.
import type { LevelDoc, PropDef } from '@lawn/level';
import type { GroundName, PathStretchId, Terrain, Vec2 } from '../types';
import { MAP } from '../config';
import { createHeights } from './terrain';
import { createGround } from './ground';
import { createWater } from './water';
import { zoneAt } from './locations';

export interface FarBedsData {
  creek: [number, number, number, number][];                 // [x, z, halfWidth, depth0]
  ditch: { points: [number, number][]; width: number; depth: number };
  postPath: { id: PathStretchId; points: [number, number][] }[];
}
export interface GroundPaint {
  type: GroundName;
  rect?: [number, number, number, number];                    // [minX, minZ, maxX, maxZ]
  circle?: [number, number, number];                          // [x, z, r]
  line?: { points: [number, number][]; width: number };
}
export interface PaintDoc {
  ground: GroundPaint[];                                       // applied in order over a default of 'grass'
  cover: { rect: [number, number, number, number]; amount: number }[];
  pits: Vec2[];                                                // hidden sprinkler pits, 0.4 m radius
  puddles: [number, number, number, number][];                 // [x, z, r, depth]
  props: PropDef[];                                            // @lawn/level PropDef: prefab, x, z, rot?, scale?, tint?
}
export type FarBedsLevel = LevelDoc<FarBedsData>;

export function createTerrain(level: FarBedsLevel, paint: PaintDoc): Terrain {
  const h = createHeights(level);
  const g = createGround(paint);
  const w = createWater(level, paint, h.heightAt);
  return {
    bounds: { minX: MAP.minX, maxX: MAP.maxX, minZ: MAP.minZ, maxZ: MAP.maxZ },
    heightAt: h.heightAt, normalAt: h.normalAt, slopeAt: h.slopeAt, slopeDeg: h.slopeDeg,
    groundAt: g.groundAt, coverAt: g.coverAt, pitAt: g.pitAt,
    waterAt: w.waterAt, zoneAt,
  };
}
