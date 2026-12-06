// The climb into a seat, planned from the body instead of a clock (W4-13). Pure numbers, no three.js.
//
// The gnome stands at the foot of the vehicle and climbs one limb at a time: a hand grips the handhold, a foot goes up onto a
// step (the sill, a running board; a tall van has a second step), the body pivots up over that planted foot, and the second
// leg follows it. The last rise carries the hips from the top step into the seat. How long each stage takes comes from the
// body: a hand reaching takes 0.4 to 0.6 s by how far it goes, a foot lift about 0.3 s, and the hips rise at about 0.6 m/s.
//
// The plan lives in a "plane": u is the horizontal distance from the climb's foot point P0 towards the seat, y is the height
// in the vehicle's local space. Everything is vehicle-local, so a vehicle that moves or leans carries the steps, the hand
// and the seat with it and the gnome holds on. enter.ts turns a sample into limb angles.
import type { VehicleSpec } from '../../types';

/** The gnome model's own sizes (packages/gnome/src/model.ts): hip and shoulder pivot heights, limb reach (m), hip and shoulder offsets. */
export const BODY = { hip: 0.3, shoulder: 0.62, leg: 0.32, arm: 0.32, legX: 0.1, armX: 0.3 } as const;

/** How fast the body moves, not how long a clock says. */
export const PACE = {
  /** Vertical speed of the hips while pivoting up over a planted foot (m/s). */
  rise: 0.65,
  /** The hips may also slide this fast sideways, into the cab (m/s). */
  slide: 1.8,
  /** Stepping in to the foot of the vehicle (m/s). */
  shuffle: 2.0,
  /** Lifting a foot onto a step (s). */
  foot: 0.22,
  /** A hand reaching and gripping: 0.4 s for a near handhold up to 0.6 s for a far one (s). */
  gripMin: 0.4,
  gripMax: 0.6,
  /** The second leg trails the first by this share of the rise. */
  trailLag: 0.75,
} as const;

/** A point in the plane: u = metres from P0 towards the seat, y = vehicle-local height. */
export interface P2 { u: number; y: number }

export type ClimbStage = 'grip' | 'foot' | 'rise' | 'final';

export interface ClimbRoute {
  /** Vehicle-local ground point where the foot of the climb is (P0), and the horizontal unit direction towards the seat. */
  p0: { x: number; y: number; z: number };
  dir: { x: number; z: number };
  /** Metres the gnome shuffles in from where it stood to P0. */
  close: number;
  /** The steps from the lowest up (1 or 2), in the plane. */
  steps: P2[];
  /** Where the feet end up (the seat), in the plane. */
  seat: P2;
}

interface Stage { kind: ClimbStage; step: number; t0: number; t1: number }

export interface ClimbPlan {
  route: ClimbRoute;
  stages: Stage[];
  total: number;
  /** The seconds the hips spend rising, and the metres they rise in them (vertical), for the pace check. */
  riseSeconds: number;
  riseMetres: number;
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
const ease = (p: number): number => p * p * (3 - 2 * p);

/** Heights (above the gnome's ground) of the steps a seat at `seatY` needs: one for most seats, two for a tall seat. A spec's own `climb` heights win. */
export function stepHeightsOf(spec: VehicleSpec, seatY: number): number[] {
  const own = spec.climb;
  if (own?.step !== undefined) return own.step2 !== undefined ? [own.step, own.step2] : [own.step];
  return seatY > 0.8 ? [seatY * 0.34, seatY * 0.68] : [Math.max(0.12, seatY * 0.5)];
}

/**
 * The route for climbing into `seatLocal` (vehicle-local feet position in the seat) from the ground spot `stand` (vehicle-local,
 * y = the ground under the gnome). `planeX` is the side plane the steps sit on: the door's x for a closed vehicle, else the body's side.
 */
export function routeOf(spec: VehicleSpec, seatLocal: readonly [number, number, number], stand: { x: number; y: number; z: number }, planeX: number, bodyEdge = 0): ClimbRoute {
  const dx = stand.x - seatLocal[0], dz = stand.z - seatLocal[2];
  const dist = Math.hypot(dx, dz) || 1;
  const ux = -dx / dist, uz = -dz / dist; // from the stand spot towards the seat
  // Where the ray from the seat out to the stand spot leaves the body: the side plane, or the nose or tail.
  const sideT = Math.abs(dx) > 0.05 ? Math.abs(Math.abs(planeX) - Math.abs(seatLocal[0])) / (Math.abs(dx) / dist) : Infinity;
  const endT = Math.abs(dz) > 0.05 ? Math.max(0, spec.radius - Math.abs(seatLocal[2])) / (Math.abs(dz) / dist) : Infinity;
  // `bodyEdge` is where the real body (its boxes, W5-3) ends along that ray: the steps sit outside it, not inside the sill.
  const edge = clamp(Math.max(Math.min(sideT, endT), bodyEdge), 0.35, Math.max(0.35, dist - 0.3));
  // The foot of the climb is a stride outside that edge, unless the gnome already stands closer.
  const reachOut = 0.3;
  const p0Dist = Math.min(dist, edge + reachOut);
  const p0 = { x: seatLocal[0] - ux * p0Dist, y: stand.y, z: seatLocal[2] - uz * p0Dist };
  const uSeat = p0Dist;
  const heights = stepHeightsOf(spec, seatLocal[1] - stand.y);
  const gap = p0Dist - edge; // P0 to the first step
  const steps: P2[] = heights.map((h, i) => ({ u: Math.max(0.2, gap) + i * 0.3, y: stand.y + h }));
  return { p0, dir: { x: ux, z: uz }, close: dist - p0Dist, steps, seat: { u: uSeat, y: seatLocal[1] } };
}

/** The time a hand takes to reach `d` metres and grip: scales with the reach, 0.4 to 0.6 s. */
export function gripSeconds(d: number): number {
  return PACE.gripMin + (PACE.gripMax - PACE.gripMin) * clamp(d / 0.6, 0, 1);
}

/** Where the hips are when a leg stands straight on the plane point `p`. */
const hipsOver = (p: P2): P2 => ({ u: p.u, y: p.y + BODY.hip });

/** The hips pivot about a foot planted at `foot`: at height `y` they sit `leg` away from it, behind it (u smaller). */
function pivotU(foot: P2, y: number): number {
  const dy = clamp(y - foot.y, -BODY.leg, BODY.leg);
  return foot.u - Math.sqrt(Math.max(0, BODY.leg * BODY.leg - dy * dy));
}

/** The hips before any step: standing straight at P0. */
const START_HIPS: P2 = { u: 0, y: 0 };

/** Plans the stages and their times. `stand.y` of the route is the ground (y of P0). */
export function planClimb(route: ClimbRoute, reachDist = 0.35): ClimbPlan {
  const g = route.p0.y;
  const stages: Stage[] = [];
  let t = 0;
  const add = (kind: ClimbStage, step: number, dur: number): void => { stages.push({ kind, step, t0: t, t1: t + dur }); t += dur; };
  add('grip', 0, Math.max(gripSeconds(reachDist), route.close / PACE.shuffle));
  let hips: P2 = { u: START_HIPS.u, y: g + BODY.hip };
  let riseMetres = 0, riseSeconds = 0;
  route.steps.forEach((s, i) => {
    add('foot', i, PACE.foot);
    // Pivoting up over the foot: the hips go from where they are to straight above the step.
    const top = hipsOver(s);
    const dur = Math.max((top.y - hips.y) / PACE.rise, 0.2);
    add('rise', i, dur);
    riseMetres += top.y - hips.y;
    riseSeconds += dur;
    hips = top;
  });
  const seatHips = hipsOver(route.seat);
  const finalDur = Math.max(Math.abs(seatHips.y - hips.y) / PACE.rise, Math.abs(seatHips.u - hips.u) / PACE.slide, 0.25);
  add('final', route.steps.length, finalDur);
  riseMetres += Math.abs(seatHips.y - hips.y);
  riseSeconds += finalDur;
  return { route, stages, total: t, riseSeconds, riseMetres };
}

export interface ClimbSample {
  stage: ClimbStage;
  /** 0..1 through the whole climb. */
  progress: number;
  /** The hips (the model's origin is 0.3 below them), in the plane. */
  hips: P2;
  /** Foot targets in the plane (u, y) and whether each is planted on something this frame. `lead` is the leg that steps first. */
  lead: P2;
  leadPlanted: boolean;
  trail: P2;
  trailPlanted: boolean;
  /** The hand on the rail and the second hand, as offsets ahead of and above the hips' shoulder line, in the plane. */
  hand: P2;
  /** 0..1: how far the first hand has reached its grip; the second hand joins in the first rise. */
  handW: number;
  hand2W: number;
}

const lerp2 = (a: P2, b: P2, k: number): P2 => ({ u: a.u + (b.u - a.u) * k, y: a.y + (b.y - a.y) * k });
const lift = (p: P2, k: number): P2 => ({ u: p.u, y: p.y + 0.1 * Math.sin(Math.PI * clamp(k, 0, 1)) });

/** Where the hand holds, relative to the shoulder: a forearm ahead and a little above, so the arm is nearly straight. */
const HAND_AHEAD = 0.28;
const HAND_UP = 0.15;

/** Samples the plan `t` seconds in (clamped to its length). Pure: the same t always gives the same sample. */
export function sampleClimb(plan: ClimbPlan, t: number): ClimbSample {
  const { route, stages, total } = plan;
  const g = route.p0.y;
  const time = clamp(t, 0, total);
  const stage = stages.find((s) => time <= s.t1) ?? stages[stages.length - 1];
  const k = clamp((time - stage.t0) / Math.max(1e-6, stage.t1 - stage.t0), 0, 1);
  const ground0: P2 = { u: 0, y: g };
  // The support points: where the lead and trail feet stand before this stage.
  const stepAt = (i: number): P2 => (i < 0 ? ground0 : route.steps[i]);
  const seatFoot = route.seat;

  let hips: P2 = { u: 0, y: g + BODY.hip };
  let lead: P2 = ground0, trail: P2 = ground0;
  let leadPlanted = true, trailPlanted = true;
  const i = stage.step;
  switch (stage.kind) {
    case 'grip': {
      // Stepping in to the foot of the climb while the hand reaches; the feet go along under the hips.
      const u = -route.close * (1 - ease(k));
      hips = { u, y: g + BODY.hip };
      lead = { u, y: g };
      trail = { u, y: g };
      break;
    }
    case 'foot': {
      const from = stepAt(i - 1);
      hips = hipsOver(from);
      trail = from;
      lead = lift(lerp2(from, route.steps[i], ease(k)), k);
      leadPlanted = k >= 1;
      break;
    }
    case 'rise': {
      const foot = route.steps[i];
      const start = i === 0 ? { u: 0, y: g + BODY.hip } : hipsOver(route.steps[i - 1]);
      const top = hipsOver(foot);
      const y = start.y + (top.y - start.y) * k;
      // The hips swing up in an arc about the planted foot, ending straight above it.
      hips = { u: Math.max(start.u, pivotU(foot, y)), y };
      if (k >= 0.999) hips = top;
      lead = foot;
      const follow = clamp(k / PACE.trailLag, 0, 1);
      const from = stepAt(i - 1);
      trail = lift(lerp2(from, { u: foot.u - 0.04, y: foot.y }, ease(follow)), follow);
      trailPlanted = follow >= 1;
      break;
    }
    case 'final': {
      const last = route.steps[route.steps.length - 1];
      const start = hipsOver(last);
      const end = hipsOver(seatFoot);
      const e = ease(k);
      hips = lerp2(start, end, e);
      // Both feet leave the last step and come to the floor of the seat, the lead first.
      const leadK = clamp(k / 0.7, 0, 1);
      const trailK = clamp((k - 0.15) / 0.85, 0, 1);
      lead = lift(lerp2(last, seatFoot, ease(leadK)), leadK);
      trail = lift(lerp2({ u: last.u - 0.04, y: last.y }, seatFoot, ease(trailK)), trailK);
      leadPlanted = leadK <= 0.0 || leadK >= 1;
      trailPlanted = trailK >= 1;
      break;
    }
  }

  const hand: P2 = { u: hips.u + HAND_AHEAD, y: hips.y + (BODY.shoulder - BODY.hip) + HAND_UP };
  const handW = stage.kind === 'grip' ? ease(k) : 1;
  const hand2W = stage.kind === 'rise' || stage.kind === 'final' ? ease(clamp(k / 0.6, 0, 1)) : (stage.kind === 'foot' && i > 0 ? 1 : 0);
  return { stage: stage.kind, progress: total > 0 ? time / total : 1, hips, lead, leadPlanted, trail, trailPlanted, hand, handW, hand2W };
}
