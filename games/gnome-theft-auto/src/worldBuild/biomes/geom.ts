// Shared helpers for the biome scatters: types, prefab measuring, footprints, road distance, box geometry.
// Module-level and closure-free: moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { HIGHWAYS, ROAD_WIDTH, WORLD_HALF } from '../../config';
import { Box } from '../../types';
import { heightAt } from '../../terrain/terrain';
import { buildPrefab, StaticPrefabPlacement } from '@lawn/prefabs';

export type Batches = Record<'desert' | 'forest' | 'tundra' | 'farm' | 'highland' | 'coast' | 'campus' | 'estate' | 'continental' | 'preserve', Batch>;

export interface Pt { x: number; z: number }
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
/** A prefab measured at a scale and yaw: its footprint centre sits (ox, oz) away from its origin. */
export interface Measure { id: string; s: number; yaw: number; hw: number; hd: number; ox: number; oz: number; h: number }
export type Batch = StaticPrefabPlacement[];

export const H = WORLD_HALF;
export const TWO_PI = Math.PI * 2;
/** Grid cell for the box lookup. */
export const CELL = 16;
/** Keep-out grown around Fort Sandpit and the airfield. */
export const GROW = 6;
/** Distance from a highway centre line that scenery keeps clear (road half width plus 4). */
export const ROAD_CLEAR = ROAD_WIDTH / 2 + 4;

// ---- Prefab measuring (read once, then the footprint is worked out without building the prefab) -----------------
export const protoCache = new Map<string, THREE.Box3>();
export function localBox(id: string): THREE.Box3 {
  let b = protoCache.get(id);
  if (!b) {
    b = new THREE.Box3().setFromObject(buildPrefab(id, { lights: false }));
    protoCache.set(id, b);
  }
  return b;
}

export function measure(id: string, s: number, yaw: number): Measure {
  const lb = localBox(id);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const x0 of [lb.min.x, lb.max.x]) {
    for (const z0 of [lb.min.z, lb.max.z]) {
      const x = x0 * s;
      const z = z0 * s;
      // Three.js rotation.y: x' = c*x + s*z, z' = -s*x + c*z.
      const rx = c * x + sn * z;
      const rz = -sn * x + c * z;
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz); maxZ = Math.max(maxZ, rz);
    }
  }
  return {
    id, s, yaw, hw: (maxX - minX) / 2, hd: (maxZ - minZ) / 2,
    ox: -(minX + maxX) / 2, oz: -(minZ + maxZ) / 2, h: lb.max.y * s,
  };
}

/** The scale that makes the prefab's longer side `footprint` units. */
export function fit(id: string, footprint: number): number {
  const lb = localBox(id);
  return footprint / Math.max(lb.max.x - lb.min.x, lb.max.z - lb.min.z);
}

export function shadowed(g: THREE.Object3D): THREE.Object3D {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

// ---- Geometry helpers -------------------------------------------------------------------------------------------
export const inRect = (r: Rect, x: number, z: number, g: number): boolean =>
  x > r.minX - g && x < r.maxX + g && z > r.minZ - g && z < r.maxZ + g;
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
export const rectOf = (cx: number, cz: number, hw: number, hd: number): Rect =>
  ({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
export const growRect = (r: Rect, g: number): Rect =>
  ({ minX: r.minX - g, maxX: r.maxX + g, minZ: r.minZ - g, maxZ: r.maxZ + g });

/** The highest ground under a rectangle: sampled every 4 m, corners and centre included. */
export const maxGround = (r: Rect): number => {
  const nx = Math.max(1, Math.ceil((r.maxX - r.minX) / 4));
  const nz = Math.max(1, Math.ceil((r.maxZ - r.minZ) / 4));
  let top = heightAt((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2);
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      top = Math.max(top, heightAt(r.minX + ((r.maxX - r.minX) * i) / nx, r.minZ + ((r.maxZ - r.minZ) * j) / nz));
    }
  }
  return top;
};
/** Absolute top of a box `height` above the ground: the highest ground under a long box (over 8 m), the centre's otherwise. */
export const topOf = (r: Rect, height: number): number => {
  const long = Math.max(r.maxX - r.minX, r.maxZ - r.minZ) > 8;
  return (long ? maxGround(r) : heightAt((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2)) + height;
};
/** A collider over rectangle r whose top is `height` above the ground under it. */
export const boxAt = (r: Rect, height: number): Box =>
  ({ minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ, h: topOf(r, height) });

/** The most the ground under a building's footprint may vary (centre and corners), in metres. */
export const LEVEL_TOL = 1.0;
/** A solid prefab whose collider's shorter side is at least this is a building and must stand on level ground. */
export const BUILDING_SIDE = 2.5;
/** True when the ground at the rectangle's centre and 4 corners varies by at most LEVEL_TOL. */
export const levelEnough = (r: Rect): boolean => {
  const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
  const hs = [heightAt(cx, cz), heightAt(r.minX, r.minZ), heightAt(r.maxX, r.minZ), heightAt(r.minX, r.maxZ), heightAt(r.maxX, r.maxZ)];
  return Math.max(...hs) - Math.min(...hs) <= LEVEL_TOL;
};
/** A solid prefab `m` centred on p may stand there: buildings (collider min side >= BUILDING_SIDE) need level ground. */
export const sitable = (m: Measure, p: Pt, solid: boolean): boolean =>
  !solid || 2 * Math.min(m.hw, m.hd) < BUILDING_SIDE || levelEnough(rectOf(p.x, p.z, m.hw, m.hd));

// local on purpose: no zero-length guard (a degenerate segment divides by zero); core/math distToSeg guards it.
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Distance from (x, z) to the nearest centre line of `roads` (every highway by default). */
export function roadDist(x: number, z: number, roads: readonly { points: [number, number][] }[] = HIGHWAYS): number {
  let d = Infinity;
  for (const h of roads) {
    for (let i = 0; i + 1 < h.points.length; i++) {
      const [ax, az] = h.points[i];
      const [bx, bz] = h.points[i + 1];
      d = Math.min(d, segDist(x, z, ax, az, bx, bz));
    }
  }
  return d;
}

export const boxGeo = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
};
export const cylGeo = (rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
};