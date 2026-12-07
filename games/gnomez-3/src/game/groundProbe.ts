// E8.3 Ground probe and collision for vehicles. Scene-local metres. Foundation: signatures final, bodies filled by E8.3.
// The probe is the chassis's ground (forks GTA's LAND_PROBE: march a ray against the heightfield, then bisect). The
// capsule sweep and wall bounce fork games/gnome-theft-auto/src/collide.ts (sweepCapsuleBoxes, vehicleCapsule, wallBounce).
// The blocked-tile part is forked from games/gnomez-3/src/game/collide.ts (pushAabb, TILE_M = 2).
import type { GroundHit, GroundProbe, Vec3 } from '@lawn/vehicle';
import type { Box } from '../view/buildings';

/** Ray march step (metres) before bisecting. Copied from GTA's terrain.ts MARCH. */
const MARCH = 0.5;
/** Bisection iterations on the step that crossed the ground. */
const BISECT = 20;
/** Central-difference step for the normal. Copied from GTA's normalAt. */
const NORMAL_STEP = 0.25;
/** Height of the vehicle body used to decide which boxes it can hit (boxes overlapping [y, y + BODY_H]). */
const BODY_H = 1.2;
/** Blocked tiles are squares of this side (gnomez-3 collide.ts TILE_M). */
const TILE_M = 2;
/** Padding beyond the body's half-width (GTA CAPSULE_PAD). */
const CAPSULE_PAD = 0.05;

/** A GroundProbe over `heightAt` (scene-local metres). Flat ground must behave like @lawn/vehicle's flatGround. */
export function createGroundProbe(heightAt: (x: number, z: number) => number): GroundProbe {
  // The surface normal from central differences of heightAt (GTA normalAt).
  const normalAt = (x: number, z: number): Vec3 => {
    const dhx = (heightAt(x + NORMAL_STEP, z) - heightAt(x - NORMAL_STEP, z)) / (2 * NORMAL_STEP);
    const dhz = (heightAt(x, z + NORMAL_STEP) - heightAt(x, z - NORMAL_STEP)) / (2 * NORMAL_STEP);
    const l = Math.hypot(dhx, 1, dhz);
    return { x: -dhx / l, y: 1 / l, z: -dhz / l };
  };
  // The hit point on the heightfield at ray parameter t (GTA hitAt).
  const hitAt = (origin: Vec3, dir: Vec3, t: number): GroundHit => {
    const px = origin.x + dir.x * t;
    const pz = origin.z + dir.z * t;
    const point = { x: px, y: heightAt(px, pz), z: pz };
    return { distance: t, normal: normalAt(px, pz), point };
  };
  return {
    cast(origin, dir, maxDist) {
      const g0 = origin.y - heightAt(origin.x, origin.z);
      // Origin already below the ground: a downward ray hits at once (GTA).
      if (g0 <= 0) return dir.y < 0 ? hitAt(origin, dir, 0) : null;
      // March along the ray until the height difference goes non-positive, then bisect that step.
      let lo = 0;
      for (let t = MARCH; ; t += MARCH) {
        const tt = Math.min(t, maxDist);
        const g = origin.y + dir.y * tt - heightAt(origin.x + dir.x * tt, origin.z + dir.z * tt);
        if (g <= 0) {
          let hi = tt;
          for (let k = 0; k < BISECT; k++) {
            const mid = (lo + hi) / 2;
            const gm = origin.y + dir.y * mid - heightAt(origin.x + dir.x * mid, origin.z + dir.z * mid);
            if (gm > 0) lo = mid; else hi = mid;
          }
          return hitAt(origin, dir, hi);
        }
        if (tt >= maxDist) return null;
        lo = tt;
      }
    },
  };
}

/** A vehicle's collision capsule: circles of radius r at the centre +- off along the heading. */
export interface Capsule { r: number; off: number }
/** r = halfWidth + 0.05, off = max(0, radius - r). */
export function vehicleCapsule(spec: { radius: number; halfWidth: number }): Capsule {
  const r = spec.halfWidth + CAPSULE_PAD;
  return { r, off: Math.max(0, spec.radius - r) };
}

export interface Pushed { x: number; z: number; hit: boolean; nx: number; nz: number }

/** Circle (centre px, pz, radius r) against the rectangle [minX, maxX] x [minZ, maxZ]: the push out, or null. */
function pushCircleRect(px: number, pz: number, r: number, minX: number, minZ: number, maxX: number, maxZ: number): Pushed | null {
  if (px >= minX && px <= maxX && pz >= minZ && pz <= maxZ) {
    // Centre inside: leave by the nearest face.
    const left = px - minX, right = maxX - px, back = pz - minZ, front = maxZ - pz;
    const least = Math.min(left, right, back, front);
    if (least === left) return { x: minX - r, z: pz, hit: true, nx: -1, nz: 0 };
    if (least === right) return { x: maxX + r, z: pz, hit: true, nx: 1, nz: 0 };
    if (least === back) return { x: px, z: minZ - r, hit: true, nx: 0, nz: -1 };
    return { x: px, z: maxZ + r, hit: true, nx: 0, nz: 1 };
  }
  const qx = Math.min(Math.max(px, minX), maxX);
  const qz = Math.min(Math.max(pz, minZ), maxZ);
  const dx = px - qx, dz = pz - qz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  const d = Math.sqrt(d2);
  const nx = dx / d, nz = dz / d;
  return { x: qx + nx * r, z: qz + nz * r, hit: true, nx, nz };
}

/**
 * Sweep the capsule centre from (x0, z0) to (x1, z1) (heading yaw, forward = (sin yaw, cos yaw)) in substeps no longer than
 * 0.4 r, pushing it out of the boxes (those whose vertical span [minY, maxY] overlaps [y, y + 1.2]) and out of blocked tiles
 * (`tileBlocked(tx, ty)`, tile = floor(metres / 2)) after each. A hit removes the into-wall part of the remaining
 * displacement. Returns the end position, whether anything was hit and the last wall normal (pointing out of the wall).
 */
export function sweepCapsule(
  x0: number, z0: number, x1: number, z1: number, yaw: number, cap: Capsule,
  boxes: readonly Box[], tileBlocked: (tx: number, ty: number) => boolean, y: number,
): Pushed {
  const r = cap.r;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  // Circle centres along the heading: the centre alone for a round body, the two ends and the middle for a long one.
  const offs = cap.off > 0.5 * r ? [0, cap.off, -cap.off] : cap.off > 0 ? [cap.off, -cap.off] : [0];
  // Only boxes that overlap the body's vertical span can block it.
  const live = boxes.filter((b) => b.maxY > y && b.minY < y + BODY_H);

  // One push of every circle out of nearby boxes and blocked tiles. Returns the last push that hit.
  const pushAll = (x: number, z: number): { x: number; z: number; hit: boolean; nx: number; nz: number } => {
    let hit = false, nx = 0, nz = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const o of offs) {
        const cx = x + fx * o, cz = z + fz * o;
        let px = cx, pz = cz;
        let circleHit = false;
        for (const b of live) {
          if (px < b.minX - r || px > b.maxX + r || pz < b.minZ - r || pz > b.maxZ + r) continue;
          const p = pushCircleRect(px, pz, r, b.minX, b.minZ, b.maxX, b.maxZ);
          if (!p) continue;
          px = p.x; pz = p.z; circleHit = true; nx = p.nx; nz = p.nz;
        }
        const tcx = Math.floor(px / TILE_M), tcz = Math.floor(pz / TILE_M);
        for (let ty = tcz - 1; ty <= tcz + 1; ty++) {
          for (let tx = tcx - 1; tx <= tcx + 1; tx++) {
            if (!tileBlocked(tx, ty)) continue;
            const x0t = tx * TILE_M, z0t = ty * TILE_M;
            const p = pushCircleRect(px, pz, r, x0t, z0t, x0t + TILE_M, z0t + TILE_M);
            if (!p) continue;
            px = p.x; pz = p.z; circleHit = true; nx = p.nx; nz = p.nz;
          }
        }
        if (circleHit) {
          hit = true;
          x += px - cx;
          z += pz - cz;
        }
      }
    }
    return { x, z, hit, nx, nz };
  };

  const dist = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.min(32, Math.max(1, Math.ceil(dist / (0.4 * r))));
  let rx = x1 - x0, rz = z1 - z0; // displacement still to travel
  let x = x0, z = z0;
  let hit = false, nx = 0, nz = 0;
  for (let s = 0; s < n; s++) {
    const left = n - s;
    const sx = rx / left, sz = rz / left;
    rx -= sx; rz -= sz;
    x += sx; z += sz;
    const p = pushAll(x, z);
    x = p.x; z = p.z;
    if (p.hit) {
      hit = true; nx = p.nx; nz = p.nz;
      // Remove the into-wall part of what is left, so the body slides along the wall.
      const into = Math.min(0, rx * nx + rz * nz);
      rx -= into * nx;
      rz -= into * nz;
    }
  }
  return { x, z, hit, nx: hit ? nx : 0, nz: hit ? nz : 0 };
}

/** Velocity after hitting a wall with unit normal (nx, nz): sliding along it, with restitution; `impact` = speed into the wall (0 if moving away). */
export function wallBounce(vx: number, vz: number, nx: number, nz: number, restitution = 0.15, mu = 0.4): { vx: number; vz: number; impact: number } {
  const vn = vx * nx + vz * nz;
  if (vn >= 0) return { vx, vz, impact: 0 };
  const tx = vx - vn * nx, tz = vz - vn * nz;
  const t = Math.hypot(tx, tz);
  // Coulomb friction: the along-wall speed drops by mu times the impact speed.
  const keep = t > 1e-9 ? Math.max(0, 1 - (mu * -vn) / t) : 0;
  return {
    vx: tx * keep - restitution * vn * nx,
    vz: tz * keep - restitution * vn * nz,
    impact: -vn,
  };
}
/** Shortest signed difference between two angles, in (-PI, PI]. */
export function angleDiff(to: number, from: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
