// Pure helpers for the chase camera (no three.js, no DOM). Yaw convention: forward = (sin(yaw), 0, cos(yaw)).

export interface V3 { x: number; y: number; z: number }
export interface AABB { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }

const TAU = Math.PI * 2;

/** Wrap an angle into (-PI, PI]. */
export function normalizeAngle(a: number): number {
  let r = (a + Math.PI) % TAU;
  if (r < 0) r += TAU;
  return r - Math.PI;
}

/** Shortest signed angle to go from `a` to `b`, in (-PI, PI]. */
export function angleDelta(a: number, b: number): number {
  return normalizeAngle(b - a);
}

/** The orbit yaw that puts the camera directly behind a target facing `yaw`. */
export function behindYaw(yaw: number): number {
  return normalizeAngle(yaw);
}

/** Horizontal forward direction (x, z) for a yaw. */
export function forwardOf(yaw: number): { x: number; z: number } {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** Horizontal right direction (x, z) for a yaw: forward x up, with y up. */
export function rightOf(yaw: number): { x: number; z: number } {
  return { x: -Math.cos(yaw), z: Math.sin(yaw) };
}

/**
 * Slab test of segment a->b against a box inflated by `pad` on every side.
 * Returns the parameter t in [0, 1] where the segment first enters the box
 * (0 when `a` is already inside), or null when there is no hit.
 */
export function segmentBoxHit(a: V3, b: V3, box: AABB, pad: number): number | null {
  const mins = [box.minX - pad, box.minY - pad, box.minZ - pad];
  const maxs = [box.maxX + pad, box.maxY + pad, box.maxZ + pad];
  const o = [a.x, a.y, a.z];
  const d = [b.x - a.x, b.y - a.y, b.z - a.z];
  let tNear = -Infinity;
  let tFar = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mins[i] || o[i] > maxs[i]) return null;
      continue;
    }
    let t1 = (mins[i] - o[i]) / d[i];
    let t2 = (maxs[i] - o[i]) / d[i];
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tNear) tNear = t1;
    if (t2 < tFar) tFar = t2;
    if (tNear > tFar) return null;
  }
  if (tFar < 0 || tNear > 1) return null;
  return Math.max(0, tNear);
}
