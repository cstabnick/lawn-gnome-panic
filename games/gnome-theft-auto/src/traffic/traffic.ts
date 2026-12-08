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
import { MOWER_TINTS, PLACES, TRAFFIC } from '../config';
import { errandReason, placeNodes, type Errand, type ErrandWorld } from './errands';
import { gnomeState, randomTownLook } from '../npc/gnomes';
import { clearHands } from '../vehicle/driverHands';
import { createVehicle, exitPoint, removeVehicle, seatWorld, syncVehicleMesh } from '../vehicle/vehicles';
import { assignNpcChassis } from '../vehicle/npcChassis';
import { hiddenFromAll, simGraph, type Viewer } from './trafficSim';
import { createTrafficImpostors } from './trafficImpostors';
import { type RoadNode, type Traffic, type TrafficView, type Vehicle, type VehicleKind, type World } from '../types';
import { inKeepOut, type KeepOutZone } from '../cutscene/liveArea';
import { segmentDir } from './paths';
import { type TrafficState, type TrafficDeps, nodeOf, pick } from './trafficState';
import { driverFor, driverFromHere, drive } from './driver';
import { occupied, spotFor, respawn, dematerialize, dropGhost, adopt, updateGhosts } from './population';

export { alongPath, filletPath, laneCorner, laneCorners, pointAlong, segmentDir, type Bend, type PathPoint } from './paths';

const MAX_VEHICLES = 40;

/** A driver's head sits this many metres above the seat per metre of vehicle scale (clamped), and bullets hit within DRIVER_HIT_RADIUS. */
const DRIVER_HEAD_HEIGHT_PER_SCALE = 0.75;

const DRIVER_HIT_RADIUS = 0.45;

const CLEANUP_DISTANCE = 60;

export function createTraffic(scene: THREE.Scene, world: World, onToast?: (text: string) => void): Traffic {
  const deps: TrafficDeps = { scene, world };
  const nodeIndex = new Map<number, RoadNode>();
  for (const n of world.roads.nodes) nodeIndex.set(n.id, n);
  const errandWorld: ErrandWorld = { nodes: world.roads.nodes, placeNode: placeNodes(world.roads.nodes) };
  const seat = gnomeState(0, 0, 0, 0, 0, true);
  const offset = world.roads.laneOffset;
  const graph = simGraph(world.roads.nodes, offset);
  const impostors = createTrafficImpostors(scene);
  /** The state the driver and population modules share (trafficState.ts). */
  const ts: TrafficState = {
    drivers: new Map(),
    riderClocks: new Map(),
    riderStyles: new Map(),
    rideInfo: { kind: '', flies: false, fixedWing: false, boat: false, closed: false, seat: 0, speedFrac: 0, seed: 0, speed: 0 },
    focusX: 0,
    focusZ: 0,
    liveVehicles: [],
    nodeIndex,
    errandWorld,
    seat,
    offset,
    graph,
    impostors,
    impostorPoses: [],
    ghosts: [],
    vehicleOf: new Map(),
    ghostOf: new Map(),
    rivalryCooldown: 0,
    keepOut: null,
    purge: false,
    lastView: null,
    target: 0,
    recountT: 0,
    coneState: new WeakMap(),
  };
  /** Takes the NPC driver out of v: the rider model goes, the car leaves the population. A crack leaves the car rolling; an eject stops it dead. */
  function detachDriver(v: Vehicle, cracked: boolean): { x: number; z: number; look: GnomeLook; reason: string | null } | null {
    if (v.driver !== 'npc' || !v.rider || !v.riderLook) return null;
    const look = v.riderLook;
    const reason = errandReason(ts.drivers.get(v.id)?.errand);
    const at = cracked ? seatWorld(v, new THREE.Vector3(), 0) : exitPoint(v);
    clearHands(v.rider);
    v.object.remove(v.rider.object);
    v.rider = null;
    v.riderLook = null;
    v.driver = 'none';
    if (!cracked) v.speed = 0;
    ts.drivers.delete(v.id);
    // The car is the player's business now: it leaves the population (a new car takes its place out of sight).
    const g = ts.ghostOf.get(v.id);
    if (g) dropGhost(ts, deps, g, false);
    return { x: at.x, z: at.z, look, reason };
  }

  return {
    update(dtIn: number, vehicles: Vehicle[], _world: World, playerX: number, playerZ: number, view?: TrafficView) {
      // A negative step (a stale first frame) would brake cars up to silly speeds: never step backwards.
      const dt = Math.max(0, dtIn);
      ts.focusX = playerX;
      ts.focusZ = playerZ;
      ts.liveVehicles = vehicles;
      assignNpcChassis(vehicles, playerX, playerZ);
      const viewers: Viewer[] = [view ?? { x: playerX, z: playerZ, dirX: 0, dirZ: 0 }];

      // Forget drivers of vehicles that no longer have an NPC driver.
      const npcIds = new Set<number>();
      for (const v of vehicles) if (v.driver === 'npc' && !v.questOwned) npcIds.add(v.id);
      for (const id of ts.drivers.keys()) if (!npcIds.has(id)) ts.drivers.delete(id);
      for (const id of ts.riderClocks.keys()) if (!npcIds.has(id)) ts.riderClocks.delete(id);
      for (const id of ts.riderStyles.keys()) if (!npcIds.has(id)) ts.riderStyles.delete(id);

      // A live cutscene just started (behind its fade-in): move every car out of its clear zones.
      if (ts.purge) {
        ts.purge = false;
        const avoid = occupied(ts, vehicles);
        for (const v of vehicles.slice()) {
          if (v.driver !== 'npc' || v.questOwned || !inKeepOut(ts.keepOut, v.x, v.z, 3)) continue;
          let g = ts.ghostOf.get(v.id);
          const d = ts.drivers.get(v.id);
          if (!g && d && !v.spec.boat && !v.spec.flies) g = adopt(ts, v, d);
          if (!g) continue;
          dematerialize(ts, deps, g, v, vehicles);
          const spot = spotFor(ts, playerX, playerZ, viewers, avoid, true);
          if (spot) respawn(ts, g, spot);
        }
        for (const g of ts.ghosts) {
          if (g.live || !inKeepOut(ts.keepOut, g.x, g.z, 3)) continue;
          const spot = spotFor(ts, playerX, playerZ, viewers, avoid, true);
          if (spot) respawn(ts, g, spot);
        }
      }

      updateGhosts(ts, deps, dt, vehicles, playerX, playerZ, viewers);

      // Buck-Iron vs. Razor-Back rivalry honk when a Ride-On and Zero-Turn pass close to each other near the player.
      ts.rivalryCooldown = Math.max(0, ts.rivalryCooldown - dt);
      if (onToast && ts.rivalryCooldown <= 0) {
        outer: for (let i = 0; i < vehicles.length; i++) {
          const a = vehicles[i];
          if (a.kind !== 'ride-on' || a.driver !== 'npc') continue;
          if (Math.hypot(a.x - playerX, a.z - playerZ) > 45) continue;
          for (let j = 0; j < vehicles.length; j++) {
            const b = vehicles[j];
            if (b.kind !== 'zero-turn' || b.driver !== 'npc') continue;
            if (Math.hypot(a.x - b.x, a.z - b.z) <= 8) {
              ts.rivalryCooldown = 20;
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
        let d = ts.drivers.get(v.id);
        if (!d) {
          const fresh = driverFromHere(ts, deps, v);
          if (!fresh) continue;
          d = fresh;
          ts.drivers.set(v.id, d);
        }
        // No player height in update's args: the on-foot player is taken at the car's own height (behaviour unchanged).
        if (drive(ts, deps, v, d, dt, vehicles, onFoot, playerX, playerZ, v.y).recycle) recycle.push(v);
      }

      // Wedged for good: start over somewhere hidden, but only while nobody can see it go (a road vehicle that is not a
      // ghost yet, such as a convoy car, joins the population for that). Non-ghost road NPCs that drive out of the near
      // ring join the population too, so they keep driving off-screen instead of being lost.
      const avoid = occupied(ts, vehicles);
      for (const v of vehicles.slice()) {
        if (v.driver !== 'npc' || v.questOwned || v.spec.boat || v.spec.flies) continue;
        const wedged = recycle.includes(v);
        const far = Math.hypot(v.x - playerX, v.z - playerZ) > TRAFFIC.liveRadiusOut;
        if (!wedged && !(far && !ts.ghostOf.has(v.id))) continue;
        const d = ts.drivers.get(v.id);
        let g = ts.ghostOf.get(v.id);
        if (!g && d) g = adopt(ts, v, d);
        if (!g) continue;
        if (wedged && !hiddenFromAll(viewers, v.x, v.z)) continue;
        dematerialize(ts, deps, g, v, vehicles);
        if (wedged) {
          const spot = spotFor(ts, playerX, playerZ, viewers, avoid, false);
          if (spot) { respawn(ts, g, spot); avoid.push(spot); }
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
          ts.drivers.delete(gone.id);
        }
      }
    },

    setKeepOut(zones: readonly KeepOutZone[] | null) {
      ts.keepOut = zones && zones.length > 0 ? zones.slice() : null;
      ts.purge = ts.keepOut !== null;
    },

    ejectDriver(v: Vehicle) {
      return detachDriver(v, false);
    },

    crackDriver(v: Vehicle) {
      return detachDriver(v, true);
    },

    driverAt(x: number, y: number, z: number): Vehicle | null {
      const p = new THREE.Vector3();
      for (const v of ts.liveVehicles) {
        if (v.driver !== 'npc' || !v.rider || v.exploded || !ts.drivers.has(v.id)) continue;
        seatWorld(v, p, 0);
        const r = DRIVER_HIT_RADIUS * Math.max(1, v.spec.scale / 1.5);
        // The driver's own hat marks where the head is (the gnome model is posed in the car, not at the seat's guessed height).
        const hat = v.rider?.hat;
        if (hat) {
          const head = hat.getWorldPosition(new THREE.Vector3());
          if (Math.hypot(head.x - x, head.y - y, head.z - z) < r) return v;
          continue;
        }
        const h = Math.min(1.6, Math.max(0.6, DRIVER_HEAD_HEIGHT_PER_SCALE * v.spec.scale));
        if (Math.hypot(p.x - x, p.y + h - y, p.z - z) < r) return v;
      }
      return null;
    },

    spawnConvoy(routeNodes: number[], kinds: VehicleKind[], vehicles: Vehicle[]): Vehicle[] {
      const spawned: Vehicle[] = [];
      if (routeNodes.length < 2 || kinds.length === 0) return spawned;
      const from = nodeOf(ts, routeNodes[0]);
      const to = nodeOf(ts, routeNodes[1]);
      if (!from || !to) return spawned;
      const d = segmentDir(from, to);
      const yaw = Math.atan2(d.x, d.z);
      const place = PLACES[0];
      for (let i = 0; i < kinds.length; i++) {
        const back = i * 9;
        const x = from.x - d.z * ts.offset - d.x * back;
        const z = from.z + d.x * ts.offset - d.z * back;
        const v = createVehicle(scene, kinds[i], x, z, yaw, pick(MOWER_TINTS));
        v.driver = 'npc';
        const look = randomTownLook();
        const m = createGnomeModel(look);
        v.object.add(m.object);
        v.rider = m;
        v.riderLook = look;
        vehicles.push(v);
        const errand: Errand = { place, path: routeNodes.slice(), step: 1 };
        ts.drivers.set(v.id, driverFor(v, from.id, to.id, errand, routeNodes[2] ?? null));
        syncVehicleMesh(v, 0);
        spawned.push(v);
      }
      return spawned;
    },

    debugGhosts() {
      return ts.ghosts;
    },

    debugDriver(id: number) {
      const d = ts.drivers.get(id);
      if (!d) return null;
      return { from: d.from, to: d.to, next: d.next, passing: d.passT > 0, reversing: d.reverseT > 0, visiting: d.visiting, blocked: d.blockedT > 0 };
    },
  };
}
