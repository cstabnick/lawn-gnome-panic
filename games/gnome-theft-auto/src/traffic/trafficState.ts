// Shared state of the traffic population: the TrafficState that createTraffic builds, and the deps (scene, world) its moved
// functions take. The interface and deps are new (epic 7); the Driver type, pick, between and speedsOf are moved verbatim
// from traffic.ts (epic 7).
import * as THREE from 'three';
import { TRAFFIC, VEHICLES } from '../config';
import type { RoadNode, Vehicle, VehicleKind, World } from '../types';
import type { Errand, ErrandWorld } from './errands';
import type { AnimClock } from '../npc/animStride';
import type { RideAnimator } from '../anim/rideAuto';
import type { KeepOutZone } from '../cutscene/liveArea';
import type { gnomeState } from '../npc/gnomes';
import type { createTrafficImpostors, ImpostorPose } from './trafficImpostors';
import type { Ghost, simGraph } from './trafficSim';

/** Everything createTraffic keeps between frames, in one object the moved driver and population functions read and write. */
export interface TrafficState {
  drivers: Map<number, Driver>;
  riderClocks: Map<number, AnimClock>;
  riderStyles: Map<number, RideAnimator>;
  rideInfo: { kind: string; flies: boolean; fixedWing: boolean; boat: boolean; closed: boolean; seat: number; speedFrac: number; seed: number; speed: number };
  /** The viewer's position this frame (set by update), for pacing rider poses. */
  focusX: number;
  focusZ: number;
  /** The vehicles list handed to update (for driverAt). */
  liveVehicles: Vehicle[];
  nodeIndex: Map<number, RoadNode>;
  errandWorld: ErrandWorld;
  seat: ReturnType<typeof gnomeState>;
  offset: number;
  graph: ReturnType<typeof simGraph>;
  impostors: ReturnType<typeof createTrafficImpostors>;
  impostorPoses: ImpostorPose[];
  /** Every ambient car, near or far, and the real vehicle of each one that has been near (kept while it is far). */
  ghosts: Ghost[];
  vehicleOf: Map<number, Vehicle>;
  ghostOf: Map<number, Ghost>;
  rivalryCooldown: number;
  /** A live-world cutscene's clear zones (setKeepOut), and whether the ones inside still have to be moved out. */
  keepOut: KeepOutZone[] | null;
  purge: boolean;
  /** Where the viewer was last frame (null before the first update), the population to keep, and when to recount it. */
  lastView: { x: number; z: number } | null;
  target: number;
  recountT: number;
  coneState: WeakMap<Driver, { open: number; chimeT: number }>;
}

/** The scene and world the moved functions use (passed in by createTraffic). */
export interface TrafficDeps {
  scene: THREE.Scene;
  world: World;
}

/** The road node with this id, if the road graph has it. */
export function nodeOf(ts: TrafficState, id: number): RoadNode | undefined {
  return ts.nodeIndex.get(id);
}

/** Where a driver is on the road graph and what it is up to. */
export interface Driver {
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

/** Corner speed is the vehicle's turn rate times this radius, never above cruise. */
export const CORNER_RADIUS = 4.5;

export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const between = (r: readonly [number, number]): number => r[0] + Math.random() * (r[1] - r[0]);

/** Cruise and corner speeds of a vehicle model in traffic. */
export function speedsOf(kind: VehicleKind): { cruise: number; corner: number } {
  const spec = VEHICLES[kind];
  const cruise = TRAFFIC.cruise * spec.maxSpeed;
  return { cruise, corner: Math.min(cruise, Math.max(5, spec.turnRate * CORNER_RADIUS)) };
}
