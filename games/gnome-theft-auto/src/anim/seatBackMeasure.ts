// W4-12 gap: where is each vehicle's seat back, and how far back does the rider's rig lean against it? Test helpers
// (seatBack.test.ts) and the source of the numbers in docs/roadmaps/gta-world-fill/wave4/w4-12/seat-back.md.
import * as THREE from 'three';
import { createGnomeModel, GNORMAN_LOOK } from '@lawn/gnome';
import { buildPrefab } from '@lawn/prefabs';
import { VEHICLES } from '../config';
import type { VehicleSpec } from '../types';
import { createRideAnimator } from './rideAuto';

/** Rig-space back of the gnome: height above the feet and how far the surface sits behind the pivot (torso cone, head sphere). */
export const BODY_BACK: readonly (readonly [string, number, number])[] = [['hip', 0.3, 0.24], ['shoulder', 0.67, 0.18], ['head', 0.8, 0.17]];
/** A seat back farther than this (rad of lean to reach it) is not worth a limit. */
export const SEAT_BACK_FAR = 0.3;
/** Smallest limit: a vehicle whose geometry already touches the rider at rest cannot make the pose upright (the casual style sits at -0.12, so the floor leaves it alone). */
export const SEAT_BACK_FLOOR = 0.12;

export interface SeatBackMeasure {
  /** Ray distance (m) from the rig pivot's seat point, at each BODY_BACK height, to the nearest surface behind it (Infinity: none within 2 m). */
  gaps: number[];
  /** Backward rig rotation (rad) at which the first of the three body points reaches that surface; Infinity: nothing behind. */
  limit: number;
  /** Which body point reaches the seat back first. */
  point: string;
}

/** Ground vehicles the seat-back check covers. */
export const isSeated = (s: VehicleSpec): boolean => !s.flies && !s.boat && !s.stand;

/** The vehicle's prefab at its spec scale, every surface double-sided, ready for rays. */
function buildSolid(spec: VehicleSpec): THREE.Object3D {
  const body = buildPrefab(spec.prefab, { scale: spec.scale });
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.side = THREE.DoubleSide;
  });
  body.updateMatrixWorld(true);
  return body;
}

/** W4-20: rig-space head height and radius (the head sphere of BODY_BACK). */
export const HEAD_Y = 0.8;
export const HEAD_R = 0.17;

export interface AheadMeasure {
  /** Ray distance (m) from the seat point at `y` straight ahead (+z, x = seat x and +/-0.1) to the nearest surface. */
  gap: number;
  /** Name of the part hit (the glazing for a windscreen). */
  part: string;
  /** Clearance of the head sphere: gap minus its radius. */
  clear: number;
}

/** Distance ahead of the rider's head (rig height `y`) to the windscreen or dash (W4-20). */
export function measureAhead(spec: VehicleSpec, y = HEAD_Y): AheadMeasure {
  const body = buildSolid(spec);
  const [sx, sy, sz] = spec.seat;
  const rc = new THREE.Raycaster();
  rc.far = 3;
  let gap = Infinity;
  let part = '-';
  for (const dx of [-0.1, 0, 0.1]) {
    rc.set(new THREE.Vector3(sx + dx, sy + y, sz), new THREE.Vector3(0, 0, 1));
    const hit = rc.intersectObject(body, true)[0];
    if (hit && hit.distance < gap) { gap = hit.distance; part = hit.object.name || hit.object.parent?.name || '?'; }
  }
  return { gap, part, clear: gap - HEAD_R };
}

export function measureSeatBack(spec: VehicleSpec): SeatBackMeasure {
  const body = buildSolid(spec);
  const [sx, sy, sz] = spec.seat;
  const rc = new THREE.Raycaster();
  rc.far = 2;
  const gaps: number[] = [];
  let limit = Infinity;
  let point = '-';
  for (const [name, y, r] of BODY_BACK) {
    let d = Infinity;
    for (const dx of [-0.1, 0, 0.1]) {
      rc.set(new THREE.Vector3(sx + dx, sy + y, sz), new THREE.Vector3(0, 0, -1));
      const hit = rc.intersectObject(body, true)[0];
      if (hit) d = Math.min(d, hit.distance);
    }
    gaps.push(d);
    if (d === Infinity) continue;
    const th = Math.max(0, Math.asin(Math.min(1, d / Math.hypot(r, y))) - Math.atan2(r, y));
    if (th < limit) { limit = th; point = name; }
  }
  return { gaps, limit, point };
}

/**
 * Accelerates from rest to 10 m/s over 3 s (60 fps) and rides 2 s more, or rides at a constant 10 m/s (`mode` 'cruise'), or
 * brakes from 10 m/s to rest over 1 s ('brake'). Returns the most backward and most forward rig.rotation.x.
 * `seed` and `npc` pick the driving style as the game does (a player gets the vehicle's own, an npc a stable pick by seed).
 * `ignoreSeatBack` runs the same ride with the vehicle's seatBack hidden (the state before the clamp).
 */
export function rideLean(kind: keyof typeof VEHICLES, opts: { seed?: number; npc?: boolean; mode?: 'accel' | 'cruise' | 'brake'; ignoreSeatBack?: boolean } = {}): { back: number; fwd: number } {
  const { seed = 1, npc = false, mode = 'accel', ignoreSeatBack = false } = opts;
  const spec = VEHICLES[kind];
  const saved = spec.seatBack;
  if (ignoreSeatBack) delete spec.seatBack;
  try {
    const model = createGnomeModel(GNORMAN_LOOK);
    const ra = createRideAnimator();
    const dt = 1 / 60;
    const info = { kind, flies: false, fixedWing: false, boat: false, closed: false, seat: 0, speedFrac: 0.3, seed, sea: 0, speed: 0 };
    let back = 0, fwd = 0;
    const frames = 5 / dt;
    for (let i = 0; i < frames; i++) {
      const t = i * dt;
      info.speed = mode === 'accel' ? Math.min(10, (t / 3) * 10) : mode === 'cruise' ? 10 : Math.max(0, 10 - 10 * Math.max(0, t - 1));
      if (mode === 'brake' && t < 1) info.speed = 10;
      info.speedFrac = Math.min(1, Math.abs(info.speed) / spec.maxSpeed);
      ra.update(model, info, dt, false, npc);
      const x = model.rig.rotation.x;
      back = Math.min(back, x);
      fwd = Math.max(fwd, x);
    }
    return { back, fwd };
  } finally {
    if (saved !== undefined) spec.seatBack = saved;
  }
}
