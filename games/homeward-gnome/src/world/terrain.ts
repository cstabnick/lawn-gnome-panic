// Heights, normals and slopes of the far beds (docs/design/homeward-gnome/world.md).
// base(x, z) -> level stamps -> creek carve -> ditch -> zip clearance, baked to a 0.5 m grid.
import { applyStamps } from '@lawn/level';
import type { Vec2, Vec3 } from '../types';
import type { FarBedsLevel } from './index';

export interface Heights {
  heightAt(x: number, z: number): number; normalAt(x: number, z: number): Vec3;
  slopeAt(x: number, z: number, facing: number): Vec2; slopeDeg(x: number, z: number): number;
}

const CELL = 0.5;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
// Smoothstep that also works when a > b (a descending range).
const sstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Creek bed line: 0.5 at Spill Head (z -90) down to 0 at z 110. */
export const bedY = (z: number): number => 0.5 - 0.5 * (z + 90) / 200;

// Cobblestair: the stair profile (shelf heights in z) and the zip line the ground must clear.
const STAIR_FACES: [number, number][] = [[-36, 1.5], [-41, 1.5], [-46, 1], [-51, 1], [-57, 1.5]];
const RAMP_FACES = new Set([-46, -51]);          // walkable at their east end (x 90..93)
const SCREE_FROM: Vec2 = [68, -14];
const SCREE_TO: Vec2 = [72, -27];
const ZIP_A = { x: 90, z: -55, y: 14.5 };
const ZIP_B = { x: 55, z: -40, y: 4 };
const ZIP_CLEAR = 0.95;
const RIDGE: Vec2[] = [[85, -56], [85, -64], [95, -70]];

function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; t: number } {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return { d: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t };
}

function distPoly(px: number, pz: number, pts: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    best = Math.min(best, distSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]).d);
  }
  return best;
}

function stairProfile(x: number, z: number): number {
  let y = 8;
  for (const [zf, amt] of STAIR_FACES) {
    const w = RAMP_FACES.has(zf) ? 1.2 + 4 * sstep(89, 91, x) : 1.2;
    y += amt * sstep(zf + w / 2, zf - w / 2, z);
  }
  return y + 1.5 * sstep(-64, -70, z);           // the Saddle climbs to Cobble Top
}

/** The land before stamps: Soaks plateau and bank, lowland, meadow, scree and the Cobblestair massif. */
function base(x: number, z: number): number {
  // Soaks plateau, bank (steep at the middle, softer outside z -40..30), lowland and east rise.
  const widen = 8 * (sstep(30, 42, z) + sstep(-40, -52, z));
  const bankT = sstep(-27 - widen, -19, x);
  const lowland = 0.7 + 0.8 * sstep(-8, 8, x) + 1.2 * sstep(42, 60, x);
  const noise = 0.06 * Math.sin(0.21 * x + 0.7) * Math.cos(0.17 * z) + 0.04 * Math.sin(0.47 * x + 0.31 * z);
  const b0 = 4 + (lowland - 4) * bankT + noise;

  // The stair massif.
  let g = b0;
  if (x > 71 && x < 100 && z < -10 && z > -75) {
    const mx = sstep(72, 76, x) * (1 - sstep(93, 99, x)) * (1 - sstep(-27, -12, z));
    const mr = z < -56.5 ? 1 - sstep(1, 3.5, distPoly(x, z, RIDGE)) : 0;
    const m = mx + (mr - mx) * sstep(-56.5, -58.5, z);
    if (m > 0) g = b0 + (stairProfile(x, z) - b0) * m;
  }

  // The scree: a ramp of ~23 deg from the foot camp up to the first shelf.
  const sx = SCREE_TO[0] - SCREE_FROM[0], sz = SCREE_TO[1] - SCREE_FROM[1];
  const len = Math.hypot(sx, sz);
  const ux = sx / len, uz = sz / len;
  const vx = x - SCREE_FROM[0], vz = z - SCREE_FROM[1];
  const t = vx * ux + vz * uz;
  const s = vx * uz * -1 + vz * ux;               // sideways distance from the scree axis
  const ramp = Math.min(8, 8 - 0.43 * (len - t));
  const lat = 1 - sstep(7, 13, Math.abs(s));
  const fade = 1 - sstep(len, len + 3, t);
  g = Math.max(g, b0 + (ramp - b0) * lat * fade);
  return g;
}

export function createHeights(level: FarBedsLevel): Heights {
  const stamps = level.stamps;
  const creek = level.data.creek;
  const ditch = level.data.ditch;
  const halfW = level.bounds.w / 2, halfD = level.bounds.d / 2;
  const nx = Math.round(level.bounds.w / CELL) + 1;
  const nz = Math.round(level.bounds.d / CELL) + 1;

  const raw = (x: number, z: number): number => {
    let h = applyStamps(base(x, z), stamps, x, z);

    // The creek channel and its banks.
    let best = Infinity, bi = 0, bt = 0;
    const nearCreek = x > -30 && x < 20;
    for (let i = 0; nearCreek && i + 1 < creek.length; i++) {
      const r = distSeg(x, z, creek[i][0], creek[i][1], creek[i + 1][0], creek[i + 1][1]);
      if (r.d < best) { best = r.d; bi = i; bt = r.t; }
    }
    if (nearCreek && creek.length > 1) {
      const a = creek[bi], b = creek[bi + 1];
      const hw = a[2] + (b[2] - a[2]) * bt;
      const depth0 = a[3] + (b[3] - a[3]) * bt;
      const zc = a[1] + (b[1] - a[1]) * bt;
      const xc = a[0] + (b[0] - a[0]) * bt;
      const edge = bedY(zc) + depth0;
      if (best < hw) {
        h = bedY(zc) + depth0 * (best / hw) * (best / hw);
      } else {
        const bw = x >= xc ? 2.4 : 3;
        if (best < hw + bw) h = edge + (h - edge) * sstep(0, bw, best - hw);
      }
    }

    // The Pothouse ditch.
    if (ditch && ditch.points.length > 1 && z > 45 && z < 60) {
      const d = distPoly(x, z, ditch.points as Vec2[]);
      if (d < 1.1) h -= ditch.depth * (1 - sstep(0.5, 1.1, d));
    }

    // Keep the zip line clear of the stair rock.
    if (x > 50 && x < 96 && z > -60 && z < -35) {
      const zr = distSeg(x, z, ZIP_A.x, ZIP_A.z, ZIP_B.x, ZIP_B.z);
      const cap = ZIP_A.y + (ZIP_B.y - ZIP_A.y) * zr.t - ZIP_CLEAR;
      if (h > cap) h -= (1 - sstep(1.2, 3, zr.d)) * (h - cap);
    }
    return h;
  };

  const grid = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) grid[j * nx + i] = raw(-halfW + i * CELL, -halfD + j * CELL);
  }

  const heightAt = (x: number, z: number): number => {
    const fx = clamp((x + halfW) / CELL, 0, nx - 1);
    const fz = clamp((z + halfD) / CELL, 0, nz - 1);
    const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fz), nz - 2);
    const tx = fx - i, tz = fz - j;
    const a = grid[j * nx + i], b = grid[j * nx + i + 1];
    const c = grid[(j + 1) * nx + i], d = grid[(j + 1) * nx + i + 1];
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  };

  const GH = 0.25;
  const gradient = (x: number, z: number): [number, number] => [
    (heightAt(x + GH, z) - heightAt(x - GH, z)) / (2 * GH),
    (heightAt(x, z + GH) - heightAt(x, z - GH)) / (2 * GH),
  ];

  const normalAt = (x: number, z: number): Vec3 => {
    const [gx, gz] = gradient(x, z);
    const l = Math.hypot(gx, 1, gz);
    return [-gx / l, 1 / l, -gz / l];
  };
  const slopeAt = (x: number, z: number, facing: number): Vec2 => {
    const [gx, gz] = gradient(x, z);
    const along = gx * Math.sin(facing) + gz * Math.cos(facing);
    const side = gx * -Math.cos(facing) + gz * Math.sin(facing);
    return [Math.atan(along), Math.atan(side)];
  };
  const slopeDeg = (x: number, z: number): number => {
    const [gx, gz] = gradient(x, z);
    return Math.atan(Math.hypot(gx, gz)) * 180 / Math.PI;
  };
  return { heightAt, normalAt, slopeAt, slopeDeg };
}
