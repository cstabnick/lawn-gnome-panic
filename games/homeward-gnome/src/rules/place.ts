// Placement checks for pieces (ground, slope, water, bounds). Stub until R9 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { PieceKind, Terrain, Vec3 } from '../types';

export interface PlaceQuery {
  heightAt(x: number, z: number): number; slopeDeg(x: number, z: number): number;
  depthAt(x: number, z: number): number; inBounds(x: number, z: number): boolean;
}
export interface PlaceResult { ok: boolean; reason: string; a: Vec3; b?: Vec3 }
export function placeQuery(t: Terrain, creekLevel: number): PlaceQuery {
  return {
    heightAt: (x, z) => t.heightAt(x, z),
    slopeDeg: (x, z) => t.slopeDeg(x, z),
    depthAt: (x, z) => t.waterAt(x, z, creekLevel).depth,
    inBounds: (x, z) => x >= t.bounds.minX && x <= t.bounds.maxX && z >= t.bounds.minZ && z <= t.bounds.maxZ,
  };
}
export function validatePlacement(
  _kind: PieceKind, a: Vec3, _b: Vec3 | undefined, _rot: number, _q: PlaceQuery,
): PlaceResult { return { ok: true, reason: '', a }; }
export function defaultSpanEnd(_kind: PieceKind, _a: Vec3, _rot: number, _q: PlaceQuery): Vec3 | undefined { return undefined; }
