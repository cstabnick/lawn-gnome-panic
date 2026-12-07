import { flag } from '../core/flags';
import { clamp } from '../core/math';
// NPC-driven mowers on the roads, in two tiers. Every car is a "ghost" in trafficSim.ts: it lives on the road graph out to
// TRAFFIC.simRadius around the player and keeps driving its errand while nobody is near (cheap lane-following, drawn far
// off as an impostor, trafficImpostors.ts). Within TRAFFIC.liveRadius a ghost becomes a real vehicle (physics,
// collisions, a driver model) and drives here. Every driver has an errand (errands.ts: a real place, a route along the road
// graph, a few seconds' visit, then the next place). Live drivers follow their lane with pure pursuit, hold a target speed
// (slower into corners), brake for the player and other vehicles, and never sit stuck: a driver blocked by something that is
// not moving pulls out around it, a wedged driver reverses and re-routes, and one wedged for good is moved somewhere new.
// A car only ever appears, or is moved, where no viewer can see it (trafficSim.ts pickSpot), and a moved car is a new car:
// it comes back repaired.
import * as THREE from 'three';
import { createGnomeModel, type GnomeLook } from '@lawn/gnome';
import { angleDiff } from '../vehicle/collide';
import { MOWER_TINTS, PLACES, TRAFFIC, VEHICLES, biomeAt } from '../config';
import { districtAt } from '../worldBuild/districts';
import { EURO_RIDES, euroZoneAt } from '../vehicle/euroRides';
import { errandReason, freshErrand, nextLeg, placeNodes, type Errand, type ErrandWorld } from './errands';
import { biomeLookFor, gnomeState, randomTownLook } from '../npc/gnomes';
import { clearHands, poseHands, settleHands } from '../vehicle/driverHands';
import { animStride, newAnimClock, stepAnimClock, type AnimClock } from '../npc/animStride';
import { createVehicle, exitPoint, removeVehicle, repairVehicle, seatWorld, setVehicleLook, syncVehicleMesh } from '../vehicle/vehicles';
import {
  approachSpeed, assignNpcChassis, dropNpcChassis, minTurnRadius, npcChassisOf, pursuitCurvature, speedForCurvature, steerForCurvature, stepNpcCar, throttleFor,
  type NpcCommand,
} from '../vehicle/npcChassis';
import { rollCivilianMods } from '../vehicle/civilianMods';
import { heightAt } from '../terrain/terrain';
import { regionAt } from '../worldBuild/levels';
import { REGION_TRAFFIC, regionMixKind } from '../living/trafficMix';
import { nearestRoadNode, roadY } from '../highways/roads';
import { canDrive, onRing, ringById, type Roundabout } from './roundabouts';
import { directorAt, directorSpeedCap, nowSeconds } from './trafficDirectors';
import {
  createGhost, hiddenFromAll, lanePose, laneT, pickSpot, placeGhost, simGraph, stepGhosts, targetPopulation,
  type Ghost, type Obstacle, type Spot, type Viewer,
} from './trafficSim';
import { createTrafficImpostors, type ImpostorPose } from './trafficImpostors';
import type { RoadNode, Traffic, TrafficView, Vehicle, VehicleKind, World } from '../types';
import { inKeepOut, type KeepOutZone } from '../cutscene/liveArea';
import { createRideAnimator, type RideAnimator } from '../anim/rideAuto';
import { isClosed } from '../vehicle/seats';
import { playConeChimeAt } from '../engine/audio';

/** Where a driver is on the road graph and what it is up to. */
interface Driver {
  /** The segment it is driving: from -> to (node ids). `next` is the node after `to`, when known (to slow for the corner). */
  from: number;
  to: number;
  /** The node before `from` (the segment it came down), so the bend it is still finishing stays on its path; null at first. */
  prev: number | null;
  next: number | null;
  errand: Errand | null;
  /** Seconds this driver waits behind a stationary blocker before pulling out (rolled per driver, so standoffs break). */
  patience: number;
  /** Seconds continuously blocked by something ahead. */
  blockedT: number;
  /** While > 0: pulling out around a blocker, shifted `passSide` (-1 left, 1 right) of the lane. */
  passT: number;
  passSide: number;
  /** While > 0: backing out of a jam, nose swinging to `reverseSteer`. */
  reverseT: number;
  reverseSteer: number;
  /** Parked at the destination for `dwellT` more seconds. */
  visiting: boolean;
  dwellT: number;
  /** Progress watch: where it was `watchT` seconds ago, and how long it has been wedged in total. */
  watchT: number;
  watchX: number;
  watchZ: number;
  wedgedT: number;
}

const SPAWN_CLEAR = 12;
/** New cars per frame at most (filling up the population), and moved cars per frame at most. */
const MAX_SPAWNS_PER_FRAME = 3;
const MAX_MOVES_PER_FRAME = 4;
/** Off-screen cars turned into real vehicles per frame at most (building a vehicle and its driver is the costly part). */
const MAX_MATERIALIZE_PER_FRAME = 2;
const MAX_VEHICLES = 40;
/** A driver's head sits this many metres above the seat per metre of vehicle scale (clamped), and bullets hit within DRIVER_HIT_RADIUS. */
const DRIVER_HEAD_HEIGHT_PER_SCALE = 0.75;
const DRIVER_HIT_RADIUS = 0.45;
const CLEANUP_DISTANCE = 60;
/** Nothing further than this can block or cross within the look-ahead (TRAFFIC.stopDistance 5 m, plus YIELD_SECONDS 1.6 s of two cars closing at 30 m/s each). */
const FAR_SKIP = 110;
/** Off-screen cars this close (m, per axis) are looked at as blockers too. */
const GHOST_LOOK = 40;
/** Cars (and the player on foot) more than this far apart in height are on different levels: a deck car ignores the street under it. */
const LEVEL_GAP = 2.5;
const ARRIVE_DISTANCE = 4;
const BRAKE_SIDE = 2.5;
/** A driver this close to the end of its last segment brakes to a stop and starts its visit. */
const PARK_DISTANCE = 14;
/** Pulling out around a blocker: how far off the lane line, and for how long. */
const PASS_SHIFT = 3.0;
const PASS_SECONDS = 3.2;
/** A vehicle slower than this counts as stopped (it will not clear the road by itself soon). */
const STILL_SPEED = 1.5;
/** Keep-out zones (a live-world cutscene): no spawning within this many metres of one. */
const KEEP_OUT_SPAWN_PAD = 14;
/** Pure pursuit: aim at the lane path this far ahead, plus LOOK_PER_SPEED seconds of travel (HB3: was 5-12 m, which cut
 *  corners wide on the chassis). */
const LOOK_MIN = 2.5;
const LOOK_MAX = 8;
const LOOK_PER_SPEED = 0.3;
/** Bends further along the path than this are not planned for yet (m): braking from cruise takes less. */
const BEND_SCAN = 70;
/** A bend's arc cuts inside the lane corner by at most this much (m): its radius follows from the turn. */
const CORNER_CUT = 1.3;
/** Where a car is on its path: the nearest point up to this far past the length of its segment (m). */
const SNAP_SCAN = 25;
/** A lane corner's miter (where two lane lines meet) is kept within this many lane offsets of the node (hairpins). */
const MITER_MAX = 2.5;
/** Giving way to crossing traffic: paths meeting within this many seconds, between cars crossing at ~35 to ~145 degrees. */
const YIELD_SECONDS = 1.6;
/** A wedged driver backs out no faster than this (m/s). */
const REVERSE_SPEED = 3;
/** Edging round a stopped car while pulling out (m/s). */
const CREEP_SPEED = 2.5;
const CROSS_COS = 0.82;
/** Braking behind a blocker on the sim chassis: throttle = -speed * this (so it stops without rolling back). */
const STOP_GAIN = 1.5;
/** Corner speed is the vehicle's turn rate times this radius, never above cruise. */
const CORNER_RADIUS = 4.5;
/** Arcade cars plan to stop with this share of the arcade brake (vehicles.ts: 2 x accel). */
const ARCADE_BRAKE_SHARE = 0.6;
/** Sim-chassis cars: extra braking look-ahead per m/s of speed (seconds). */
const CHASSIS_BRAKE_LOOK = 0.6;
/** The viewer moved farther than this in one frame: a teleport (respawn, taxi, cutscene), refill traffic round the new spot. */
const TELEPORT = 120;
/** Seconds between population recounts (road length near the player changes slowly). */
const RECOUNT_SECONDS = 2;
/** A ghost this far past simRadius is moved somewhere hidden near the player. */
const SIM_SLACK = 1.08;
/** The odd rides (oddRides.ts): only spawned in town, where their crawl does not hold up a highway. */
const ODD_RIDES: readonly VehicleKind[] = ['pot-rod', 'lawn-roller', 'teacup-trundler', 'barrow-buggy'];
const TOWN_HALF = 200;
/** ?traffic=odd (demos): every new car in town is an odd ride. */
const ODD_ONLY = flag('traffic', { doc: 'demo: every new town car is an odd ride (odd) or a European ride (euro)', kind: 'dev' }) === 'odd';
/** ?traffic=euro (demos): every new car is a European ride. */
const EURO_ONLY = flag('traffic', { doc: 'demo: every new town car is an odd ride (odd) or a European ride (euro)', kind: 'dev' }) === 'euro';

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const between = (r: readonly [number, number]): number => r[0] + Math.random() * (r[1] - r[0]);

/** Unit direction from a to b (falls back to +z for a zero-length segment). */
function segmentDir(a: RoadNode, b: RoadNode): { x: number; z: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: 0, z: 1 };
  return { x: dx / len, z: dz / len };
}

/** Hidden from this viewer with room to spare: beyond hideDistance, or at least VIEW_MARGIN outside its view cone (and not close). */
const VIEW_MARGIN = 0.2;
function clearOfView(w: Viewer, x: number, z: number): boolean {
  const d = Math.hypot(x - w.x, z - w.z);
  if (d >= TRAFFIC.hideDistance) return true;
  if (d < TRAFFIC.nearHidden || (w.dirX === 0 && w.dirZ === 0)) return false;
  return ((x - w.x) * w.dirX + (z - w.z) * w.dirZ) / d < Math.cos(TRAFFIC.viewHalfAngle + VIEW_MARGIN);
}

/** Cruise and corner speeds of a vehicle model in traffic. */
function speedsOf(kind: VehicleKind): { cruise: number; corner: number } {
  const spec = VEHICLES[kind];
  const cruise = TRAFFIC.cruise * spec.maxSpeed;
  return { cruise, corner: Math.min(cruise, Math.max(5, spec.turnRate * CORNER_RADIUS)) };
}

interface PathPoint { x: number; z: number }

/**
 * Where the lane lines of a -> b and b -> c meet (the lane offset to the right of each), capped at MITER_MAX offsets from b
 * for a hairpin; without c, the end of a -> b's lane line.
 */
function laneCorner(a: RoadNode, b: RoadNode, c: RoadNode | undefined, off: number): PathPoint {
  const d1 = segmentDir(a, b);
  if (!c || c.id === b.id) return { x: b.x - d1.z * off, z: b.z + d1.x * off };
  const d2 = segmentDir(b, c);
  const rx = -d1.z - d2.z, rz = d1.x + d2.x;
  const k = Math.min(MITER_MAX, 1 / Math.max(1e-3, 1 + d1.x * d2.x + d1.z * d2.z));
  return { x: b.x + rx * off * k, z: b.z + rz * off * k };
}

/** A bend of the planned path: it starts `s` metres along the path and has radius `r`. */
interface Bend { s: number; r: number; len: number }

/**
 * Round each corner of the lane polyline `corners` with an arc (HB3): the radius cuts the corner by at most CORNER_CUT m,
 * keeps each arc within half of its two sides (so a roundabout's chords become one smooth ring), and is never tighter than
 * the car can turn (`minR`). Returns the dense path a driver pursues and where each bend starts and its radius.
 */
function filletPath(corners: readonly PathPoint[], minR: number): { pts: PathPoint[]; bends: Bend[] } {
  const pts: PathPoint[] = [{ ...corners[0] }];
  const bends: Bend[] = [];
  let s = 0;
  let last = corners[0];
  for (let k = 1; k < corners.length - 1; k++) {
    const p0 = corners[k - 1], p1 = corners[k], p2 = corners[k + 1];
    const lenIn = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    const lenOut = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    if (lenIn < 1e-3 || lenOut < 1e-3) continue;
    const ux = (p1.x - p0.x) / lenIn, uz = (p1.z - p0.z) / lenIn;
    const wx = (p2.x - p1.x) / lenOut, wz = (p2.z - p1.z) / lenOut;
    const turn = Math.acos(clamp(ux * wx + uz * wz, -1, 1));
    if (turn < 0.03) continue;
    const half = Math.min(turn, 2.8) / 2;
    const tanH = Math.tan(half);
    const byCut = CORNER_CUT / (1 / Math.cos(half) - 1);
    const bySides = (Math.min(lenIn * (k === 1 ? 1 : 0.5), lenOut * 0.5)) / tanH;
    const r = Math.max(minR, Math.min(byCut, bySides, 60));
    const tan = r * tanH;
    // Arc from p1 - u * tan to p1 + w * tan round the centre on the inside of the turn.
    const sx = p1.x - ux * tan, sz = p1.z - uz * tan;
    const cross = ux * wz - uz * wx;
    const side = cross > 0 ? 1 : -1; // centre to the left (+) of u in the x/z plane, by the turn's sense
    const cx = sx - uz * r * side, cz = sz + ux * r * side;
    s += Math.hypot(sx - last.x, sz - last.z);
    bends.push({ s, r, len: r * turn });
    pts.push({ x: sx, z: sz });
    const a0 = Math.atan2(sz - cz, sx - cx);
    const steps = Math.max(2, Math.ceil(turn / 0.25));
    for (let i = 1; i <= steps; i++) {
      const a = a0 + side * turn * (i / steps);
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
    s += r * turn;
    last = pts[pts.length - 1];
  }
  pts.push({ ...corners[corners.length - 1] });
  return { pts, bends };
}

/** A turn sharper than this (radians) is a U-turn (a dead end, a turn back): its path crosses over at the node. */
const UTURN = 2.4;

/**
 * The lane path's points at node b between a -> b and b -> c: where the lane lines meet, or for a U-turn the end of the
 * one lane and the start of the other (the path crosses over between them, a half circle round the node).
 */
function laneCorners(a: RoadNode, b: RoadNode, c: RoadNode | undefined, off: number): PathPoint[] {
  if (c && a.id !== b.id && c.id !== b.id) {
    const d1 = segmentDir(a, b);
    const d2 = segmentDir(b, c);
    if (d1.x * d2.x + d1.z * d2.z < Math.cos(UTURN)) {
      return [{ x: b.x - d1.z * off, z: b.z + d1.x * off }, { x: b.x - d2.z * off, z: b.z + d2.x * off }];
    }
  }
  return [laneCorner(a, b, c, off)];
}

/** Nearest point of a polyline to (x, z), over its segments that start within SNAP_SCAN metres: which segment, and the distance along the path to it. */
function alongPath(path: readonly PathPoint[], x: number, z: number, scan: number): { seg: number; t: number } {
  let best = { seg: 0, t: 0 };
  let bestD = Infinity;
  let start = 0;
  for (let i = 0; i < path.length - 1 && start < scan; i++) {
    const a = path[i], b = path[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const u = len > 1e-6 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / (len * len), 0, 1) : 0;
    const d = Math.hypot(a.x + dx * u - x, a.z + dz * u - z);
    if (d < bestD - 1e-6) { bestD = d; best = { seg: i, t: start + u * len }; }
    start += len;
  }
  return best;
}

/** The point `s` metres along the polyline from its start (on past the last point along the last segment). */
function pointAlong(path: readonly PathPoint[], _seg: number, s: number): PathPoint {
  let left = Math.max(0, s);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === path.length - 2) {
      const u = len > 1e-6 ? left / len : 0;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
    }
    left -= len;
  }
  return { ...path[path.length - 1] };
}

/** What is in the way ahead of a driver: the nearest thing in its lane within braking range. */
/** `creep`: a stopped thing still ahead while pulling out round it, not close yet: edge on slowly while steering wide. */
interface Blocker { still: boolean; side: number; creep?: boolean }

export function createTraffic(scene: THREE.Scene, world: World, onToast?: (text: string) => void): Traffic {
  const drivers = new Map<number, Driver>();
  /** Per NPC rider: the clock that paces its pose by distance from the player (animStride.ts). */
  const riderClocks = new Map<number, AnimClock>();
  /** Each NPC driver's personality (anim/rideAuto.ts), posed only near the player (stride 1). */
  const riderStyles = new Map<number, RideAnimator>();
  const rideInfo = { kind: '', flies: false, fixedWing: false, boat: false, closed: false, seat: 0, speedFrac: 0, seed: 0, speed: 0 };
  /** The viewer's position this frame (set by update), for pacing rider poses. */
  let focusX = 0;
  let focusZ = 0;
  /** The vehicles list handed to update (for driverAt). */
  let liveVehicles: Vehicle[] = [];
  const nodeIndex = new Map<number, RoadNode>();
  for (const n of world.roads.nodes) nodeIndex.set(n.id, n);
  const errandWorld: ErrandWorld = { nodes: world.roads.nodes, placeNode: placeNodes(world.roads.nodes) };
  const seat = gnomeState(0, 0, 0, 0, 0, true);
  const offset = world.roads.laneOffset;
  const graph = simGraph(world.roads.nodes, offset);
  const impostors = createTrafficImpostors(scene);
  const impostorPoses: ImpostorPose[] = [];
  /** Every ambient car, near or far, and the real vehicle of each one that has been near (kept while it is far). */
  const ghosts: Ghost[] = [];
  const vehicleOf = new Map<number, Vehicle>();
  const ghostOf = new Map<number, Ghost>();
  let rivalryCooldown = 0;
  /** A live-world cutscene's clear zones (setKeepOut), and whether the ones inside still have to be moved out. */
  let keepOut: KeepOutZone[] | null = null;
  let purge = false;
  /** Where the viewer was last frame (null before the first update), the population to keep, and when to recount it. */
  let lastView: { x: number; z: number } | null = null;
  let target = 0;
  let recountT = 0;

  const nodeOf = (id: number): RoadNode | undefined => nodeIndex.get(id);

  /** A fresh driver on the segment from -> to, with an errand that starts at `to`. */
  function newDriver(v: Vehicle, from: number, to: number): Driver {
    const errand = freshErrand(errandWorld, v.kind, to, from);
    return driverFor(v, from, to, errand, errand && errand.path.length > 1 ? errand.path[1] : null);
  }

  function driverFor(v: Vehicle, from: number, to: number, errand: Errand | null, next: number | null): Driver {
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
  function driverFromHere(v: Vehicle): Driver | null {
    const best = nearestRoadNode(world.roads.nodes, v.x, v.z, v.y);
    if (!best) return null;
    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    // Ahead of the vehicle already? Drive to it from the neighbour behind; else leave it along the best-facing link.
    const ahead = (best.x - v.x) * fx + (best.z - v.z) * fz > 2;
    let pickId = best.links[0];
    let pickDot = -Infinity;
    for (const l of best.links) {
      const m = nodeOf(l);
      if (!m) continue;
      // One-way ring links (roundabouts.ts): drive m -> best when best is ahead, best -> m otherwise.
      if (ahead ? !canDrive(m, best.id) : !canDrive(best, l)) continue;
      const d = segmentDir(best, m);
      const dot = ahead ? -(d.x * fx + d.z * fz) : d.x * fx + d.z * fz;
      if (dot > pickDot) { pickDot = dot; pickId = l; }
    }
    return ahead ? newDriver(v, pickId, best.id) : newDriver(v, best.id, pickId);
  }

  /**
   * The nodes a driver will drive through after `to`: d.next and on along its errand. A driver with no errand picks its next
   * turn now (a link other than the one it came down, back only at a dead end) instead of on arrival, so it can slow for it.
   */
  function nodesAhead(d: Driver, toNode: RoadNode): RoadNode[] {
    if (d.next === null && !d.errand) {
      const options = toNode.links.filter((l) => l !== d.from && canDrive(toNode, l) && nodeOf(l));
      d.next = options.length > 0 ? options[Math.floor(Math.random() * options.length)] : d.from;
    }
    const out: RoadNode[] = [];
    const n1 = d.next !== null ? nodeOf(d.next) : undefined;
    if (!n1) return out;
    out.push(n1);
    const e = d.errand;
    if (e) {
      for (let i = e.step + 2; i < e.path.length && out.length < 3; i++) {
        const n = nodeOf(e.path[i]);
        if (!n) break;
        out.push(n);
      }
    }
    return out;
  }

  /** The lane path ahead of a driver: the start of its lane line, the lane corners at `to` and the nodes after it, then on straight. */
  function lanePath(v: Vehicle, d: Driver, fromNode: RoadNode, toNode: RoadNode, dir: { x: number; z: number }): PathPoint[] {
    void v;
    const prevNode = d.prev !== null ? nodeOf(d.prev) : undefined;
    const nodes = [fromNode, toNode, ...nodesAhead(d, toNode)];
    // Starts a little behind `from` on the lane it came down (so the bend it is finishing stays on the path), or on this
    // lane's line behind `from` for a car with no history.
    const path: PathPoint[] = [];
    if (prevNode && prevNode.id !== fromNode.id) {
      const cs = laneCorners(prevNode, fromNode, toNode, offset);
      const back = segmentDir(prevNode, fromNode);
      const k = Math.min(15, Math.hypot(fromNode.x - prevNode.x, fromNode.z - prevNode.z));
      path.push({ x: cs[0].x - back.x * k, z: cs[0].z - back.z * k }, ...cs);
    } else {
      path.push({ x: fromNode.x - dir.z * offset - dir.x * 10, z: fromNode.z + dir.x * offset - dir.z * 10 });
    }
    for (let i = 1; i < nodes.length; i++) path.push(...laneCorners(nodes[i - 1], nodes[i], nodes[i + 1], offset));
    const a = nodes[nodes.length - 2], b = nodes[nodes.length - 1];
    const end = segmentDir(a, b);
    const last = path[path.length - 1];
    path.push({ x: last.x + end.x * 40, z: last.z + end.z * 40 });
    return path;
  }

  /** The driver is past the apex of the corner at `to` (the lane corner, along the bisector of the two directions). */
  function pastCorner(v: Vehicle, d: Driver, fromNode: RoadNode, toNode: RoadNode): boolean | null {
    const nextNode = d.next !== null ? nodeOf(d.next) : undefined;
    if (!nextNode || nextNode.id === toNode.id) return null;
    const d1 = segmentDir(fromNode, toNode);
    const d2 = segmentDir(toNode, nextNode);
    // A U-turn: past once it has crossed over to the other lane's side of the node.
    if (d1.x * d2.x + d1.z * d2.z < Math.cos(UTURN)) return (v.x - toNode.x) * -d1.z + (v.z - toNode.z) * d1.x < 0;
    const c = laneCorner(fromNode, toNode, nextNode, offset);
    return (v.x - c.x) * (d1.x + d2.x) + (v.z - c.z) * (d1.z + d2.z) >= 0;
  }

  /** The driver reached node `arrive` (the end of its segment): the next segment, along its errand when it has one. */
  function advance(v: Vehicle, d: Driver, arrive: RoadNode): void {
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
    const leg = nextLeg(errandWorld, v.kind, d.errand, arrive.id, came);
    d.errand = leg.errand;
    d.to = leg.to;
    d.next = leg.next;
  }

  /** The roundabout a driver is driving round (its segment runs between two nodes of the same ring), or null. */
  function ringOf(d: Driver): Roundabout | null {
    const a = nodeOf(d.from), b = nodeOf(d.to);
    if (!a?.ring || a.ring !== b?.ring) return null;
    return ringById(a.ring);
  }

  /** The roundabout a driver is about to drive onto (its segment ends on a ring it is not on, within 18 m), or null. */
  function enteringRing(v: Vehicle, d: Driver): Roundabout | null {
    const a = nodeOf(d.from), b = nodeOf(d.to);
    if (!b?.ring || a?.ring === b.ring) return null;
    if (Math.hypot(b.x - v.x, b.z - v.z) > 18) return null;
    return ringById(b.ring);
  }

  /** The nearest thing ahead in the lane that a driver must brake for, or null. `passing` ignores stopped vehicles. */
  function blockerAhead(v: Vehicle, vehicles: Vehicle[], onFoot: boolean, playerX: number, playerZ: number, playerY: number, passing: boolean, d?: Driver): Blocker | null {
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    // Roundabouts (roundabouts.ts): the ring this car is about to enter, and the ring it is already on.
    const entering = d ? enteringRing(v, d) : null;
    const ringOn = d ? ringOf(d) : null;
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
    for (const g of ghosts) {
      if (g.live || Math.abs(g.x - v.x) > GHOST_LOOK || Math.abs(g.z - v.z) > GHOST_LOOK) continue;
      const a = nodeOf(g.from), b = nodeOf(g.to);
      if (a && b && Math.abs(roadY(a, b, g.x, g.z) - v.y) > LEVEL_GAP) continue;
      const along = g.speed * (Math.sin(g.yaw) * sinY + Math.cos(g.yaw) * cosY);
      consider(g.x, g.z, VEHICLES[g.kind].radius, along, g.speed < STILL_SPEED);
    }
    if (best) return best;
    // About to enter a roundabout: give way to any car already on the ring coming round toward the entry.
    if (entering) {
      const to = nodeOf(d!.to)!;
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
  const coneState = new WeakMap<Driver, { open: number; chimeT: number }>();
  function coneErrand(v: Vehicle, d: Driver, dt: number, listenerX: number, listenerZ: number): void {
    let st = coneState.get(d);
    if (!st) {
      st = { open: 0, chimeT: 0 };
      coneState.set(d, st);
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
  function drive(v: Vehicle, d: Driver, dt: number, vehicles: Vehicle[], onFoot: boolean, playerX: number, playerZ: number, playerY: number): { recycle: boolean } {
    const fromNode = nodeOf(d.from);
    const toNode = nodeOf(d.to);
    if (!fromNode || !toNode) return { recycle: true };
    if (v.kind === 'cone-van') coneErrand(v, d, dt, playerX, playerZ);

    const dir = segmentDir(fromNode, toNode);
    const right = { x: -dir.z, z: dir.x };
    const len = Math.hypot(toNode.x - fromNode.x, toNode.z - fromNode.z);
    // Along the lane line: t is how far along from its start the vehicle is; the lane ends at len.
    const ax = fromNode.x + right.x * offset;
    const az = fromNode.z + right.z * offset;
    const t = (v.x - ax) * dir.x + (v.z - az) * dir.z;
    const remaining = len - t;

    // ---- Visiting: parked short of the junction until the visit is over, then on to the next errand --------------
    const lastLeg = d.errand !== null && d.errand.step === d.errand.path.length - 1;
    if (d.visiting) {
      d.dwellT -= dt;
      if (d.dwellT <= 0) {
        d.visiting = false;
        const next = freshErrand(errandWorld, v.kind, d.to, d.from);
        d.errand = next;
        d.next = next && next.path.length > 1 ? next.path[1] : null;
        d.watchT = 0;
        d.watchX = v.x;
        d.watchZ = v.z;
      }
      return finish(v, { throttle: v.speed > 0.3 ? -1 : 0, steer: 0, lift: 0 }, dt);
    }
    if (lastLeg && remaining <= PARK_DISTANCE) {
      if (Math.abs(v.speed) < 0.4) {
        d.visiting = true;
        d.dwellT = between(TRAFFIC.dwell) * (v.kind === 'cone-van' ? 2 : 1);
        d.passT = 0;
        d.blockedT = 0;
      }
      return finish(v, { throttle: v.speed > 0 ? -1 : 0, steer: 0, lift: 0 }, dt);
    }

    // ---- Arrived at the end of the segment: on to the next one -------------------------------------------------------
    const endX = toNode.x + right.x * offset;
    const endZ = toNode.z + right.z * offset;
    // Past the corner's apex when the turn is known (the path already runs round it), else at the lane end.
    const past = pastCorner(v, d, fromNode, toNode);
    if (past ?? (Math.hypot(endX - v.x, endZ - v.z) < ARRIVE_DISTANCE || remaining < 0.5)) {
      advance(v, d, toNode);
      if (!nodeOf(d.from) || !nodeOf(d.to)) return { recycle: true };
      return finish(v, { throttle: 0.2, steer: 0, lift: 0 }, dt);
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
      return finish(v, { throttle: backThrottle, steer: d.reverseSteer, lift: 0 }, dt);
    }

    // ---- A live cutscene's clear zone ahead: wait at its edge like traffic held at a closed road -------------------------
    if (keepOut && !inKeepOut(keepOut, v.x, v.z)) {
      const ahead = v.spec.radius + 3 + Math.max(0, v.speed) * 0.8;
      if (inKeepOut(keepOut, v.x + Math.sin(v.yaw) * ahead, v.z + Math.cos(v.yaw) * ahead)) {
        d.blockedT = 0;
        d.watchT = 0;
        d.watchX = v.x;
        d.watchZ = v.z;
        return finish(v, { throttle: v.speed > 0.3 ? -1 : 0, steer: 0, lift: 0 }, dt);
      }
    }

    // ---- What is ahead -----------------------------------------------------------------------------------------------
    const passing = d.passT > 0;
    if (passing) d.passT -= dt;
    const blocker = blockerAhead(v, vehicles, onFoot, playerX, playerZ, playerY, passing, d);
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
    const corners = lanePath(v, d, fromNode, toNode, dir);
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
            const fresh = driverFromHere(v);
            if (fresh) {
              fresh.wedgedT = d.wedgedT;
              fresh.reverseT = d.reverseT;
              fresh.reverseSteer = d.reverseSteer;
              drivers.set(v.id, fresh);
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

    return finish(v, { throttle, steer, lift: 0, exact: true }, dt);
  }

  /** Step the vehicle with the controls and tick its rider. */
  function finish(v: Vehicle, c: NpcCommand, dt: number): { recycle: boolean } {
    stepNpcCar(v, c, dt, world);
    syncVehicleMesh(v, dt);
    if (v.rider) {
      let clock = riderClocks.get(v.id);
      if (!clock) { clock = newAnimClock(v.id); riderClocks.set(v.id, clock); }
      const step = stepAnimClock(clock, dt, animStride(Math.hypot(v.x - focusX, v.z - focusZ)));
      if (step > 0) {
        const s = v.spec.seat;
        seat.position.set(s[0], s[1], s[2]);
        v.rider.update(seat, step);
        poseHands(v.rider, v, 0, step);
        if (step <= dt + 1e-6) {
          let style = riderStyles.get(v.id);
          if (!style) { style = createRideAnimator(); riderStyles.set(v.id, style); }
          rideInfo.kind = v.kind;
          rideInfo.flies = v.spec.flies;
          rideInfo.fixedWing = !!v.spec.fixedWing;
          rideInfo.boat = !!v.spec.boat;
          rideInfo.closed = isClosed(v.spec);
          rideInfo.speedFrac = Math.min(1, Math.abs(v.speed) / Math.max(1, v.spec.maxSpeed));
          rideInfo.seed = v.id;
          rideInfo.speed = v.speed;
          style.update(v.rider, rideInfo, step, false, true);
          settleHands(v.rider, v, 0);
        } else {
          const style = riderStyles.get(v.id);
          if (style?.animator.active) style.cancel(v.rider);
        }
      }
    }
    return { recycle: false };
  }

  // ---- Ghosts: the wide-area population ------------------------------------------------------------------------------

  /** Which model a new car at (x, z) is: the district and biome mix, at most one Snail-Coach, odd rides now and then in town. */
  function pickKind(x: number, z: number): VehicleKind {
    const hasBus = ghosts.some((g) => g.kind === 'snail-coach');
    if (!hasBus && Math.random() < 0.14) return 'snail-coach';
    // European rides (euroRides.ts): mostly them inside the European zone, now and then in town; ?traffic=euro for demos.
    if (EURO_ONLY || (euroZoneAt(x, z) && Math.random() < TRAFFIC.euroZoneChance)) return pick(EURO_RIDES);
    if (Math.abs(x) < TOWN_HALF && Math.abs(z) < TOWN_HALF && Math.random() < TRAFFIC.euroTownChance) return pick(EURO_RIDES);
    const region = regionAt(x, z);
    const mixed = REGION_TRAFFIC[region] ? regionMixKind(region, Math.random(), Math.random()) : null;
    if (mixed) return mixed;
    const odd = ODD_ONLY ? 1 : TRAFFIC.oddRideChance;
    if (Math.abs(x) < TOWN_HALF && Math.abs(z) < TOWN_HALF && Math.random() < odd) return pick(ODD_RIDES);
    const dist = districtAt(x, z);
    const biome = typeof world.biomeAt === 'function' ? world.biomeAt(x, z) : biomeAt(x, z);
    if (dist === 'patio-heights' || dist === 'greenhouse') {
      const r = Math.random();
      return r < 0.25 ? 'lowrider' : r < 0.6 ? 'zero-turn' : pick(TRAFFIC.kinds);
    }
    if (biome === 'farmland') {
      const r = Math.random();
      return r < 0.2 ? 'combine' : r < 0.45 ? 'mulch-spreader' : pick(TRAFFIC.kinds);
    }
    if (dist === 'industrial') return Math.random() < 0.25 ? 'mulch-spreader' : pick(TRAFFIC.kinds);
    return pick(TRAFFIC.kinds);
  }

  /** Points new cars keep clear of: every car, near or far. */
  function occupied(vehicles: Vehicle[]): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (const g of ghosts) if (!g.live) out.push(g);
    for (const v of vehicles) out.push(v);
    return out;
  }

  /** A road spot for a new or moved car: hidden from every viewer unless `anywhere` (behind a fade), clear of other cars. */
  function spotFor(px: number, pz: number, viewers: Viewer[], avoid: { x: number; z: number }[], anywhere: boolean): Spot | null {
    for (let i = 0; i < 2; i++) {
      const spot = pickSpot(graph, {
        x: px, z: pz,
        minDist: anywhere ? 25 : TRAFFIC.nearHidden, maxDist: TRAFFIC.simRadius,
        viewers: anywhere ? [] : viewers, avoid, clear: SPAWN_CLEAR,
      });
      if (!spot || inKeepOut(keepOut, spot.x, spot.z, KEEP_OUT_SPAWN_PAD)) continue;
      // A margin past the edge of view: the car drives on (and the camera turns) the moment it is placed.
      if (!anywhere && !viewers.every((w) => clearOfView(w, spot.x, spot.z))) continue;
      return spot;
    }
    return null;
  }

  /** A ghost starts over somewhere else: a new car, so its vehicle (if it has one) comes back repaired. */
  function respawn(g: Ghost, spot: Spot): void {
    placeGhost(graph, g, spot);
    const v = vehicleOf.get(g.id);
    if (v) {
      repairVehicle(v);
      v.knock = undefined;
    }
  }

  /** Bring a ghost near the player to life as a real vehicle (made the first time, reused after). */
  function materialize(g: Ghost, vehicles: Vehicle[]): void {
    let v = vehicleOf.get(g.id);
    if (!v) {
      v = createVehicle(scene, g.kind, g.x, g.z, g.yaw, g.tint);
      const look = typeof biomeLookFor === 'function' ? biomeLookFor(g.x, g.z) : randomTownLook();
      const m = createGnomeModel(look);
      v.object.add(m.object);
      v.rider = m;
      v.riderLook = look;
      const mods = rollCivilianMods(g.id, g.kind);
      if (mods && v.look) setVehicleLook(v, { ...v.look, ...mods });
      vehicleOf.set(g.id, v);
      ghostOf.set(v.id, g);
    } else {
      scene.add(v.object);
    }
    v.driver = 'npc';
    // A car coming back from off-screen starts on the arcade step at the ghost's pose: a chassis kept from when it was last
    // near still held its old heading and velocity, so it popped back facing the way it went before and drove a loop (HB3).
    dropNpcChassis(v);
    v.x = g.x;
    v.z = g.z;
    const a = nodeOf(g.from), b = nodeOf(g.to);
    v.y = a && b ? roadY(a, b, g.x, g.z) : heightAt(g.x, g.z);
    v.yaw = g.yaw;
    v.speed = g.speed;
    v.vy = 0;
    v.slideX = 0;
    v.slideZ = 0;
    v.knock = undefined;
    syncVehicleMesh(v, 0);
    vehicles.push(v);
    const d = driverFor(v, g.from, g.to, g.errand, g.next);
    if (g.dwellT > 0) { d.visiting = true; d.dwellT = g.dwellT; }
    drivers.set(v.id, d);
    g.live = true;
  }

  /** A live car left the near ring: back to a ghost where its driver is on the road, vehicle kept off-scene for later. */
  function dematerialize(g: Ghost, v: Vehicle, vehicles: Vehicle[]): void {
    const d = drivers.get(v.id);
    if (d) {
      g.from = d.from;
      g.to = d.to;
      g.next = d.next;
      g.errand = d.errand;
      g.dwellT = d.visiting ? Math.max(0, d.dwellT) : 0;
    }
    g.t = laneT(graph, g.from, g.to, v.x, v.z);
    g.speed = Math.max(0, v.speed);
    const p = lanePose(graph, g.from, g.to, g.t);
    g.x = p.x; g.z = p.z; g.yaw = p.yaw;
    g.rx = v.x; g.rz = v.z; g.ryaw = v.yaw;
    g.live = false;
    dropNpcChassis(v);
    drivers.delete(v.id);
    const i = vehicles.indexOf(v);
    if (i >= 0) vehicles.splice(i, 1);
    scene.remove(v.object);
  }

  /** Forget a ghost for good (its vehicle was stolen, wrecked, taken by a quest, or it is surplus). */
  function dropGhost(g: Ghost, disposeVehicle: boolean): void {
    const i = ghosts.indexOf(g);
    if (i >= 0) ghosts.splice(i, 1);
    const v = vehicleOf.get(g.id);
    vehicleOf.delete(g.id);
    if (v) {
      ghostOf.delete(v.id);
      if (disposeVehicle) removeVehicle(scene, v);
    }
  }

  /** Take over an NPC road vehicle that is not a ghost (a convoy car that drove off): it becomes part of the population. */
  function adopt(v: Vehicle, d: Driver): Ghost {
    const { cruise, corner } = speedsOf(v.kind);
    const t = laneT(graph, d.from, d.to, v.x, v.z);
    const p = lanePose(graph, d.from, d.to, t);
    const g = createGhost(graph, { from: d.from, to: d.to, t, x: p.x, z: p.z, yaw: p.yaw }, v.kind, v.tint, cruise, corner);
    g.errand = d.errand;
    g.next = d.next;
    g.live = true;
    ghosts.push(g);
    vehicleOf.set(g.id, v);
    ghostOf.set(v.id, g);
    return g;
  }

  /** One frame of the wide-area population: counts, spawns, hidden moves, off-screen driving, and live <-> ghost swaps. */
  function updateGhosts(dt: number, vehicles: Vehicle[], px: number, pz: number, viewers: Viewer[]): void {
    const view = viewers[0];
    const teleported = lastView === null || Math.hypot(view.x - lastView.x, view.z - lastView.z) > TELEPORT;
    lastView = { x: view.x, z: view.z };

    // Release ghosts whose vehicle is no longer an ambient NPC: stolen, ejected, wrecked, taken by a quest, removed.
    const inWorld = new Set(vehicles);
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      if (!g.live) continue;
      const v = vehicleOf.get(g.id);
      if (!v || !inWorld.has(v) || v.driver !== 'npc' || v.questOwned || v.exploded) dropGhost(g, false);
    }

    // How many cars to keep round here (more in town, fewer out on the highways).
    recountT -= dt;
    if (recountT <= 0 || teleported) {
      recountT = RECOUNT_SECONDS;
      target = targetPopulation(graph, px, pz);
    }

    // Moved far (a teleport) or just started: start over round the new spot, anywhere (the screen is faded or just loaded).
    let moves = 0;
    let avoid = occupied(vehicles);
    for (const g of ghosts) {
      if (g.live) continue;
      const d = Math.hypot(g.x - px, g.z - pz);
      if (!teleported && d <= TRAFFIC.simRadius * SIM_SLACK) continue;
      if (!teleported && moves >= MAX_MOVES_PER_FRAME) break;
      const spot = spotFor(px, pz, viewers, avoid, teleported);
      if (!spot) continue;
      respawn(g, spot);
      avoid.push(spot);
      moves++;
    }

    // Fill up to the population (all at once on a teleport), or let a surplus car go where nobody sees it.
    const perFrame = teleported ? TRAFFIC.maxCars : MAX_SPAWNS_PER_FRAME;
    for (let s = 0; s < perFrame && ghosts.length < target; s++) {
      const spot = spotFor(px, pz, viewers, avoid, teleported);
      if (!spot) break;
      const kind = pickKind(spot.x, spot.z);
      const { cruise, corner } = speedsOf(kind);
      ghosts.push(createGhost(graph, spot, kind, pick(MOWER_TINTS), cruise, corner));
      avoid.push(spot);
    }
    if (ghosts.length > target + 4) {
      let far: Ghost | null = null;
      let farD = -1;
      for (const g of ghosts) {
        if (g.live || !hiddenFromAll(viewers, g.rx, g.rz)) continue;
        const d = Math.hypot(g.x - px, g.z - pz);
        if (d > farD) { farD = d; far = g; }
      }
      if (far) dropGhost(far, true);
    }

    // Live ghosts follow their vehicle (so off-screen cars queue behind them); then the off-screen ones drive.
    for (const g of ghosts) {
      if (!g.live) continue;
      const v = vehicleOf.get(g.id)!;
      const d = drivers.get(v.id);
      if (d) { g.from = d.from; g.to = d.to; g.t = laneT(graph, d.from, d.to, v.x, v.z); }
      g.x = v.x; g.z = v.z; g.yaw = v.yaw; g.speed = Math.max(0, v.speed);
    }
    // Real cars with no NPC driver (the player's, parked or abandoned ones) are solid to the off-screen cars: they queue behind them.
    const obstacles: Obstacle[] = [];
    for (const v of vehicles) {
      if (v.driver === 'npc' || v.spec.flies || v.spec.boat || v.exploded) continue;
      obstacles.push({ x: v.x, z: v.z, radius: v.spec.radius });
    }
    stepGhosts(ghosts, dt, graph, Math.random, obstacles);

    // Live <-> ghost: far live cars go back to ghosts; the nearest ghosts in the ring come to life (up to maxLive).
    for (const g of ghosts) {
      if (!g.live) continue;
      const v = vehicleOf.get(g.id)!;
      if (Math.hypot(v.x - px, v.z - pz) <= TRAFFIC.liveRadiusOut) continue;
      // Not while it touches another car (the player's parked one): as a ghost it would sit inside it.
      if (vehicles.some((o) => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < v.spec.radius + o.spec.radius)) continue;
      dematerialize(g, v, vehicles);
    }
    let live = 0;
    for (const g of ghosts) if (g.live) live++;
    if (live < TRAFFIC.maxLive) {
      const near = ghosts
        .filter((g) => !g.live && Math.hypot(g.x - px, g.z - pz) < TRAFFIC.liveRadius && !inKeepOut(keepOut, g.x, g.z, 3))
        .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
      let made = 0;
      for (const g of near) {
        if (live >= TRAFFIC.maxLive || (made >= MAX_MATERIALIZE_PER_FRAME && !teleported)) break;
        const r = VEHICLES[g.kind].radius;
        // Not on top of another vehicle (it waits as an impostor a moment longer).
        if (vehicles.some((o) => Math.hypot(o.x - g.x, o.z - g.z) < r + o.spec.radius + 0.5)) continue;
        materialize(g, vehicles);
        made++;
        live++;
      }
    }

    // Far cars as impostors (smoothed pose: they ease round corners).
    impostorPoses.length = 0;
    for (const g of ghosts) {
      if (g.live || Math.hypot(g.rx - view.x, g.rz - view.z) > TRAFFIC.hideDistance + 40) continue;
      const a = nodeOf(g.from), b = nodeOf(g.to);
      impostorPoses.push({ kind: g.kind, tint: g.tint, x: g.rx, y: a && b ? roadY(a, b, g.rx, g.rz) : heightAt(g.rx, g.rz), z: g.rz, yaw: g.ryaw });
    }
    impostors.update(impostorPoses);
    avoid = [];
  }

  /** Takes the NPC driver out of v: the rider model goes, the car leaves the population. A crack leaves the car rolling; an eject stops it dead. */
  function detachDriver(v: Vehicle, cracked: boolean): { x: number; z: number; look: GnomeLook; reason: string | null } | null {
    if (v.driver !== 'npc' || !v.rider || !v.riderLook) return null;
    const look = v.riderLook;
    const reason = errandReason(drivers.get(v.id)?.errand);
    const at = cracked ? seatWorld(v, new THREE.Vector3(), 0) : exitPoint(v);
    clearHands(v.rider);
    v.object.remove(v.rider.object);
    v.rider = null;
    v.riderLook = null;
    v.driver = 'none';
    if (!cracked) v.speed = 0;
    drivers.delete(v.id);
    // The car is the player's business now: it leaves the population (a new car takes its place out of sight).
    const g = ghostOf.get(v.id);
    if (g) dropGhost(g, false);
    return { x: at.x, z: at.z, look, reason };
  }

  return {
    update(dtIn: number, vehicles: Vehicle[], _world: World, playerX: number, playerZ: number, view?: TrafficView) {
      // A negative step (a stale first frame) would brake cars up to silly speeds: never step backwards.
      const dt = Math.max(0, dtIn);
      focusX = playerX;
      focusZ = playerZ;
      liveVehicles = vehicles;
      assignNpcChassis(vehicles, playerX, playerZ);
      const viewers: Viewer[] = [view ?? { x: playerX, z: playerZ, dirX: 0, dirZ: 0 }];

      // Forget drivers of vehicles that no longer have an NPC driver.
      const npcIds = new Set<number>();
      for (const v of vehicles) if (v.driver === 'npc' && !v.questOwned) npcIds.add(v.id);
      for (const id of drivers.keys()) if (!npcIds.has(id)) drivers.delete(id);
      for (const id of riderClocks.keys()) if (!npcIds.has(id)) riderClocks.delete(id);
      for (const id of riderStyles.keys()) if (!npcIds.has(id)) riderStyles.delete(id);

      // A live cutscene just started (behind its fade-in): move every car out of its clear zones.
      if (purge) {
        purge = false;
        const avoid = occupied(vehicles);
        for (const v of vehicles.slice()) {
          if (v.driver !== 'npc' || v.questOwned || !inKeepOut(keepOut, v.x, v.z, 3)) continue;
          let g = ghostOf.get(v.id);
          const d = drivers.get(v.id);
          if (!g && d && !v.spec.boat && !v.spec.flies) g = adopt(v, d);
          if (!g) continue;
          dematerialize(g, v, vehicles);
          const spot = spotFor(playerX, playerZ, viewers, avoid, true);
          if (spot) respawn(g, spot);
        }
        for (const g of ghosts) {
          if (g.live || !inKeepOut(keepOut, g.x, g.z, 3)) continue;
          const spot = spotFor(playerX, playerZ, viewers, avoid, true);
          if (spot) respawn(g, spot);
        }
      }

      updateGhosts(dt, vehicles, playerX, playerZ, viewers);

      // Buck-Iron vs. Razor-Back rivalry honk when a Ride-On and Zero-Turn pass close to each other near the player.
      rivalryCooldown = Math.max(0, rivalryCooldown - dt);
      if (onToast && rivalryCooldown <= 0) {
        outer: for (let i = 0; i < vehicles.length; i++) {
          const a = vehicles[i];
          if (a.kind !== 'ride-on' || a.driver !== 'npc') continue;
          if (Math.hypot(a.x - playerX, a.z - playerZ) > 45) continue;
          for (let j = 0; j < vehicles.length; j++) {
            const b = vehicles[j];
            if (b.kind !== 'zero-turn' || b.driver !== 'npc') continue;
            if (Math.hypot(a.x - b.x, a.z - b.z) <= 8) {
              rivalryCooldown = 20;
              onToast(
                Math.random() < 0.5
                  ? 'Buck-Iron driver: "Over-caffeinated blender!"'
                  : 'Razor-Back driver: "Out of the lane, grandpa tractor!"',
              );
              break outer;
            }
          }
        }
      }

      // Drive every NPC vehicle (excluding quest/event-owned vehicles).
      const recycle: Vehicle[] = [];
      const onFoot = !vehicles.some((o) => o.driver === 'player');
      for (const v of vehicles) {
        if (v.driver !== 'npc' || v.questOwned) continue;
        let d = drivers.get(v.id);
        if (!d) {
          const fresh = driverFromHere(v);
          if (!fresh) continue;
          d = fresh;
          drivers.set(v.id, d);
        }
        // No player height in update's args: the on-foot player is taken at the car's own height (behaviour unchanged).
        if (drive(v, d, dt, vehicles, onFoot, playerX, playerZ, v.y).recycle) recycle.push(v);
      }

      // Wedged for good: start over somewhere hidden, but only while nobody can see it go (a road vehicle that is not a
      // ghost yet, such as a convoy car, joins the population for that). Non-ghost road NPCs that drive out of the near
      // ring join the population too, so they keep driving off-screen instead of being lost.
      const avoid = occupied(vehicles);
      for (const v of vehicles.slice()) {
        if (v.driver !== 'npc' || v.questOwned || v.spec.boat || v.spec.flies) continue;
        const wedged = recycle.includes(v);
        const far = Math.hypot(v.x - playerX, v.z - playerZ) > TRAFFIC.liveRadiusOut;
        if (!wedged && !(far && !ghostOf.has(v.id))) continue;
        const d = drivers.get(v.id);
        let g = ghostOf.get(v.id);
        if (!g && d) g = adopt(v, d);
        if (!g) continue;
        if (wedged && !hiddenFromAll(viewers, v.x, v.z)) continue;
        dematerialize(g, v, vehicles);
        if (wedged) {
          const spot = spotFor(playerX, playerZ, viewers, avoid, false);
          if (spot) { respawn(g, spot); avoid.push(spot); }
        }
      }

      // Cleanup: too many vehicles, so drop the farthest abandoned one (never the Whirligig or quest vehicles).
      if (vehicles.length > MAX_VEHICLES) {
        let best = -1;
        let bestD = -1;
        for (let i = 0; i < vehicles.length; i++) {
          const v = vehicles[i];
          if (v.driver !== 'none' || v.kind === 'whirligig' || v.questOwned || v.questPinned) continue;
          const dd = Math.hypot(v.x - playerX, v.z - playerZ);
          if (dd > CLEANUP_DISTANCE && dd > bestD) { bestD = dd; best = i; }
        }
        if (best >= 0) {
          const gone = vehicles[best];
          removeVehicle(scene, gone);
          vehicles.splice(best, 1);
          drivers.delete(gone.id);
        }
      }
    },

    setKeepOut(zones: readonly KeepOutZone[] | null) {
      keepOut = zones && zones.length > 0 ? zones.slice() : null;
      purge = keepOut !== null;
    },

    ejectDriver(v: Vehicle) {
      return detachDriver(v, false);
    },

    crackDriver(v: Vehicle) {
      return detachDriver(v, true);
    },

    driverAt(x: number, y: number, z: number): Vehicle | null {
      const p = new THREE.Vector3();
      for (const v of liveVehicles) {
        if (v.driver !== 'npc' || !v.rider || v.exploded || !drivers.has(v.id)) continue;
        seatWorld(v, p, 0);
        const h = Math.min(1.6, Math.max(0.6, DRIVER_HEAD_HEIGHT_PER_SCALE * v.spec.scale));
        const r = DRIVER_HIT_RADIUS * Math.max(1, v.spec.scale / 1.5);
        if (Math.hypot(p.x - x, p.y + h - y, p.z - z) < r) return v;
      }
      return null;
    },

    spawnConvoy(routeNodes: number[], kinds: VehicleKind[], vehicles: Vehicle[]): Vehicle[] {
      const spawned: Vehicle[] = [];
      if (routeNodes.length < 2 || kinds.length === 0) return spawned;
      const from = nodeOf(routeNodes[0]);
      const to = nodeOf(routeNodes[1]);
      if (!from || !to) return spawned;
      const d = segmentDir(from, to);
      const yaw = Math.atan2(d.x, d.z);
      const place = PLACES[0];
      for (let i = 0; i < kinds.length; i++) {
        const back = i * 9;
        const x = from.x - d.z * offset - d.x * back;
        const z = from.z + d.x * offset - d.z * back;
        const v = createVehicle(scene, kinds[i], x, z, yaw, pick(MOWER_TINTS));
        v.driver = 'npc';
        const look = randomTownLook();
        const m = createGnomeModel(look);
        v.object.add(m.object);
        v.rider = m;
        v.riderLook = look;
        vehicles.push(v);
        const errand: Errand = { place, path: routeNodes.slice(), step: 1 };
        drivers.set(v.id, driverFor(v, from.id, to.id, errand, routeNodes[2] ?? null));
        syncVehicleMesh(v, 0);
        spawned.push(v);
      }
      return spawned;
    },

    debugGhosts() {
      return ghosts;
    },

    debugDriver(id: number) {
      const d = drivers.get(id);
      if (!d) return null;
      return { from: d.from, to: d.to, next: d.next, passing: d.passT > 0, reversing: d.reverseT > 0, visiting: d.visiting, blocked: d.blockedT > 0 };
    },
  };
}
