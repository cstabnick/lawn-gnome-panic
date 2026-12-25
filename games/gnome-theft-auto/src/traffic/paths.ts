// Lane path geometry for traffic (pure functions and the corner constants). Moved verbatim from traffic.ts (epic 7).
import { clamp } from '../core/math';
import { type RoadNode } from '../types';

/** A bend's arc cuts inside the lane corner by at most this much (m): its radius follows from the turn. */
export const CORNER_CUT = 1.3;

/** Where a car is on its path: the nearest point up to this far past the length of its segment (m). */
export const SNAP_SCAN = 25;

/** A lane corner's miter (where two lane lines meet) is kept within this many lane offsets of the node (hairpins). */
export const MITER_MAX = 2.5;

/** Unit direction from a to b (falls back to +z for a zero-length segment). */
export function segmentDir(a: RoadNode, b: RoadNode): { x: number; z: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: 0, z: 1 };
  return { x: dx / len, z: dz / len };
}

export interface PathPoint { x: number; z: number }

/**
 * Where the lane lines of a -> b and b -> c meet (the lane offset to the right of each), capped at MITER_MAX offsets from b
 * for a hairpin; without c, the end of a -> b's lane line.
 */
export function laneCorner(a: RoadNode, b: RoadNode, c: RoadNode | undefined, off: number): PathPoint {
  const d1 = segmentDir(a, b);
  if (!c || c.id === b.id) return { x: b.x - d1.z * off, z: b.z + d1.x * off };
  const d2 = segmentDir(b, c);
  const rx = -d1.z - d2.z, rz = d1.x + d2.x;
  const k = Math.min(MITER_MAX, 1 / Math.max(1e-3, 1 + d1.x * d2.x + d1.z * d2.z));
  return { x: b.x + rx * off * k, z: b.z + rz * off * k };
}

/** A bend of the planned path: it starts `s` metres along the path and has radius `r`. */
export interface Bend { s: number; r: number; len: number }

/**
 * Round each corner of the lane polyline `corners` with an arc (HB3): the radius cuts the corner by at most CORNER_CUT m,
 * keeps each arc within half of its two sides (so a roundabout's chords become one smooth ring), and is never tighter than
 * the car can turn (`minR`). Returns the dense path a driver pursues and where each bend starts and its radius.
 */
export function filletPath(corners: readonly PathPoint[], minR: number): { pts: PathPoint[]; bends: Bend[] } {
  const pts: PathPoint[] = [{ ...corners[0] }];
  const bends: Bend[] = [];
  let s = 0;
  let last = corners[0];
  for (let k = 1; k < corners.length - 1; k++) {
    const p0 = corners[k - 1], p1 = corners[k], p2 = corners[k + 1];
    const lenIn = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    const lenOut = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    if (lenIn < 1e-3 || lenOut < 1e-3) continue;
    const ux = (p1.x - p0.x) / lenIn, uz = (p1.z - p0.z) / lenIn;
    const wx = (p2.x - p1.x) / lenOut, wz = (p2.z - p1.z) / lenOut;
    const turn = Math.acos(clamp(ux * wx + uz * wz, -1, 1));
    if (turn < 0.03) continue;
    const half = Math.min(turn, 2.8) / 2;
    const tanH = Math.tan(half);
    const byCut = CORNER_CUT / (1 / Math.cos(half) - 1);
    const bySides = (Math.min(lenIn * (k === 1 ? 1 : 0.5), lenOut * 0.5)) / tanH;
    const r = Math.max(minR, Math.min(byCut, bySides, 60));
    const tan = r * tanH;
    // Arc from p1 - u * tan to p1 + w * tan round the centre on the inside of the turn.
    const sx = p1.x - ux * tan, sz = p1.z - uz * tan;
    const cross = ux * wz - uz * wx;
    const side = cross > 0 ? 1 : -1; // centre to the left (+) of u in the x/z plane, by the turn's sense
    const cx = sx - uz * r * side, cz = sz + ux * r * side;
    s += Math.hypot(sx - last.x, sz - last.z);
    bends.push({ s, r, len: r * turn });
    pts.push({ x: sx, z: sz });
    const a0 = Math.atan2(sz - cz, sx - cx);
    const steps = Math.max(2, Math.ceil(turn / 0.25));
    for (let i = 1; i <= steps; i++) {
      const a = a0 + side * turn * (i / steps);
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
    s += r * turn;
    last = pts[pts.length - 1];
  }
  pts.push({ ...corners[corners.length - 1] });
  return { pts, bends };
}

/** A turn sharper than this (radians) is a U-turn (a dead end, a turn back): its path crosses over at the node. */
export const UTURN = 2.4;

/**
 * The lane path's points at node b between a -> b and b -> c: where the lane lines meet, or for a U-turn the end of the
 * one lane and the start of the other (the path crosses over between them, a half circle round the node).
 */
export function laneCorners(a: RoadNode, b: RoadNode, c: RoadNode | undefined, off: number): PathPoint[] {
  if (c && a.id !== b.id && c.id !== b.id) {
    const d1 = segmentDir(a, b);
    const d2 = segmentDir(b, c);
    if (d1.x * d2.x + d1.z * d2.z < Math.cos(UTURN)) {
      return [{ x: b.x - d1.z * off, z: b.z + d1.x * off }, { x: b.x - d2.z * off, z: b.z + d2.x * off }];
    }
  }
  return [laneCorner(a, b, c, off)];
}

/** Nearest point of a polyline to (x, z), over its segments that start within SNAP_SCAN metres: which segment, and the distance along the path to it. */
export function alongPath(path: readonly PathPoint[], x: number, z: number, scan: number): { seg: number; t: number } {
  let best = { seg: 0, t: 0 };
  let bestD = Infinity;
  let start = 0;
  for (let i = 0; i < path.length - 1 && start < scan; i++) {
    const a = path[i], b = path[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const u = len > 1e-6 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / (len * len), 0, 1) : 0;
    const d = Math.hypot(a.x + dx * u - x, a.z + dz * u - z);
    if (d < bestD - 1e-6) { bestD = d; best = { seg: i, t: start + u * len }; }
    start += len;
  }
  return best;
}

/** The point `s` metres along the polyline from its start (on past the last point along the last segment). */
export function pointAlong(path: readonly PathPoint[], _seg: number, s: number): PathPoint {
  let left = Math.max(0, s);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === path.length - 2) {
      const u = len > 1e-6 ? left / len : 0;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
    }
    left -= len;
  }
  return { ...path[path.length - 1] };
}
