// Getting in, out of, and yanking a driver out of a vehicle. The gnome plays a short animated sequence: walk to the
// nearest point round the vehicle, reach, open a door (closed vehicles only), climb over the rim or through the door,
// and settle into the seat. The vehicle takes no orders until the sequence has finished (see app.ts).
//
// Pure timing and geometry, no three.js: the game draws the pose, swings the door, moves the yanked driver, and reacts
// to the events. Vehicle-local space is the vehicle root's (after scaling): +x is its left, +z its nose, the same space
// as VehicleSpec.seat and MountDoor.at.
import { MOUNT, MOUNT_STYLES, VEHICLES } from '../config';
import { heightAt } from '../terrain/terrain';
import { exitDoor, exitLocal, climbSecondsOf, seatPos } from './seats';
import { coverLift } from './seatCover';
import type { MountDoor, MountStyle, Vehicle, VehicleKind } from '../types';

/** The ?mount dev hook's kind: the name given when it is a real vehicle kind, else the ride-on (a display name must not crash the game). */
export function mountKindOf(asked: string): VehicleKind {
  return (Object.prototype.hasOwnProperty.call(VEHICLES, asked) ? asked : 'ride-on') as VehicleKind;
}
import { DOOR_SWING, LIFT_KINDS, CRAWL_SPEED, newBodyState, solveBody, walkRoute, WALK_CLEAR, type BodyState, type PostureName } from './mountBody';
import { bodyBoxes, hasSlot } from './vehicleBody';
import type { Box } from '@lawn/procedural';
import type { WorldSignals } from '../anim/procedural/layer';
import { BODY, planClimb, routeOf, sampleClimb, type ClimbPlan, type ClimbSample } from '../anim/procedural/climb';

export type MountMode = 'enter' | 'exit' | 'yank';
type Phase = 'walk' | 'reach' | 'door' | 'pull' | 'climb' | 'settle';

export interface Vec3 { x: number; y: number; z: number }

/** What the game draws for the gnome this frame (world space). */
export interface MountPose {
  x: number; y: number; z: number;
  yaw: number;
  /** Velocity, for the walk cycle. */
  vx: number; vy: number; vz: number;
  /** 0..1: how far the arms reach out (the rim, a door, a driver to pull). */
  reach: number;
  /** 0..1: lifted and tucked through the rim or a door. */
  climb: number;
  /** In the seat (or still sitting, on the way out). */
  seated: boolean;
  /** Off the ground, mid-climb. */
  airborne: boolean;
  /** What the world tells the entry pose (anim/procedural/enter.ts): the vehicle's speed, the door handle or rim to reach for in the gnome's frame, the door's state. */
  signals: WorldSignals;
  /** The body's posture this frame: 'upright' unless a blocked body ducked ('crouch') or went on hands and knees ('crawl'); see mountBody.ts. */
  posture?: PostureName;
  /** Mid-climb: how far the body solver moved the hips off the plan (vehicle-local x, y, z; zero when the plan was clear). */
  bodyOffset?: [number, number, number];
  /** Getting in, mid-climb: where the plan has the hips, feet and hand this frame (for tests and tools). */
  climbSample?: ClimbSample;
  /** The sequence ends with this frame. */
  last: boolean;
}

/** A yanked driver sliding out of the seat (vehicle-local space; roll is about the z axis). */
export interface RiderPose { x: number; y: number; z: number; roll: number }

export interface MountFrame {
  pose: MountPose;
  /** Closed vehicles: the door in use and how far it is open (0 shut .. 1 open). Null for open-top vehicles. */
  door: { pivot: string; open: number } | null;
  /** Yanking: the driver's pose while being pulled out, or null. */
  rider: RiderPose | null;
  /** Set on the frame a phase the game reacts to ends: a driver is out, the gnome is seated, or it has got out. */
  event?: 'pulled' | 'seated' | 'stood';
  done: boolean;
}

export interface MountSeq {
  readonly mode: MountMode;
  readonly vehicle: Vehicle;
  /** Closed vehicles: index into spec.doors of the door in use. Null for open-top vehicles. */
  readonly door: number | null;
  /** The seat the sequence is for (0 = the driver's). Exit leaves from it; enter climbs into it. */
  readonly seat: number;
  readonly phases: readonly Phase[];
  index: number;
  /** Seconds into the current phase. */
  t: number;
  /** The gnome's own position (world space). */
  pos: Vec3;
  /** Where the current climb starts (world space). */
  from: Vec3;
  /** Where a yanked driver is pulled to, in vehicle-local space (the gnome's own side). */
  pullTo: { x: number; z: number };
  doorOpen: number;
  done: boolean;
  /** Getting in: the limb-by-limb climb, planned when the climb phase starts (anim/procedural/climb.ts). Its length is the climb phase's. */
  plan?: ClimbPlan;
  /** Seconds of the plan played so far. It runs at 1 s a second, slower while the body crawls (CRAWL_SPEED), so a crawl takes a body's time. */
  clock: number;
  /** How fast the clock runs next frame (1, or less in a crawl). */
  rate: number;
  /** Getting in: the spot to climb from (vehicle-local), and the walk there round the body (vehicle-local waypoints; the last is the spot). */
  stand?: { x: number; z: number };
  route: { x: number; z: number }[];
  routeI: number;
  /** The climb's body solver state (mountBody.ts). */
  body: BodyState;
  /** Seconds the climb has waited for the hips to rise (W5-5). */
  stall: number;
  /** The hips could not rise as far as the lookahead asked last frame, so the plan stops waiting for them. */
  stuck: boolean;
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
const smooth = (p: number): number => p * p * (3 - 2 * p);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Closed vehicles have doors; a spec with openTop false and no doors is treated as open-top. */
export function doorsOf(v: Vehicle): readonly MountDoor[] {
  return v.spec.openTop === false ? (v.spec.doors ?? []) : [];
}

/** The climb style: a spec's own, else 'door' for closed vehicles and 'vault' for open-top ones. */
export function mountStyleOf(v: Vehicle): MountStyle {
  return v.spec.mountStyle ?? (doorsOf(v).length > 0 ? 'door' : 'vault');
}

/** Vehicle-local (x = left, y = up, z = nose) to world. */
export function toWorld(v: Vehicle, lx: number, ly: number, lz: number): Vec3 {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: v.x + lx * c + lz * s, y: v.y + ly, z: v.z - lx * s + lz * c };
}

/** World ground position to vehicle-local x and z (the inverse of toWorld on the ground). */
export function toLocal(v: Vehicle, x: number, z: number): { x: number; z: number } {
  const dx = x - v.x, dz = z - v.z;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** Where a gnome's feet go in `seat` (0 = the driver's). A Pay 'n' Glaze ride height (and the body's spring heave) moves the seat with the body, as vehicles.ts seatWorld does once seated. A seat cover lifts the rider (coverLift). */
export function seatWorld(v: Vehicle, seat = 0): Vec3 {
  const s = seatPos(v.spec, seat);
  return toWorld(v, s[0], s[1] + (v.rig?.seatLift ?? 0) + coverLift(v, seat), s[2]);
}

/** A ground point (x, z) with its y on the terrain. */
function onGround(x: number, z: number): Vec3 {
  return { x, y: heightAt(x, z), z };
}

/** The ground spot outside a door, a stride from its opening. */
function doorGround(v: Vehicle, d: MountDoor): Vec3 {
  const side = d.side === 'left' ? 1 : -1;
  const p = toWorld(v, side * (Math.abs(d.at[0]) + MOUNT.standOff), 0, d.at[2]);
  return onGround(p.x, p.z);
}

/** The door nearest a ground point. */
function nearestDoor(v: Vehicle, doors: readonly MountDoor[], from: Vec3): number {
  let best = 0;
  let bestD = Infinity;
  doors.forEach((d, i) => {
    const g = doorGround(v, d);
    const dist = Math.hypot(g.x - from.x, g.z - from.z);
    if (dist < bestD) { bestD = dist; best = i; }
  });
  return best;
}

/** Where the gnome stands to get in (or out): the door's ground spot, else the rim point nearest `from`, or the exit side on the way out. */
function standing(seq: MountSeq, from: Vec3): Vec3 {
  const v = seq.vehicle;
  const doors = doorsOf(v);
  if (seq.door !== null) return doorGround(v, doors[seq.door]);
  if (seq.mode === 'exit') { const e = exitLocal(v.spec, seq.seat); const p = toWorld(v, e.x, 0, e.z); return onGround(p.x, p.z); }
  if (seq.stand) { const p = toWorld(v, seq.stand.x, 0, seq.stand.z); return onGround(p.x, p.z); }
  const s = rimStand(v, from, seq.seat);
  const p = toWorld(v, s.x, 0, s.z);
  return onGround(p.x, p.z);
}

/**
 * An open-top vehicle's stand spot (vehicle-local): beside the seat on the side the gnome is on (the exit side when it is
 * dead ahead or behind), a stand-off outside the vehicle's radius, and pushed on out while a box is in the way there.
 * The gnome walks round the body to it, rather than climbing over a bonnet or a tail from the end it came from.
 */
function rimStand(v: Vehicle, from: Vec3, seat: number): { x: number; z: number } {
  const d = toLocal(v, from.x, from.z);
  const [seatX, , z] = seatPos(v.spec, seat);
  // An off-centre seat is got into from its own side (the far side has the other seat, a dash or a pillar in the way).
  const exitSign = Math.sign(exitLocal(v.spec, seat).x) || 1;
  const sign = hasSlot(v.spec) ? exitSign : Math.abs(seatX) >= 0.15 ? Math.sign(seatX) : Math.abs(d.x) > 0.3 ? Math.sign(d.x) : exitSign;
  let r = v.spec.radius + MOUNT.standOff;
  const boxes = bodyBoxes(v.spec).filter((b) => b.min[1] < 1.0 && b.max[1] > 0.1);
  const inside = (x: number): boolean => boxes.some((b) => x > b.min[0] - WALK_CLEAR && x < b.max[0] + WALK_CLEAR && z > b.min[2] - WALK_CLEAR && z < b.max[2] + WALK_CLEAR);
  for (let k = 0; k < 40 && inside(sign * r); k++) r += 0.1;
  return { x: sign * r, z };
}

function phasesFor(mode: MountMode, closed: boolean): Phase[] {
  if (mode === 'exit') return closed ? ['door', 'climb', 'settle'] : ['climb', 'settle'];
  const phases: Phase[] = ['walk', 'reach'];
  if (closed) phases.push('door');
  if (mode === 'yank') phases.push('pull');
  phases.push('climb', 'settle');
  return phases;
}

/**
 * Starts a sequence from the gnome's position `from` (for 'exit' it starts from the seat and `from` is ignored).
 * Enter and yank walk to whichever side or door is nearest; exit leaves through the first door, or the left side.
 */
export function beginMount(mode: MountMode, v: Vehicle, from: Vec3, seat = 0): MountSeq {
  const doors = doorsOf(v);
  const door = doors.length === 0 ? null : mode === 'exit' ? exitDoor(v.spec, seat) : nearestDoor(v, doors, from);
  const pos = mode === 'exit' ? seatWorld(v, seat) : { ...from };
  const seq: MountSeq = {
    mode, vehicle: v, door, seat,
    phases: phasesFor(mode, door !== null),
    index: 0, t: 0,
    pos, from: { ...pos }, pullTo: { x: 0, z: 0 },
    doorOpen: 0, done: false,
    clock: 0, rate: 1, route: [], routeI: 0, body: newBodyState(), stall: 0, stuck: false,
  };
  if (mode !== 'exit') {
    // Getting in: the spot to climb from is fixed now, and the walk to it goes round the vehicle's body, not through it.
    const goal = standing(seq, pos);
    seq.stand = toLocal(v, goal.x, goal.z);
    seq.route = walkRoute(bodyBoxes(v.spec), toLocal(v, pos.x, pos.z), seq.stand);
  }
  // An open-top exit starts in its climb (no door to open first), so plan it now.
  if (seq.phases[0] === 'climb') seq.plan = planFor(seq, standing(seq, seq.pos));
  return seq;
}

/** How long the climb takes: the style's time, plus a little for every unit of seat height. */
export function climbSeconds(v: Vehicle): number {
  return climbSecondsOf(v.spec);
}

/** The climb in: from where the gnome stands, through the vehicle's steps, to the seat (vehicle-local, so a moving vehicle carries it). */
function planFor(seq: MountSeq, at: Vec3 = seq.pos): ClimbPlan {
  const v = seq.vehicle;
  const seatL = seatWorld(v, seq.seat);
  const stand = toLocal(v, at.x, at.z);
  const d = seq.door === null ? null : doorsOf(v)[seq.door];
  const planeX = d ? Math.abs(d.at[0]) : (v.spec.halfWidth ?? v.spec.radius * 0.6);
  const seatLocal: [number, number, number] = [toLocal(v, seatL.x, seatL.z).x, seatL.y - v.y, toLocal(v, seatL.x, seatL.z).z];
  const route = routeOf(v.spec, seatLocal, { x: stand.x, y: at.y - v.y, z: stand.z }, planeX, bodyEdgeOf(bodyBoxes(v.spec), seatLocal, stand));
  return planClimb(route);
}


/** Where a point of the climb's plane is in the world: `u` along the route from its foot, `lat` to the gnome's left, `y` vehicle-local. */
function planeWorld(v: Vehicle, plan: ClimbPlan, u: number, y: number, lat = 0): Vec3 {
  const { p0, dir } = plan.route;
  return toWorld(v, p0.x + dir.x * u + dir.z * lat, y, p0.z + dir.z * u - dir.x * lat);
}

/** How far out from the seat, along the way to the stand spot, the body's sill (the boxes that start below the seat) reaches: the foot of the climb is outside it. 0 when there is none. */
function bodyEdgeOf(boxes: readonly Box[], seat: readonly number[], stand: { x: number; z: number }): number {
  const dx = stand.x - seat[0], dz = stand.z - seat[2];
  const dist = Math.hypot(dx, dz);
  if (dist < 0.01) return 0;
  const sill = boxes.filter((b) => b.min[1] < seat[1] && b.max[1] > 0.15);
  let edge = 0;
  for (let d = 0; d < dist; d += 0.05) {
    const x = seat[0] + (dx / dist) * d, z = seat[2] + (dz / dist) * d;
    if (sill.some((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2])) edge = d;
  }
  return edge;
}

/** A point of the climb's plane in vehicle-local space: x, y (up) and z. */
/** The lookahead for the ramped lift: a lift of at most LOOK_MAX m, met at LOOK_RISE m/s (a little under the climb's PACE.rise). */
const LOOK_MAX = 1.3, LOOK_RISE = 0.6;
/** The lookahead's sample times (s): every frame for the first 0.15 s (a rim can be a few frames wide), then every 0.05 s out to 1.8 s. */
const LOOK_TAUS: readonly number[] = [...Array.from({ length: 10 }, (_, i) => i / 60), ...Array.from({ length: 33 }, (_, i) => 0.2 + i * 0.05)];
/** The most a climb waits for the hips to rise to a sill (s), so a lift that cannot be made never freezes it. */
const STALL_MAX = 1.5;

function hipsLocal(plan: ClimbPlan, p: { u: number; y: number }, kind: string): [number, number, number] {
  const { p0, dir, seat } = plan.route;
  // A bar over the rim (W5-6): the hips swing sideways to the door's gap as they leave the seat, instead of being pushed there in one frame.
  const swing = DOOR_SWING[kind];
  const lat = swing ? swing.z * smooth(clamp01((seat.u - p.u) / swing.span)) : 0;
  return [p0.x + dir.x * p.u, p.y, p0.z + dir.z * p.u + lat];
}

/** The direction the gnome faces while it climbs: along the route towards the seat, in the world. */
function climbYaw(v: Vehicle, plan: ClimbPlan): number {
  const a = toWorld(v, 0, 0, 0), b = toWorld(v, plan.route.dir.x, 0, plan.route.dir.z);
  return Math.atan2(b.x - a.x, b.z - a.z);
}

const angleLerp = (a: number, b: number, t: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

function enterPhase(seq: MountSeq): void {
  seq.index++;
  seq.t = 0;
  if (seq.index >= seq.phases.length) { seq.done = true; return; }
  const next = seq.phases[seq.index];
  if (next === 'climb') {
    seq.from = { ...seq.pos };
    seq.clock = 0;
    seq.rate = 1;
    seq.body = newBodyState();
    seq.stall = 0;
    seq.stuck = false;
    // Getting out is the same climb run backwards: planned from where the gnome will stand, played from the seat down.
    seq.plan = seq.mode === 'exit' ? planFor(seq, standing(seq, seq.pos)) : planFor(seq);
  }
  if (next === 'pull') {
    const l = toLocal(seq.vehicle, seq.pos.x, seq.pos.z);
    seq.pullTo = { x: l.x, z: l.z };
  }
}

/** The driver's pose while it is pulled out of the seat: it slides from the seat to the ground on the gnome's side and topples over. */
function riderAt(v: Vehicle, pull: number, to: { x: number; z: number }): RiderPose {
  const s = v.spec.seat;
  const e = smooth(pull);
  return {
    x: lerp(s[0], to.x, e),
    y: lerp(s[1], 0.15, e) + 0.5 * Math.sin(Math.PI * e),
    z: lerp(s[2], to.z, e),
    roll: (to.x >= 0 ? -1 : 1) * e * (Math.PI / 2),
  };
}

/**
 * The world as the entry pose sees it: the vehicle's speed, the door's state, and the point to reach for (the door's
 * handle for a closed vehicle, else the rim at the seat) in the gnome's own frame (x = its left, y = up, z = forward,
 * measured from its feet). `lean` is filled in by the caller (the seat-weight spring lives with the model).
 */
export function mountSignals(seq: MountSeq, pos: Vec3, yaw: number, reach: number, climb: number, seated: boolean, sample?: ClimbSample): WorldSignals {
  const v = seq.vehicle;
  const d = seq.door === null ? null : doorsOf(v)[seq.door];
  const to = d ? toWorld(v, d.at[0], d.at[1], d.at[2]) : seatWorld(v, seq.seat);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const inGnome = (w: Vec3): Vec3 => {
    const dx = w.x - pos.x, dz = w.z - pos.z;
    return { x: dx * c - dz * s, y: w.y - pos.y, z: dx * s + dz * c };
  };
  const sig: WorldSignals = { speed: v.speed, door: seq.doorOpen, target: inGnome(to), reach, climb, seated };
  if (sample && seq.plan) {
    // The limbs' targets are points of the vehicle (its steps, its handhold), so wherever it has moved to they follow.
    const plan = seq.plan;
    // Sideways the limbs keep to their own side of the gnome (a hand holds a rail beside its shoulder), so turning to the nose never twists an arm.
    // When the body solver has moved the hips off the plan (over a sill, round a post), the limbs' holds move with them: the hand and feet find the body's real surface there.
    const off = seq.body.off;
    const o0 = toWorld(v, 0, 0, 0), o1 = toWorld(v, off[0], off[1], off[2]);
    const shift = { x: o1.x - o0.x, y: o1.y - o0.y, z: o1.z - o0.z };
    const at = (p: { u: number; y: number }, gx: number): Vec3 => {
      const w = planeWorld(v, plan, p.u, p.y);
      const g = inGnome({ x: w.x + shift.x, y: w.y + shift.y, z: w.z + shift.z });
      return { ...g, x: g.x + gx };
    };
    const side = 1;
    sig.limbs = {
      hand: at(sample.hand, side * BODY.armX), hand2: at(sample.hand, -side * BODY.armX),
      lead: at(sample.lead, side * BODY.legX), trail: at(sample.trail, -side * BODY.legX),
      handW: sample.handW, hand2W: sample.hand2W, side,
    };
  }
  return sig;
}

/** Advances the sequence by dt seconds and returns what to draw this frame. Call once per frame until `done`. */
export function stepMount(seq: MountSeq, dt: number): MountFrame {
  const v = seq.vehicle;
  const doorsList = doorsOf(v);
  const prev = { x: seq.pos.x, z: seq.pos.z };
  const phase = seq.phases[seq.index];
  let event: MountFrame['event'];
  let rider: RiderPose | null = null;
  let reach = 0;
  let climb = 0;
  let seated = false;
  let airborne = false;
  let sample: ClimbSample | undefined;
  let posture: PostureName = 'upright';
  seq.t += dt;

  switch (phase) {
    case 'walk': {
      // The walk follows the route round the vehicle's body (vehicle-local waypoints, so a moving vehicle carries them).
      const speed = Math.max(MOUNT.walkSpeed, Math.abs(v.speed) + MOUNT.catchUp);
      let left = speed * dt;
      let arrived = false;
      for (let guard = 0; guard < 64; guard++) {
        const wp = seq.route[seq.routeI];
        const target = wp ? toWorld(v, wp.x, 0, wp.z) : standing(seq, seq.pos);
        const dx = target.x - seq.pos.x, dz = target.z - seq.pos.z;
        const d = Math.hypot(dx, dz);
        if (d <= left) {
          seq.pos.x = target.x;
          seq.pos.z = target.z;
          left -= d;
          if (!wp || seq.routeI >= seq.route.length - 1) { arrived = true; break; }
          seq.routeI++;
        } else {
          seq.pos.x += (dx / d) * left;
          seq.pos.z += (dz / d) * left;
          break;
        }
      }
      if (arrived) enterPhase(seq);
      // The gnome walks on the ground under its own feet (the vehicle may be on a different slope or airborne).
      seq.pos.y = heightAt(seq.pos.x, seq.pos.z);
      break;
    }
    case 'reach': {
      Object.assign(seq.pos, standing(seq, seq.pos));
      reach = smooth(clamp01(seq.t / MOUNT.reachSeconds));
      if (seq.t >= MOUNT.reachSeconds) enterPhase(seq);
      break;
    }
    case 'door': {
      // Exit: the gnome is still in the seat while the door swings open.
      Object.assign(seq.pos, seq.mode === 'exit' ? seatWorld(v, seq.seat) : standing(seq, seq.pos));
      seated = seq.mode === 'exit';
      seq.doorOpen = clamp01(seq.t / MOUNT.doorSeconds);
      if (seq.t >= MOUNT.doorSeconds) enterPhase(seq);
      break;
    }
    case 'pull': {
      Object.assign(seq.pos, standing(seq, seq.pos));
      reach = 1;
      const pull = smooth(clamp01(seq.t / MOUNT.pullSeconds));
      rider = riderAt(v, pull, seq.pullTo);
      if (seq.t >= MOUNT.pullSeconds) {
        event = 'pulled';
        enterPhase(seq);
      }
      break;
    }
    case 'climb': {
      if (seq.plan) {
        // Getting in: the body's own climb, limb by limb (climb.ts). The hips follow the plan in vehicle space, so a moving vehicle carries them.
        const plan = seq.plan;
        const dur = plan.total;
        // Exit plays the plan in reverse: a hand on the handhold, the hips off the seat along the same path, a foot on each step, the ground.
        const at = (c: number): number => (seq.mode === 'exit' ? dur - c : c);
        const { dir, p0 } = plan.route;
        const seatHips: [number, number, number] = [p0.x + dir.x * plan.route.seat.u, plan.route.seat.y + BODY.hip, p0.z + dir.z * plan.route.seat.u];
        const startHips: [number, number, number] = [p0.x - dir.x * plan.route.close, p0.y + BODY.hip, p0.z - dir.z * plan.route.close];
        const boxes = bodyBoxes(v.spec);
        const yawAt = (c: number): number => angleLerp(Math.atan2(dir.x, dir.z), 0, smooth(clamp01((c / dur - 0.85) / 0.15)));
        // Ramped lift (W5-5): where a sill or rim appears ahead on the plan, the hips are already high enough when it arrives, rising
        // at the climb's own pace (PACE.rise) instead of jumping over it in one frame. `lookMin(c)` is the lift the plan point at clock c
        // and everything up to LOOK_TAUS (1.8 s) after it ask for, less what that pace can still add before they arrive.
        const lookMin = (c: number): number => {
          let m = 0;
          for (let k = 0; k < LOOK_TAUS.length; k++) {
            const tau = LOOK_TAUS[k];
            const ahead = Math.min(dur, c + tau * Math.max(seq.rate, 0.5));
            const aw = hipsLocal(plan, sampleClimb(plan, at(ahead)).hips, v.kind);
            const probe: BodyState = { posture: seq.body.posture, off: [...seq.body.off], hold: 1 };
            const need = solveBody(v.spec, boxes, aw, yawAt(ahead), dir.x, dir.z, probe, 0, seq.seat, [seatHips, startHips], Infinity, 0, LIFT_KINDS.has(v.kind)).hips[1] - aw[1];
            if (need > 0 && need <= LOOK_MAX) m = Math.max(m, need - LOOK_RISE * tau);
          }
          return m;
        };
        // The lift may not outrun that pace: when the plan comes to a sill faster than the hips can rise to it (a sit-up at the start of an
        // exit, a rim right at the foot), the plan waits for the hips (for at most STALL_MAX s), instead of the hips jumping.
        const canUp = seq.body.off[1] + LOOK_RISE * dt * 1.05;
        const prevClock = seq.clock;
        seq.clock += dt * seq.rate;
        const minUp = lookMin(seq.clock);
        const lagging = minUp > canUp + 0.002;
        if (lagging && !seq.stuck && seq.stall < STALL_MAX && dt > 0) {
          seq.clock = prevClock;
          seq.stall += dt;
        }
        sample = sampleClimb(plan, at(seq.clock));
        const wants = hipsLocal(plan, sample.hips, v.kind);
        const localYaw = yawAt(seq.clock);
        const offBefore = seq.body.off[1];
        const solved = solveBody(v.spec, boxes, wants, localYaw, dir.x, dir.z, seq.body, dt, seq.seat, [seatHips, startHips], dur - seq.clock, Math.min(minUp, canUp));
        posture = solved.posture;
        // A lift that cannot rise (something above, the hips already as high as they go) frees the plan instead of holding it.
        seq.stuck = lagging && seq.body.off[1] < offBefore + 0.002;
        const h = toWorld(v, solved.hips[0], solved.hips[1], solved.hips[2]);
        seq.pos.x = h.x;
        seq.pos.z = h.z;
        seq.pos.y = h.y - BODY.hip;
        climb = Math.sin(Math.PI * clamp01(seq.clock / dur));
        airborne = sample.stage !== 'grip';
        // A crawl moves at the pace of a body on hands and knees, however fast the plan would carry the hips.
        seq.rate = 1;
        if (posture === 'crawl') {
          const e = 0.05, c2 = seq.clock + e;
          const w2 = hipsLocal(plan, sampleClimb(plan, at(c2)).hips, v.kind);
          const speed = Math.hypot(w2[0] - wants[0], w2[1] - wants[1], w2[2] - wants[2]) / e;
          seq.rate = Math.max(0.1, Math.min(1, (CRAWL_SPEED * 0.75) / Math.max(speed, 1e-6)));
        }
        if (seq.clock >= dur) enterPhase(seq);
        break;
      }
      const dur = climbSeconds(v);
      const p = clamp01(seq.t / dur);
      const e = smooth(p);
      const to = seq.mode === 'exit' ? standing(seq, seq.pos) : seatWorld(v, seq.seat);
      const style = MOUNT_STYLES[mountStyleOf(v)];
      seq.pos.x = lerp(seq.from.x, to.x, e);
      seq.pos.z = lerp(seq.from.z, to.z, e);
      seq.pos.y = lerp(seq.from.y, to.y, e) + style.arc * Math.sin(Math.PI * p);
      climb = Math.sin(Math.PI * p);
      airborne = true;
      if (seq.t >= dur) enterPhase(seq);
      break;
    }
    case 'settle': {
      const closed = seq.door !== null;
      const dur = closed ? MOUNT.doorSeconds : MOUNT.settleSeconds;
      if (seq.mode === 'exit') {
        Object.assign(seq.pos, standing(seq, seq.pos));
      } else {
        Object.assign(seq.pos, seatWorld(v, seq.seat));
        seated = true;
      }
      if (closed) seq.doorOpen = 1 - clamp01(seq.t / dur);
      if (seq.t >= dur) {
        event = seq.mode === 'exit' ? 'stood' : 'seated';
        seq.done = true;
      }
      break;
    }
  }

  const dtSafe = dt > 0 ? dt : 1;
  // Seated (settling in) the gnome faces the nose like the riding pose it hands over to; facing the vehicle's centre from an
  // off-centre seat (the golf cart's, the copter's) turned it sideways to the wheel and snapped it round when the ride began.
  let yaw = seq.mode === 'exit' || seated ? v.yaw : Math.atan2(v.x - seq.pos.x, v.z - seq.pos.z);
  // Climbing in, the gnome faces the way it climbs, and turns to the nose over the last of it.
  // (Getting out runs the same curve from the other end: it starts facing the nose and turns to the way it climbs down.)
  if (sample && seq.plan) yaw = angleLerp(climbYaw(v, seq.plan), v.yaw, smooth(clamp01((sample.progress - 0.85) / 0.15)));
  const pose: MountPose = {
    x: seq.pos.x, y: seq.pos.y, z: seq.pos.z, yaw,
    vx: (seq.pos.x - prev.x) / dtSafe, vy: 0, vz: (seq.pos.z - prev.z) / dtSafe,
    reach, climb, seated, airborne, posture, bodyOffset: sample ? [...seq.body.off] as [number, number, number] : undefined,
    signals: mountSignals(seq, seq.pos, yaw, reach, climb, seated, sample),
    climbSample: sample,
    last: seq.done,
  };
  const door = seq.door === null ? null : { pivot: doorsList[seq.door].pivot, open: seq.doorOpen };
  return { pose, door, rider, event, done: seq.done };
}
