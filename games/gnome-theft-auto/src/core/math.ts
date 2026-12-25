// The shared number kit for the whole game (docs/roadmaps/gta-refactor-review.md, epic 3). A local copy of one of these
// is replaced by an import only when its body is identical; a different RNG or an argument order that differs stays local.
export { clamp, mulberry32, smoothstep, distToSeg as segDist } from '@lawn/level';

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Wrap an angle into [-PI, PI). */
export function wrapAngle(a: number): number {
  const tau = Math.PI * 2;
  return a - Math.floor((a + Math.PI) / tau) * tau;
}

/** Shortest signed difference between two angles, in (-PI, PI]. (Moved verbatim from vehicle/collide.ts.) */
export function angleDiff(to: number, from: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Squared distance on the ground plane. */
export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}
