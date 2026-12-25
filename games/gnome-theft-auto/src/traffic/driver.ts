// Traffic drivers: routes, blockers, roundabouts, the cone van and the per-frame drive step. Moved verbatim from traffic.ts (epic 7).
import { clamp } from '../core/math';
import { TRAFFIC, VEHICLES } from '../config';
import { freshErrand, nextLeg, type Errand } from './errands';
import { poseHands, settleHands } from '../vehicle/driverHands';
import { animStride, newAnimClock, stepAnimClock } from '../npc/animStride';
import { syncVehicleMesh } from '../vehicle/vehicles';
import { approachSpeed, minTurnRadius, npcChassisOf, pursuitCurvature, speedForCurvature, steerForCurvature, stepNpcCar, throttleFor, type NpcCommand } from '../vehicle/npcChassis';
import { nearestRoadNode, roadY } from '../highways/roads';
import { canDrive, onRing, ringById, type Roundabout } from './roundabouts';
import { directorAt, directorSpeedCap, nowSeconds } from './trafficDirectors';
import { type RoadNode, type Vehicle } from '../types';
import { inKeepOut } from '../cutscene/liveArea';
import { createRideAnimator } from '../anim/rideAuto';
import { isClosed } from '../vehicle/seats';
import { playConeChimeAt } from '../engine/audio';
import { SNAP_SCAN, segmentDir, type PathPoint, laneCorner, filletPath, UTURN, laneCorners, alongPath, pointAlong } from './paths';
import { type TrafficState, type TrafficDeps, nodeOf, type Driver, between, speedsOf } from './trafficState';

/** Nothing further than this can block or cross within the look-ahead (TRAFFIC.stopDistance 5 m, plus YIELD_SECONDS 1.6 s of two cars closing at 30 m/s each). */
export const FAR_SKIP = 110;

/** Off-screen cars this close (m, per axis) are looked at as blockers too. */
export const GHOST_LOOK = 40;

/** Cars (and the player on foot) more than this far apart in height are on different levels: a deck car ignores the street under it. */
export const LEVEL_GAP = 2.5;

export const ARRIVE_DISTANCE = 4;

export const BRAKE_SIDE = 2.5;

/** A driver this close to the end of its last segment brakes to a stop and starts its visit. */
export const PARK_DISTANCE = 14;

/** Pulling out around a blocker: how far off the lane line, and for how long. */
export const PASS_SHIFT = 3.0;

export const PASS_SECONDS = 3.2;

/** A vehicle slower than this counts as stopped (it will not clear the road by itself soon). */
export const STILL_SPEED = 1.5;

/** Pure pursuit: aim at the lane path this far ahead, plus LOOK_PER_SPEED seconds of travel (HB3: was 5-12 m, which cut
 *  corners wide on the chassis). */
export const LOOK_MIN = 2.5;

export const LOOK_MAX = 8;

export const LOOK_PER_SPEED = 0.3;

/** Bends further along the path than this are not planned for yet (m): braking from cruise takes less. */
export const BEND_SCAN = 70;

/** Giving way to crossing traffic: paths meeting within this many seconds, between cars crossing at ~35 to ~145 degrees. */
export const YIELD_SECONDS = 1.6;

/** A wedged driver backs out no faster than this (m/s). */
export const REVERSE_SPEED = 3;

/** Edging round a stopped car while pulling out (m/s). */
export const CREEP_SPEED = 2.5;

export const CROSS_COS = 0.82;

/** Braking behind a blocker on the sim chassis: throttle = -speed * this (so it stops without rolling back). */
export const STOP_GAIN = 1.5;

/** Arcade cars plan to stop with this share of the arcade brake (vehicles.ts: 2 x accel). */
export const ARCADE_BRAKE_SHARE = 0.6;

/** Sim-chassis cars: extra braking look-ahead per m/s of speed (seconds). */
export const CHASSIS_BRAKE_LOOK = 0.6;

/** What is in the way ahead of a driver: the nearest thing in its lane within braking range. */
/** `creep`: a stopped thing still ahead while pulling out round it, not close yet: edge on slowly while steering wide. */
export interface Blocker { still: boolean; side: number; creep?: boolean }

/** A fresh driver on the segment from -> to, with an errand that starts at `to`. */
export function newDriver(ts: TrafficState, v: Vehicle, from: number, to: number): Driver {
  const errand = freshErrand(ts.errandWorld, v.kind, to, from);
  return driverFor(v, from, to, errand, errand && errand.path.length > 1 ? errand.path[1] : null);
}

export function driverFor(v: Vehicle, from: number, to: number, errand: Errand | null, next: number | null): Driver {
  return {
    from, to, next, errand, prev: null,
    patience: between(TRAFFIC.patience), blockedT: 0, passT: 0, passSide: -1, reverseT: 0, reverseSteer: 0,
    visiting: false, dwellT: 0, watchT: 0, watchX: v.x, watchZ: v.z, wedgedT: 0,
  };
}

/**
 * A driver on an existing vehicle with no route (or a wedged one re-routing): the nearest junction, driving on along the
 * link that points most the way the vehicle faces, so a re-route does not turn it round.
 */
export function driverFromHere(ts: TrafficState, deps: TrafficDeps, v: Vehicle): Driver | null {
  const best = nearestRoadNode(deps.world.roads.nodes, v.x, v.z, v.y);
  if (!best) return null;
  const fx = Math.sin(v.yaw);
  const fz = Math.cos(v.yaw);
  // Ahead of the vehicle already? Drive to it from the neighbour behind; else leave it along the best-facing link.
  const ahead = (best.x - v.x) * fx + (best.z - v.z) * fz > 2;
  let pickId = best.links[0];
  let pickDot = -Infinity;
  for (const l of best.links) {
    const m = nodeOf(ts, l);
    if (!m) continue;
    // One-way ring links (roundabouts.ts): drive m -> best when best is ahead, best -> m otherwise.
    if (ahead ? !canDrive(m, best.id) : !canDrive(best, l)) continue;
    const d = segmentDir(best, m);
    const dot = ahead ? -(d.x * fx + d.z * fz) : d.x * fx + d.z * fz;
    if (dot > pickDot) { pickDot = dot; pickId = l; }
  }
  return ahead ? newDriver(ts, v, pickId, best.id) : newDriver(ts, v, best.id, pickId);
}

/**
 * The nodes a driver will drive through after `to`: d.next and on along its errand. A driver with no errand picks its next
 * turn now (a link other than the one it came down, back only at a dead end) instead of on arrival, so it can slow for it.
 */
export function nodesAhead(ts: TrafficState, d: Driver, toNode: RoadNode): RoadNode[] {
  if (d.next === null && !d.errand) {
    const options = toNode.links.filter((l) => l !== d.from && canDrive(toNode, l) && nodeOf(ts, l));
    d.next = options.length > 0 ? options[Math.floor(Math.random() * options.length)] : d.from;
  }
  const out: RoadNode[] = [];
  const n1 = d.next !== null ? nodeOf(ts, d.next) : undefined;
  if (!n1) return out;
  out.push(n1);
  const e = d.errand;
  if (e) {
    for (let i = e.step + 2; i < e.path.length && out.length < 3; i++) {
      const n = nodeOf(ts, e.path[i]);
      if (!n) break;
      out.push(n);
    }
  }
  return out;
}

/** The lane path ahead of a driver: the start of its lane line, the lane corners at `to` and the nodes after it, then on straight. */
export function lanePath(ts: TrafficState, v: Vehicle, d: Driver, fromNode: RoadNode, toNode: RoadNode, dir: { x: number; z: number }): PathPoint[] {
  void v;
  const prevNode = d.prev !== null ? nodeOf(ts, d.prev) : undefined;
  const nodes = [fromNode, toNode, ...nodesAhead(ts, d, toNode)];
  // Starts a little behind `from` on the lane it came down (so the bend it is finishing stays on the path), or on this
  // lane's line behind `from` for a car with no history.
  const path: PathPoint[] = [];
  if (prevNode && prevNode.id !== fromNode.id) {
    const cs = laneCorners(prevNode, fromNode, toNode, ts.offset);
    const back = segmentDir(prevNode, fromNode);
    const k = Math.min(15, Math.hypot(fromNode.x - prevNode.x, fromNode.z - prevNode.z));
    path.push({ x: cs[0].x - back.x * k, z: cs[0].z - back.z * k }, ...cs);
  } else {
    path.push({ x: fromNode.x - dir.z * ts.offset - dir.x * 10, z: fromNode.z + dir.x * ts.offset - dir.z * 10 });
  }
  for (let i = 1; i < nodes.length; i++) path.push(...laneCorners(nodes[i - 1], nodes[i], nodes[i + 1], ts.offset));
  const a = nodes[nodes.length - 2], b = nodes[nodes.length - 1];
  const end = segmentDir(a, b);
  const last = path[path.length - 1];
  path.push({ x: last.x + end.x * 40, z: last.z + end.z * 40 });
  return path;
}

/** The driver is past the apex of the corner at `to` (the lane corner, along the bisector of the two directions). */
export function pastCorner(ts: TrafficState, v: Vehicle, d: Driver, fromNode: RoadNode, toNode: RoadNode): boolean | null {
  const nextNode = d.next !== null ? nodeOf(ts, d.next) : undefined;
  if (!nextNode || nextNode.id === toNode.id) return null;
  const d1 = segmentDir(fromNode, toNode);
  const d2 = segmentDir(toNode, nextNode);
  // A U-turn: past once it has crossed over to the other lane's side of the node.
  if (d1.x * d2.x + d1.z * d2.z < Math.cos(UTURN)) return (v.x - toNode.x) * -d1.z + (v.z - toNode.z) * d1.x < 0;
  const c = laneCorner(fromNode, toNode, nextNode, ts.offset);
  return (v.x - c.x) * (d1.x + d2.x) + (v.z - c.z) * (d1.z + d2.z) >= 0;
}

/** The driver reached node `arrive` (the end of its segment): the next segment, along its errand when it has one. */
export function advance(ts: TrafficState, v: Vehicle, d: Driver, arrive: RoadNode): void {
  const came = d.from;
  d.prev = came;
  if (!d.errand && d.next !== null) {
    // A driver with no errand already chose this turn (nodesAhead).
    d.from = arrive.id;
    d.to = d.next;
    d.next = null;
    return;
  }
  d.from = arrive.id;
  const leg = nextLeg(ts.errandWorld, v.kind, d.errand, arrive.id, came);
  d.errand = leg.errand;
  d.to = leg.to;
  d.next = leg.next;
}

/** The roundabout a driver is driving round (its segment runs between two nodes of the same ring), or null. */
export function ringOf(ts: TrafficState, d: Driver): Roundabout | null {
  const a = nodeOf(ts, d.from), b = nodeOf(ts, d.to);
  if (!a?.ring || a.ring !== b?.ring) return null;
  return ringById(a.ring);
}

/** The roundabout a driver is about to drive onto (its segment ends on a ring it is not on, within 18 m), or null. */
export function enteringRing(ts: TrafficState, v: Vehicle, d: Driver): Roundabout | null {
  const a = nodeOf(ts, d.from), b = nodeOf(ts, d.to);
  if (!b?.ring || a?.ring === b.ring) return null;
  if (Math.hypot(b.x - v.x, b.z - v.z) > 18) return null;
  return ringById(b.ring);
}

/** The nearest thing ahead in the lane that a driver must brake for, or null. `passing` ignores stopped vehicles. */
export function blockerAhead(ts: TrafficState, v: Vehicle, vehicles: Vehicle[], onFoot: boolean, playerX: number, playerZ: number, playerY: number, passing: boolean, d?: Driver): Blocker | null {
  const sinY = Math.sin(v.yaw);
  const cosY = Math.cos(v.yaw);
  // Roundabouts (roundabouts.ts): the ring this car is about to enter, and the ring it is already on.
  const entering = d ? enteringRing(ts, v, d) : null;
  const ringOn = d ? ringOf(ts, d) : null;
  let best: Blocker | null = null;
  let bestFwd = Infinity;
  const consider = (ox: number, oz: number, radius: number, along: number, still: boolean, parkedKerb = false): void => {
    const dx = ox - v.x;
    const dz = oz - v.z;
    const fwd = dx * sinY + dz * cosY;
    if (fwd <= 0 || fwd >= bestFwd) return;
    const side = -dx * cosY + dz * sinY;
    // Pulling out past a stopped car: go round it; while it is still dead ahead, edge on at a crawl (a touch, not a crash).
    if (passing && still && Math.abs(side) >= (v.spec.radius + radius) * 0.8) return;
    const sideLimit = parkedKerb ? v.spec.radius + radius * 0.45 : Math.min(BRAKE_SIDE, v.spec.radius + radius * 0.65);
    if (Math.abs(side) >= sideLimit) return;
    // Far enough ahead to stop short of it: a car on the sim chassis brakes like a real one, and an arcade car at cruise
    // still needs a few metres (it used to see a stopped car 6.4 m ahead, centre to centre, and stopped touching it, HB3);
    // a big blocker (a bus, a combine) is seen from further back by its extra size.
    const speed = Math.max(0, v.speed);
    const brake = npcChassisOf(v) ? speed * CHASSIS_BRAKE_LOOK : (speed * speed) / (2 * ARCADE_BRAKE_SHARE * 2 * v.spec.accel);
    // Already waiting behind something: keep waiting a little further back, so a stopped car does not creep, see the gap
    // open past stopDistance, roll, and stop again (and never get to pull out round it).
    const holdBack = d && d.blockedT > 0 ? 1.5 : 0;
    const gapAhead = TRAFFIC.stopDistance + v.spec.radius + Math.max(0, radius - 1) + brake + holdBack;
    if (fwd >= gapAhead) return;
    // Something moving away from us at least as fast as we go is not in our way.
    if (!still && along >= v.speed - 0.3 && fwd > v.spec.radius + radius + 1.5) return;
    bestFwd = fwd;
    best = { still, side, creep: passing && still };
  };
  // A player in a vehicle is that vehicle (below); on foot they are a gnome standing in the road.
  if (onFoot && Math.abs(playerY - v.y) <= LEVEL_GAP) consider(playerX, playerZ, 0.4, 0, true);
  for (const o of vehicles) {
    if (o === v) continue;
    if (Math.abs(o.x - v.x) > FAR_SKIP || Math.abs(o.z - v.z) > FAR_SKIP) continue;
    if (Math.abs(o.y - v.y) > LEVEL_GAP) continue;
    const along = o.speed * (Math.sin(o.yaw) * sinY + Math.cos(o.yaw) * cosY);
    consider(o.x, o.z, o.spec.radius, along, Math.abs(o.speed) < STILL_SPEED, o.driver === 'none');
  }
  // Off-screen cars (ghosts, drawn far off as impostors) where a live car meets them: between liveRadius and liveRadiusOut,
  // or a ghost still waiting to come to life. A live car used to drive straight through them (HB3).
  for (const g of ts.ghosts) {
    if (g.live || Math.abs(g.x - v.x) > GHOST_LOOK || Math.abs(g.z - v.z) > GHOST_LOOK) continue;
    const a = nodeOf(ts, g.from), b = nodeOf(ts, g.to);
    if (a && b && Math.abs(roadY(a, b, g.x, g.z) - v.y) > LEVEL_GAP) continue;
    const along = g.speed * (Math.sin(g.yaw) * sinY + Math.cos(g.yaw) * cosY);
    consider(g.x, g.z, VEHICLES[g.kind].radius, along, g.speed < STILL_SPEED);
  }
  if (best) return best;
  // About to enter a roundabout: give way to any car already on the ring coming round toward the entry.
  if (entering) {
    const to = nodeOf(ts, d!.to)!;
    const entryAng = Math.atan2(to.z - entering.z, to.x - entering.x);
    for (const o of vehicles) {
      if (o === v || Math.abs(o.speed) < STILL_SPEED) continue;
      if (Math.abs(o.x - entering.x) > 60 || Math.abs(o.z - entering.z) > 60) continue;
      if (!onRing(entering, o.x, o.z, 0.5)) continue;
      // Ring traffic runs with the island on its left: its angle round the centre falls over time, so a car coming
      // toward the entry is at a larger angle (up to ~80 degrees round), or right at it.
      let gap = Math.atan2(o.z - entering.z, o.x - entering.x) - entryAng;
      gap = Math.atan2(Math.sin(gap), Math.cos(gap));
      if (gap > -0.25 && gap < 1.4) return { still: false, side: 0 };
    }
  }
  if (v.speed < 1) return null;
  // Crossing traffic (a junction, a car pulling out): give way when our paths meet within YIELD_SECONDS and the other car
  // is further into the crossing than we are. Without this, cars T-bone each other at every junction and drive on dented.
  for (const o of vehicles) {
    if (o === v || Math.abs(o.speed) < STILL_SPEED) continue;
    if (Math.abs(o.x - v.x) > FAR_SKIP || Math.abs(o.z - v.z) > FAR_SKIP) continue;
    if (Math.abs(o.y - v.y) > LEVEL_GAP) continue;
    // On a roundabout ring we have the right of way over anyone not on it (they give way above).
    if (ringOn && !onRing(ringOn, o.x, o.z, 0.5)) continue;
    const ox = Math.sin(o.yaw);
    const oz = Math.cos(o.yaw);
    if (Math.abs(ox * sinY + oz * cosY) > CROSS_COS) continue; // same way or head-on: the lane checks handle those
    const px = o.x - v.x;
    const pz = o.z - v.z;
    const wx = ox * o.speed - sinY * v.speed;
    const wz = oz * o.speed - cosY * v.speed;
    const w2 = wx * wx + wz * wz;
    if (w2 < 1e-6) continue;
    const tc = -(px * wx + pz * wz) / w2;
    if (tc <= 0 || tc > YIELD_SECONDS) continue;
    const miss = Math.hypot(px + wx * tc, pz + wz * tc);
    if (miss > v.spec.radius + o.spec.radius + 0.6) continue;
    const usToThem = px * sinY + pz * cosY;
    const themToUs = -(px * ox + pz * oz);
    if (usToThem < themToUs || (usToThem === themToUs && v.id < o.id)) continue; // we are in first: they give way
    return { still: false, side: -px * cosY + pz * sinY };
  }
  return null;
}

/** A visiting Cone Van opens its serving hatch and plays its chime every few seconds, then closes up and drives on. */
export function coneErrand(ts: TrafficState, v: Vehicle, d: Driver, dt: number, listenerX: number, listenerZ: number): void {
  let st = ts.coneState.get(d);
  if (!st) {
    st = { open: 0, chimeT: 0 };
    ts.coneState.set(d, st);
  }
  if (d.visiting) {
    st.chimeT -= dt;
    if (st.chimeT <= 0) {
      st.chimeT = 4;
      playConeChimeAt(v.x, v.z, listenerX, listenerZ);
    }
  } else {
    st.chimeT = 0;
  }
  const target = d.visiting ? 1 : 0;
  if (st.open === target) return;
  st.open += Math.max(-dt / 0.4, Math.min(dt / 0.4, target - st.open));
  const flap = v.object.getObjectByName('hatch-flap');
  if (flap) flap.rotation.z = -st.open * (70 * Math.PI / 180);
}

/** Drive one NPC vehicle one frame. */
export function drive(ts: TrafficState, deps: TrafficDeps, v: Vehicle, d: Driver, dt: number, vehicles: Vehicle[], onFoot: boolean, playerX: number, playerZ: number, playerY: number): { recycle: boolean } {
  const fromNode = nodeOf(ts, d.from);
  const toNode = nodeOf(ts, d.to);
  if (!fromNode || !toNode) return { recycle: true };
  if (v.kind === 'cone-van') coneErrand(ts, v, d, dt, playerX, playerZ);

  const dir = segmentDir(fromNode, toNode);
  const right = { x: -dir.z, z: dir.x };
  const len = Math.hypot(toNode.x - fromNode.x, toNode.z - fromNode.z);
  // Along the lane line: t is how far along from its start the vehicle is; the lane ends at len.
  const ax = fromNode.x + right.x * ts.offset;
  const az = fromNode.z + right.z * ts.offset;
  const t = (v.x - ax) * dir.x + (v.z - az) * dir.z;
  const remaining = len - t;

  // ---- Visiting: parked short of the junction until the visit is over, then on to the next errand --------------
  const lastLeg = d.errand !== null && d.errand.step === d.errand.path.length - 1;
  if (d.visiting) {
    d.dwellT -= dt;
    if (d.dwellT <= 0) {
      d.visiting = false;
      const next = freshErrand(ts.errandWorld, v.kind, d.to, d.from);
      d.errand = next;
      d.next = next && next.path.length > 1 ? next.path[1] : null;
      d.watchT = 0;
      d.watchX = v.x;
      d.watchZ = v.z;
    }
    return finish(ts, deps, v, { throttle: v.speed > 0.3 ? -1 : 0, steer: 0, lift: 0 }, dt);
  }
  if (lastLeg && remaining <= PARK_DISTANCE) {
    if (Math.abs(v.speed) < 0.4) {
      d.visiting = true;
      d.dwellT = between(TRAFFIC.dwell) * (v.kind === 'cone-van' ? 2 : 1);
      d.passT = 0;
      d.blockedT = 0;
    }
    return finish(ts, deps, v, { throttle: v.speed > 0 ? -1 : 0, steer: 0, lift: 0 }, dt);
  }

  // ---- Arrived at the end of the segment: on to the next one -------------------------------------------------------
  const endX = toNode.x + right.x * ts.offset;
  const endZ = toNode.z + right.z * ts.offset;
  // Past the corner's apex when the turn is known (the path already runs round it), else at the lane end.
  const past = pastCorner(ts, v, d, fromNode, toNode);
  if (past ?? (Math.hypot(endX - v.x, endZ - v.z) < ARRIVE_DISTANCE || remaining < 0.5)) {
    advance(ts, v, d, toNode);
    if (!nodeOf(ts, d.from) || !nodeOf(ts, d.to)) return { recycle: true };
    return finish(ts, deps, v, { throttle: 0.2, steer: 0, lift: 0 }, dt);
  }

  // ---- Wedged? Back out ---------------------------------------------------------------------------------------------
  if (d.reverseT > 0) {
    d.reverseT -= dt;
    if (d.reverseT <= 0) {
      // Back out done: try again, pulling out wide of whatever was there.
      d.passT = PASS_SECONDS;
      d.passSide = Math.random() < 0.5 ? -1 : 1;
      d.watchT = 0;
      d.watchX = v.x;
      d.watchZ = v.z;
    }
    // Back out gently, and stop backing the moment something is right behind (no reversing into the car behind).
    const bx = -Math.sin(v.yaw);
    const bz = -Math.cos(v.yaw);
    const behind = vehicles.some((o) => {
      if (o === v) return false;
      const rx = o.x - v.x;
      const rz = o.z - v.z;
      const back = rx * bx + rz * bz;
      return back > 0 && back < v.spec.radius + o.spec.radius + 1.5 && Math.abs(-rx * bz + rz * bx) < v.spec.radius + o.spec.radius;
    });
    if (behind) d.reverseT = Math.min(d.reverseT, dt);
    const backThrottle = behind ? (v.speed < -0.3 ? 1 : 0) : v.speed < -REVERSE_SPEED ? 0 : -1;
    return finish(ts, deps, v, { throttle: backThrottle, steer: d.reverseSteer, lift: 0 }, dt);
  }

  // ---- A live cutscene's clear zone ahead: wait at its edge like traffic held at a closed road -------------------------
  if (ts.keepOut && !inKeepOut(ts.keepOut, v.x, v.z)) {
    const ahead = v.spec.radius + 3 + Math.max(0, v.speed) * 0.8;
    if (inKeepOut(ts.keepOut, v.x + Math.sin(v.yaw) * ahead, v.z + Math.cos(v.yaw) * ahead)) {
      d.blockedT = 0;
      d.watchT = 0;
      d.watchX = v.x;
      d.watchZ = v.z;
      return finish(ts, deps, v, { throttle: v.speed > 0.3 ? -1 : 0, steer: 0, lift: 0 }, dt);
    }
  }

  // ---- What is ahead -----------------------------------------------------------------------------------------------
  const passing = d.passT > 0;
  if (passing) d.passT -= dt;
  const blocker = blockerAhead(ts, v, vehicles, onFoot, playerX, playerZ, playerY, passing, d);
  if (blocker) {
    d.blockedT += dt;
    // Stopped behind a blocker past patience: pull out toward the road center to pass.
    if (d.blockedT > d.patience && Math.abs(v.speed) < STILL_SPEED + 1) {
      d.passT = PASS_SECONDS;
      d.passSide = blocker.side >= 0 ? -1 : 1;
      d.blockedT = 0;
    }
  } else {
    d.blockedT = 0;
  }

  // ---- Steering: pure pursuit along the lane path ahead (this lane, round the corner and on), shifted while pulling out ---
  // The path runs on past `to` (L119: the aim point used to stop at the end of the segment, so a car only saw the corner
  // when it got there and swung wide out of it); the corners are where the lane lines meet.
  const corners = lanePath(ts, v, d, fromNode, toNode, dir);
  const shift = d.passT > 0 ? d.passSide * PASS_SHIFT : 0;
  if (shift !== 0) for (const p of corners) { p.x += right.x * shift; p.z += right.z * shift; }
  const minR = minTurnRadius(v);
  const { pts: path, bends } = filletPath(corners, minR);
  const look = clamp(LOOK_MIN + Math.abs(v.speed) * LOOK_PER_SPEED, LOOK_MIN, LOOK_MAX);
  // The path starts up to 15 m behind `from`: look for the car over this whole segment and a little past its end.
  const at = alongPath(path, v.x, v.z, len + SNAP_SCAN);
  const aim = pointAlong(path, at.seg, at.t + look);
  const kappa = pursuitCurvature(v, aim.x, aim.z);
  const steer = steerForCurvature(v, kappa);

  // ---- Speed: cruise on the straight, slow enough at the start of each bend ahead to hold it (npcChassis.ts NPC_DRIVE) ---
  const { cruise } = speedsOf(v.kind);
  let target = Math.min(cruise, speedForCurvature(v, kappa) * 1.15);
  for (const b of bends) {
    const ahead = b.s - at.t;
    if (ahead > BEND_SCAN) break;
    if (ahead + b.len < 0) continue;
    target = Math.min(target, approachSpeed(speedForCurvature(v, 1 / b.r), ahead));
  }
  if (passing) target = Math.min(target, 0.4 * v.spec.maxSpeed);
  // A traffic-hat warden holding this road (trafficDirectors.ts): ease to a stop at the line, then wait for the wave.
  const warden = directorAt(toNode.x, toNode.z);
  const held = warden !== null && directorSpeedCap(warden, nowSeconds(), dir.x, dir.z, remaining) < target;
  if (held) target = directorSpeedCap(warden, nowSeconds(), dir.x, dir.z, remaining);

  let throttle = throttleFor(v, target);
  if (held && target < 0.5) throttle = npcChassisOf(v) ? clamp(-v.speed * STOP_GAIN, -1, 0) : v.speed > 0 ? -1 : 0;
  if (blocker) {
    // On the sim chassis a full brake near a standstill rolls the car backwards, which un-blocks it and it drives on again
    // (a chatter that never trips the wedge logic): brake in proportion to speed there, so it stops dead instead.
    const stop = npcChassisOf(v) ? clamp(-v.speed * STOP_GAIN, -1, 0) : v.speed > 0 ? -1 : 0;
    throttle = blocker.creep ? clamp((CREEP_SPEED - v.speed) * 0.8, -1, 1) : stop;
  }

  // ---- Progress watch: wedged on something? -------------------------------------------------------------------------
  // Waiting briefly behind a blocker is fine, but if blocked too long (> 4.5s) let wedgedT advance so we reverse/re-route.
  if (held || (blocker && !passing && d.blockedT < 4.5)) {
    d.watchT = 0;
    d.watchX = v.x;
    d.watchZ = v.z;
  } else {
    d.watchT += dt;
    if (d.watchT >= TRAFFIC.stuckSeconds) {
      if (Math.hypot(v.x - d.watchX, v.z - d.watchZ) < TRAFFIC.stuckDistance) {
        d.wedgedT += d.watchT;
        d.reverseT = TRAFFIC.reverseSeconds;
        d.reverseSteer = Math.random() < 0.5 ? -0.7 : 0.7;
        // Second failure running: forget the segment and aim for the nearest road again.
        if (d.wedgedT >= 2 * TRAFFIC.stuckSeconds) {
          const fresh = driverFromHere(ts, deps, v);
          if (fresh) {
            fresh.wedgedT = d.wedgedT;
            fresh.reverseT = d.reverseT;
            fresh.reverseSteer = d.reverseSteer;
            ts.drivers.set(v.id, fresh);
            d = fresh;
          }
        }
      } else {
        d.wedgedT = 0;
      }
      d.watchT = 0;
      d.watchX = v.x;
      d.watchZ = v.z;
    }
  }
  if (d.wedgedT >= TRAFFIC.giveUpSeconds && Math.hypot(v.x - playerX, v.z - playerZ) > TRAFFIC.giveUpDistance) {
    return { recycle: true };
  }

  return finish(ts, deps, v, { throttle, steer, lift: 0, exact: true }, dt);
}

/** Step the vehicle with the controls and tick its rider. */
export function finish(ts: TrafficState, deps: TrafficDeps, v: Vehicle, c: NpcCommand, dt: number): { recycle: boolean } {
  stepNpcCar(v, c, dt, deps.world);
  syncVehicleMesh(v, dt);
  if (v.rider) {
    let clock = ts.riderClocks.get(v.id);
    if (!clock) { clock = newAnimClock(v.id); ts.riderClocks.set(v.id, clock); }
    const step = stepAnimClock(clock, dt, animStride(Math.hypot(v.x - ts.focusX, v.z - ts.focusZ)));
    if (step > 0) {
      const s = v.spec.seat;
      ts.seat.position.set(s[0], s[1], s[2]);
      v.rider.update(ts.seat, step);
      poseHands(v.rider, v, 0, step);
      if (step <= dt + 1e-6) {
        let style = ts.riderStyles.get(v.id);
        if (!style) { style = createRideAnimator(); ts.riderStyles.set(v.id, style); }
        ts.rideInfo.kind = v.kind;
        ts.rideInfo.flies = v.spec.flies;
        ts.rideInfo.fixedWing = !!v.spec.fixedWing;
        ts.rideInfo.boat = !!v.spec.boat;
        ts.rideInfo.closed = isClosed(v.spec);
        ts.rideInfo.speedFrac = Math.min(1, Math.abs(v.speed) / Math.max(1, v.spec.maxSpeed));
        ts.rideInfo.seed = v.id;
        ts.rideInfo.speed = v.speed;
        style.update(v.rider, ts.rideInfo, step, false, true);
        settleHands(v.rider, v, 0);
      } else {
        const style = ts.riderStyles.get(v.id);
        if (style?.animator.active) style.cancel(v.rider);
      }
    }
  }
  return { recycle: false };
}
