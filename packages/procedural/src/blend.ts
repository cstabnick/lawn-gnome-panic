import type { Pose, Vec3 } from './types';

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

const ZERO: Vec3 = [0, 0, 0];

/** from at k = 0, to at k = 1, per part. A part missing on one side counts as [0, 0, 0] (lift as 0). Returns a new pose. */
export function blendPose<P extends string = string>(from: Pose<P>, to: Pose<P>, k: number): Pose<P> {
  const out: Pose<P> = {};
  const keys = new Set<string>([...Object.keys(from), ...Object.keys(to)]);
  for (const key of keys) {
    if (key === 'lift') continue;
    const a = (from as Record<string, Vec3 | undefined>)[key] ?? ZERO;
    const b = (to as Record<string, Vec3 | undefined>)[key] ?? ZERO;
    (out as Record<string, Vec3>)[key] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  }
  if (from.lift !== undefined || to.lift !== undefined) out.lift = lerp(from.lift ?? 0, to.lift ?? 0, k);
  return out;
}

/** The pose to show with a layer at `weight` (0..1, clamped): rest at 0, the layer's pose at 1. */
export function applyBlend<P extends string = string>(weight: number, layer: Pose<P>, rest: Pose<P>): Pose<P> {
  return blendPose(rest, layer, Math.max(0, Math.min(1, weight)));
}
