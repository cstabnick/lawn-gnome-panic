// Parcel Dash course: pure height and surface helpers. Bands run by z (all lanes), see E3.1.
import { GROUND, type GroundName, type HodSlots, type ItemStack, type Surface, type Vec2 } from '../types';
import { TERRAIN_PROPS } from '../config';
import { emptyHod } from '../rules/load';

export const LANE_X = [-4.5, -1.5, 1.5, 4.5];
export const FINISH_Z = -40;
export const POSTS_Z = [0, -10, -20, -30];

// Local tuning (not in config.ts).
const TILT_DEG = 6;              // side tilt of the longgrass band, height rises toward +x
const TILT_SLOPE = Math.tan((TILT_DEG * Math.PI) / 180);
const WAVE_A = 0.12;             // m, the lawn's rolling bumps
const TILT_U0 = 28;              // m, the tilt band runs from u 28 to 34 (u = -z)
const TILT_U1 = 34;
const DIFF_E = 0.05;             // m, central difference step
const RAD_DEG = 180 / Math.PI;

// Bands by distance u = -z from the start: [up to u, ground, wetness, water depth].
const BANDS: { to: number; name: GroundName; wet: number; depth: number }[] = [
  { to: 6, name: 'grass', wet: 0.2, depth: 0 },
  { to: 14, name: 'longgrass', wet: 0.2, depth: 0 },
  { to: 17, name: 'shallow', wet: 1, depth: 0.12 },
  { to: 24, name: 'longgrass', wet: 0.2, depth: 0 },
  { to: 28, name: 'mud', wet: 0.6, depth: 0 },
  { to: 34, name: 'longgrass', wet: 0.2, depth: 0 },
  { to: Infinity, name: 'grass', wet: 0.2, depth: 0 },
];

function bandAt(z: number): (typeof BANDS)[number] {
  const u = -z;
  for (const b of BANDS) if (u < b.to) return b;
  return BANDS[BANDS.length - 1];
}

/** 0..1 weight of the tilt band at z: a raised cosine, zero at both edges so no ridge forms at the mud. */
function tiltWeight(z: number): number {
  const u = -z;
  if (u <= TILT_U0 || u >= TILT_U1) return 0;
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * (u - TILT_U0)) / (TILT_U1 - TILT_U0));
}

export function courseHeight(x: number, z: number): number {
  return WAVE_A * Math.sin(0.7 * z) * Math.cos(0.5 * x) + tiltWeight(z) * TILT_SLOPE * x;
}

/** [along, side] like Terrain.slopeAt: radians, along > 0 uphill ahead, side > 0 rising to the gnome's right. */
export function courseSlope(x: number, z: number, facing: number): Vec2 {
  const gx = (courseHeight(x + DIFF_E, z) - courseHeight(x - DIFF_E, z)) / (2 * DIFF_E);
  const gz = (courseHeight(x, z + DIFF_E) - courseHeight(x, z - DIFF_E)) / (2 * DIFF_E);
  const fx = Math.sin(facing), fz = Math.cos(facing);
  const rx = -Math.cos(facing), rz = Math.sin(facing);
  return [Math.atan(gx * fx + gz * fz), Math.atan(gx * rx + gz * rz)];
}

export function courseSlopeDeg(x: number, z: number): number {
  const gx = (courseHeight(x + DIFF_E, z) - courseHeight(x - DIFF_E, z)) / (2 * DIFF_E);
  const gz = (courseHeight(x, z + DIFF_E) - courseHeight(x, z - DIFF_E)) / (2 * DIFF_E);
  return Math.atan(Math.hypot(gx, gz)) * RAD_DEG;
}

export function courseSurface(x: number, z: number): Surface {
  const b = bandAt(z);
  return {
    type: GROUND[b.name],
    height: courseHeight(x, z),
    depth: b.depth,
    current: [0, 0],
    wetness: b.wet,
    ...TERRAIN_PROPS[b.name],
    pieceId: null,
  };
}

/** The slice's fixed stack: seed sacks low, a rope on hookL (lopsided), a letter high. About 8.2 kg. */
export function dashHod(): HodSlots {
  const h: HodSlots = emptyHod();
  const stack = (kind: ItemStack['kind'], count: number): ItemStack => ({ kind, count, condition: 1, soak: 0 });
  h.low = stack('seedSack', 2);
  h.hookL = stack('rope', 2);
  h.high = stack('letter', 1);
  return h;
}
