// Placement checks for pieces (ground, slope, water, bounds). Lines are checked in placeLines.ts.
import { PLACE } from '../config';
import type { PieceKind, Terrain, Vec3 } from '../types';
import { validateLine } from './placeLines';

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

const DRY = 0.05;         // water depth from which a spot counts as water
const STONE_WET = 0.03;   // stepping stones need some water under them (max depth above this)
const STONE_TOP = 0.08;   // stepping stones sit this far above the water surface
const SAMPLES = 8;
const SHELTER_HALF = PLACE.shelterSize / 2;
const DEG = 180 / Math.PI;

function fail(a: Vec3, reason: string): PlaceResult { return { ok: false, reason, a }; }
function pass(a: Vec3, b?: Vec3): PlaceResult { return { ok: true, reason: '', a, b }; }

/** Forward direction for a yaw: (sin, cos), as the gnome faces. */
function dirOf(rot: number): [number, number] { return [Math.sin(rot), Math.cos(rot)]; }
function snapRot(rot: number): number { return Math.round(rot / PLACE.rotStep) * PLACE.rotStep; }
function snapA(a: Vec3, q: PlaceQuery): Vec3 {
  const x = Math.round(a[0] / PLACE.grid) * PLACE.grid;
  const z = Math.round(a[2] / PLACE.grid) * PLACE.grid;
  return [x, q.heightAt(x, z), z];
}
/** Largest water depth at 8 evenly spaced samples from a to b (both ends included). */
function maxDepth(a: Vec3, b: Vec3, q: PlaceQuery): number {
  let m = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const t = i / (SAMPLES - 1);
    m = Math.max(m, q.depthAt(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t));
  }
  return m;
}
function waterSurface(p: Vec3, q: PlaceQuery): number { return q.heightAt(p[0], p[2]) + q.depthAt(p[0], p[2]); }

export function validatePlacement(
  kind: PieceKind, a0: Vec3, b0: Vec3 | undefined, rot0: number, q: PlaceQuery,
): PlaceResult {
  const a = snapA(a0, q);
  const rot = snapRot(rot0);
  if (kind === 'rope' || kind === 'ladder' || kind === 'ropeBridge' || kind === 'zip') {
    const b = b0 ?? defaultSpanEnd(kind, a, rot, q);
    if (!b) return fail(a, 'No far end');
    return validateLine(kind, a, b, q);
  }
  if (!q.inBounds(a[0], a[2])) return fail(a, 'Out of bounds');

  if (kind === 'waypost') {
    if (q.depthAt(a[0], a[2]) >= DRY) return fail(a, 'Not on water');
    const slope = q.slopeDeg(a[0], a[2]);
    if (slope > PLACE.waySlopeDeg) return fail(a, `Too steep: ${Math.round(slope)} / ${PLACE.waySlopeDeg}°`);
    return pass(a);
  }

  if (kind === 'plank' || kind === 'plankBridge') {
    const bb = b0 ?? defaultSpanEnd(kind, a, rot, q);
    if (!bb) return fail(a, 'No far end');
    const b: Vec3 = [bb[0], q.heightAt(bb[0], bb[2]), bb[2]];
    if (!q.inBounds(b[0], b[2])) return fail(a, 'Out of bounds');
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const maxSpan = kind === 'plank' ? PLACE.plankSpan : PLACE.bridgeSpan;
    if (span > maxSpan) return fail(a, `Span too long: ${span.toFixed(1)} / ${maxSpan.toFixed(1)} m`);
    if (q.depthAt(a[0], a[2]) >= DRY || q.depthAt(b[0], b[2]) >= DRY) return fail(a, 'Needs ground at both ends');
    const dh = Math.abs(a[1] - b[1]);
    const maxDh = kind === 'plank' ? PLACE.plankDh : PLACE.bridgeDh;
    if (dh > maxDh) return fail(a, `Ends too uneven: ${dh.toFixed(1)} / ${maxDh.toFixed(1)} m`);
    return pass(a, b);
  }

  if (kind === 'stones') {
    const bb = b0 ?? defaultSpanEnd(kind, a, rot, q);
    if (!bb) return fail(a, 'No far end');
    const b: Vec3 = [bb[0], 0, bb[2]];
    if (!q.inBounds(b[0], b[2])) return fail(a, 'Out of bounds');
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (len > PLACE.stonesLen) return fail(a, `Too long: ${len.toFixed(1)} / ${PLACE.stonesLen.toFixed(1)} m`);
    const deep = maxDepth(a, b, q);
    if (deep > PLACE.stonesDepth) return fail(a, `Water too deep: ${deep.toFixed(2)} / ${PLACE.stonesDepth.toFixed(1)} m`);
    if (deep <= STONE_WET) return fail(a, 'Stepping stones go in water');
    const sa: Vec3 = [a[0], waterSurface(a, q) + STONE_TOP, a[2]];
    const sb: Vec3 = [b[0], waterSurface(b, q) + STONE_TOP, b[2]];
    return pass(sa, sb);
  }

  if (kind === 'path') {
    const [dx, dz] = dirOf(rot);
    const L = PLACE.pathLen;
    const b: Vec3 = [a[0] + dx * L, 0, a[2] + dz * L];
    b[1] = q.heightAt(b[0], b[2]);
    if (!q.inBounds(b[0], b[2])) return fail(a, 'Out of bounds');
    const slope = Math.atan(Math.abs(b[1] - a[1]) / L) * DEG;
    if (slope > PLACE.pathSlopeDeg) return fail(a, `Too steep for a path: ${Math.round(slope)} / ${PLACE.pathSlopeDeg}°`);
    if (maxDepth(a, b, q) >= DRY) return fail(a, 'Path needs dry ground');
    return pass(a, b);
  }

  if (kind === 'shelter') {
    const [dx, dz] = dirOf(rot);
    let lo = Infinity, hi = -Infinity, wet = false;
    for (const u of [-SHELTER_HALF, 0, SHELTER_HALF]) {
      for (const v of [-SHELTER_HALF, 0, SHELTER_HALF]) {
        // right = (dz, -dx), forward = (dx, dz)
        const x = a[0] + u * dz + v * dx;
        const z = a[2] - u * dx + v * dz;
        const y = q.heightAt(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        if (q.depthAt(x, z) >= DRY) wet = true;
      }
    }
    if (hi - lo > PLACE.shelterDh || wet) return fail(a, 'Needs 3 x 3 m flat ground');
    return pass(a);
  }

  return fail(a, 'Cannot place that here');
}

export function defaultSpanEnd(kind: PieceKind, a0: Vec3, rot0: number, q: PlaceQuery): Vec3 | undefined {
  const a = snapA(a0, q);
  const rot = snapRot(rot0);
  const [dx, dz] = dirOf(rot);
  const end = (d: number): Vec3 => {
    const x = a[0] + dx * d, z = a[2] + dz * d;
    return [x, q.heightAt(x, z), z];
  };
  switch (kind) {
    case 'plank':
    case 'plankBridge':
    case 'stones': {
      const max = kind === 'plank' ? PLACE.plankSpan : kind === 'plankBridge' ? PLACE.bridgeSpan : PLACE.stonesLen;
      for (let i = 0; 1 + i * 0.25 <= max + 1e-9; i++) {
        const b = end(1 + i * 0.25);
        if (validatePlacement(kind, a, b, rot, q).ok) return b;
      }
      return end(max / 2);
    }
    case 'path': return end(PLACE.pathLen);
    case 'rope': return end(4);
    case 'ladder': return end(1);
    case 'ropeBridge': return end(6);
    case 'zip': return end(20);
    default: return undefined;
  }
}
