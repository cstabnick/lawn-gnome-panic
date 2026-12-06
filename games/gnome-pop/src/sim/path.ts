// The Garden Path as a polyline: distance along it -> position, and distance from a point to it.
import { PATH_POINTS } from '../config';

interface Seg { ax: number; ay: number; dx: number; dy: number; len: number; start: number }

const SEGS: Seg[] = [];
let total = 0;
for (let i = 0; i < PATH_POINTS.length - 1; i++) {
  const a = PATH_POINTS[i];
  const b = PATH_POINTS[i + 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  SEGS.push({ ax: a.x, ay: a.y, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, len, start: total });
  total += len;
}

/** Length of the whole path in px. A drifter with dist >= this has leaked. */
export const PATH_LENGTH = total;

/** Position and heading (radians) at a distance along the path; clamped to the ends. */
export function pointAt(dist: number): { x: number; y: number; angle: number } {
  const d = Math.max(0, Math.min(total, dist));
  let s = SEGS[SEGS.length - 1];
  for (const seg of SEGS) {
    if (d <= seg.start + seg.len) { s = seg; break; }
  }
  const t = d - s.start;
  return { x: s.ax + s.dx * t, y: s.ay + s.dy * t, angle: Math.atan2(s.dy, s.dx) };
}

/** Shortest distance from (x, y) to the path's centre line. */
export function distanceToPath(x: number, y: number): number {
  let best = Infinity;
  for (const s of SEGS) {
    const t = Math.max(0, Math.min(s.len, (x - s.ax) * s.dx + (y - s.ay) * s.dy));
    best = Math.min(best, Math.hypot(x - (s.ax + s.dx * t), y - (s.ay + s.dy * t)));
  }
  return best;
}
