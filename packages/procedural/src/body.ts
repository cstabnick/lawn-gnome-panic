// A generic 3-sphere body (hips, chest, head) and its contact response against axis-aligned boxes. Plain numbers
// only: the game supplies the pose, the boxes and the free spots; nothing here knows a rig, an engine or a game.
import type { Pose, Vec3 } from './types';

export interface Sphere { c: Vec3; r: number }
export interface Box { min: Vec3; max: Vec3 }
/** One sphere touching one box: how deep, and the unit normal pointing out of the box toward the sphere. */
export interface Contact { sphere: number; box: number; depth: number; normal: Vec3 }
export interface BodySizes {
  /** Hips centre height above the feet (m), before the pose lift. */
  hipsHeight: number;
  /** Hips to chest and chest to head centre distances (m). */
  chestLen: number;
  headLen: number;
  /** Sphere radii: hips, chest, head. */
  radii: [number, number, number];
  /** Body origin in the world (default [0,0,0]) and yaw about +Y (default 0). */
  at?: Vec3;
  yaw?: number;
}

export const DEFAULT_SKIN = 0.05;
const PARTS = ['hips', 'chest', 'head'] as const;

/** The three sphere centres (hips, chest, head) for a pose. Part rotations are Euler triples; x pitches forward (+Z), z rolls. Angles accumulate up the spine. */
export function bodySpheres(pose: Pose<'hips' | 'chest' | 'head'>, sizes: BodySizes): Sphere[] {
  const at = sizes.at ?? [0, 0, 0];
  const yaw = sizes.yaw ?? 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const lens = [0, sizes.chestLen, sizes.headLen];
  const local: Vec3 = [0, sizes.hipsHeight + (pose.lift ?? 0), 0];
  let ax = 0, az = 0;
  const out: Sphere[] = [];
  for (let i = 0; i < 3; i++) {
    const rot = pose[PARTS[i]];
    ax += rot ? rot[0] : 0;
    az += rot ? rot[2] : 0;
    if (i > 0) {
      const cax = Math.cos(ax);
      local[0] += -Math.sin(az) * cax * lens[i];
      local[1] += Math.cos(az) * cax * lens[i];
      local[2] += Math.sin(ax) * lens[i];
    }
    out.push({
      c: [at[0] + local[0] * cy + local[2] * sy, at[1] + local[1], at[2] - local[0] * sy + local[2] * cy],
      r: sizes.radii[i],
    });
  }
  return out;
}

/** The sphere inflated by a skin margin, so brushing a surface is not contact. */
export function skinned(sphere: Sphere, skin = DEFAULT_SKIN): Sphere {
  return { c: sphere.c, r: sphere.r + skin };
}

/** Every sphere/box overlap. Pass skinned spheres to be forgiving. A centre inside a box exits through its nearest face. */
export function collideBoxes(spheres: readonly Sphere[], boxes: readonly Box[]): Contact[] {
  const out: Contact[] = [];
  for (let s = 0; s < spheres.length; s++) {
    const { c, r } = spheres[s];
    for (let b = 0; b < boxes.length; b++) {
      const { min, max } = boxes[b];
      const px = c[0] < min[0] ? min[0] : c[0] > max[0] ? max[0] : c[0];
      const py = c[1] < min[1] ? min[1] : c[1] > max[1] ? max[1] : c[1];
      const pz = c[2] < min[2] ? min[2] : c[2] > max[2] ? max[2] : c[2];
      const dx = c[0] - px, dy = c[1] - py, dz = c[2] - pz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 0) {
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2);
        out.push({ sphere: s, box: b, depth: r - d, normal: [dx / d, dy / d, dz / d] });
        continue;
      }
      // Centre inside: leave by the nearest face.
      let best = Infinity, axis = 0, sign = 1;
      for (let a = 0; a < 3; a++) {
        const lo = c[a] - min[a], hi = max[a] - c[a];
        if (lo < best) { best = lo; axis = a; sign = -1; }
        if (hi < best) { best = hi; axis = a; sign = 1; }
      }
      const normal: Vec3 = [0, 0, 0];
      normal[axis] = sign;
      out.push({ sphere: s, box: b, depth: best + r, normal });
    }
  }
  return out;
}

/**
 * `targets[i]` is the wanted point for sphere/limb i. A target whose sphere has a contact moves to the nearest of
 * `freeSpots`, so a blocked body re-solves to a free point instead of freezing. Others are returned unchanged
 * (copies). With no free spots a blocked target stays where it is.
 */
export function resolveContacts(targets: readonly Vec3[], contacts: readonly Contact[], freeSpots: readonly Vec3[]): Vec3[] {
  const blocked = new Set<number>();
  for (const k of contacts) blocked.add(k.sphere);
  return targets.map((t, i) => {
    if (!blocked.has(i) || freeSpots.length === 0) return [t[0], t[1], t[2]] as Vec3;
    let best = freeSpots[0], bd = Infinity;
    for (const f of freeSpots) {
      const d = (f[0] - t[0]) ** 2 + (f[1] - t[1]) ** 2 + (f[2] - t[2]) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return [best[0], best[1], best[2]] as Vec3;
  });
}
