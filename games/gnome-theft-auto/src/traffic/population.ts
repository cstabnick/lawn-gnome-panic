// Traffic population: spawn spots, hidden moves, off-screen driving and live <-> ghost swaps. Moved verbatim from traffic.ts (epic 7).
import { flag } from '../core/flags';
import { createGnomeModel } from '@lawn/gnome';
import { MOWER_TINTS, TRAFFIC, VEHICLES, biomeAt } from '../config';
import { districtAt } from '../worldBuild/districts';
import { EURO_RIDES, euroZoneAt } from '../vehicle/euroRides';
import { biomeLookFor, randomTownLook } from '../npc/gnomes';
import { createVehicle, removeVehicle, repairVehicle, setVehicleLook, syncVehicleMesh } from '../vehicle/vehicles';
import { dropNpcChassis } from '../vehicle/npcChassis';
import { rollCivilianMods } from '../vehicle/civilianMods';
import { heightAt } from '../terrain/terrain';
import { regionAt } from '../worldBuild/levels';
import { REGION_TRAFFIC, regionMixKind } from '../living/trafficMix';
import { roadY } from '../highways/roads';
import { createGhost, hiddenFromAll, lanePose, laneT, pickSpot, placeGhost, stepGhosts, targetPopulation, type Ghost, type Obstacle, type Spot, type Viewer } from './trafficSim';
import { type Vehicle, type VehicleKind } from '../types';
import { inKeepOut } from '../cutscene/liveArea';
import { type TrafficState, type TrafficDeps, nodeOf, type Driver, pick, speedsOf } from './trafficState';
import { driverFor } from './driver';

export const SPAWN_CLEAR = 12;

/** New cars per frame at most (filling up the population), and moved cars per frame at most. */
export const MAX_SPAWNS_PER_FRAME = 3;

export const MAX_MOVES_PER_FRAME = 4;

/** Off-screen cars turned into real vehicles per frame at most (building a vehicle and its driver is the costly part). */
export const MAX_MATERIALIZE_PER_FRAME = 2;

/** Keep-out zones (a live-world cutscene): no spawning within this many metres of one. */
export const KEEP_OUT_SPAWN_PAD = 14;

/** The viewer moved farther than this in one frame: a teleport (respawn, taxi, cutscene), refill traffic round the new spot. */
export const TELEPORT = 120;

/** Seconds between population recounts (road length near the player changes slowly). */
export const RECOUNT_SECONDS = 2;

/** A ghost this far past simRadius is moved somewhere hidden near the player. */
export const SIM_SLACK = 1.08;

/** The odd rides (oddRides.ts): only spawned in town, where their crawl does not hold up a highway. */
export const ODD_RIDES: readonly VehicleKind[] = ['pot-rod', 'lawn-roller', 'teacup-trundler', 'barrow-buggy'];

export const TOWN_HALF = 200;

/** ?traffic=odd (demos): every new car in town is an odd ride. */
export const ODD_ONLY = flag('traffic', { doc: 'demo: every new town car is an odd ride (odd) or a European ride (euro)', kind: 'dev' }) === 'odd';

/** ?traffic=euro (demos): every new car is a European ride. */
export const EURO_ONLY = flag('traffic', { doc: 'demo: every new town car is an odd ride (odd) or a European ride (euro)', kind: 'dev' }) === 'euro';

/** Hidden from this viewer with room to spare: beyond hideDistance, or at least VIEW_MARGIN outside its view cone (and not close). */
export const VIEW_MARGIN = 0.2;
export function clearOfView(w: Viewer, x: number, z: number): boolean {
  const d = Math.hypot(x - w.x, z - w.z);
  if (d >= TRAFFIC.hideDistance) return true;
  if (d < TRAFFIC.nearHidden || (w.dirX === 0 && w.dirZ === 0)) return false;
  return ((x - w.x) * w.dirX + (z - w.z) * w.dirZ) / d < Math.cos(TRAFFIC.viewHalfAngle + VIEW_MARGIN);
}

  // ---- Ghosts: the wide-area population ------------------------------------------------------------------------------

/** Which model a new car at (x, z) is: the district and biome mix, at most one Snail-Coach, odd rides now and then in town. */
export function pickKind(ts: TrafficState, deps: TrafficDeps, x: number, z: number): VehicleKind {
  const hasBus = ts.ghosts.some((g) => g.kind === 'snail-coach');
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
  const biome = typeof deps.world.biomeAt === 'function' ? deps.world.biomeAt(x, z) : biomeAt(x, z);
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
export function occupied(ts: TrafficState, vehicles: Vehicle[]): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (const g of ts.ghosts) if (!g.live) out.push(g);
  for (const v of vehicles) out.push(v);
  return out;
}

/** A road spot for a new or moved car: hidden from every viewer unless `anywhere` (behind a fade), clear of other cars. */
export function spotFor(ts: TrafficState, px: number, pz: number, viewers: Viewer[], avoid: { x: number; z: number }[], anywhere: boolean): Spot | null {
  for (let i = 0; i < 2; i++) {
    const spot = pickSpot(ts.graph, {
      x: px, z: pz,
      minDist: anywhere ? 25 : TRAFFIC.nearHidden, maxDist: TRAFFIC.simRadius,
      viewers: anywhere ? [] : viewers, avoid, clear: SPAWN_CLEAR,
    });
    if (!spot || inKeepOut(ts.keepOut, spot.x, spot.z, KEEP_OUT_SPAWN_PAD)) continue;
    // A margin past the edge of view: the car drives on (and the camera turns) the moment it is placed.
    if (!anywhere && !viewers.every((w) => clearOfView(w, spot.x, spot.z))) continue;
    return spot;
  }
  return null;
}

/** A ghost starts over somewhere else: a new car, so its vehicle (if it has one) comes back repaired. */
export function respawn(ts: TrafficState, g: Ghost, spot: Spot): void {
  placeGhost(ts.graph, g, spot);
  const v = ts.vehicleOf.get(g.id);
  if (v) {
    repairVehicle(v);
    v.knock = undefined;
  }
}

/** Bring a ghost near the player to life as a real vehicle (made the first time, reused after). */
export function materialize(ts: TrafficState, deps: TrafficDeps, g: Ghost, vehicles: Vehicle[]): void {
  let v = ts.vehicleOf.get(g.id);
  if (!v) {
    v = createVehicle(deps.scene, g.kind, g.x, g.z, g.yaw, g.tint);
    const look = typeof biomeLookFor === 'function' ? biomeLookFor(g.x, g.z) : randomTownLook();
    const m = createGnomeModel(look);
    v.object.add(m.object);
    v.rider = m;
    v.riderLook = look;
    const mods = rollCivilianMods(g.id, g.kind);
    if (mods && v.look) setVehicleLook(v, { ...v.look, ...mods });
    ts.vehicleOf.set(g.id, v);
    ts.ghostOf.set(v.id, g);
  } else {
    deps.scene.add(v.object);
  }
  v.driver = 'npc';
  // A car coming back from off-screen starts on the arcade step at the ghost's pose: a chassis kept from when it was last
  // near still held its old heading and velocity, so it popped back facing the way it went before and drove a loop (HB3).
  dropNpcChassis(v);
  v.x = g.x;
  v.z = g.z;
  const a = nodeOf(ts, g.from), b = nodeOf(ts, g.to);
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
  ts.drivers.set(v.id, d);
  g.live = true;
}

/** A live car left the near ring: back to a ghost where its driver is on the road, vehicle kept off-scene for later. */
export function dematerialize(ts: TrafficState, deps: TrafficDeps, g: Ghost, v: Vehicle, vehicles: Vehicle[]): void {
  const d = ts.drivers.get(v.id);
  if (d) {
    g.from = d.from;
    g.to = d.to;
    g.next = d.next;
    g.errand = d.errand;
    g.dwellT = d.visiting ? Math.max(0, d.dwellT) : 0;
  }
  g.t = laneT(ts.graph, g.from, g.to, v.x, v.z);
  g.speed = Math.max(0, v.speed);
  const p = lanePose(ts.graph, g.from, g.to, g.t);
  g.x = p.x; g.z = p.z; g.yaw = p.yaw;
  g.rx = v.x; g.rz = v.z; g.ryaw = v.yaw;
  g.live = false;
  dropNpcChassis(v);
  ts.drivers.delete(v.id);
  const i = vehicles.indexOf(v);
  if (i >= 0) vehicles.splice(i, 1);
  deps.scene.remove(v.object);
}

/** Forget a ghost for good (its vehicle was stolen, wrecked, taken by a quest, or it is surplus). */
export function dropGhost(ts: TrafficState, deps: TrafficDeps, g: Ghost, disposeVehicle: boolean): void {
  const i = ts.ghosts.indexOf(g);
  if (i >= 0) ts.ghosts.splice(i, 1);
  const v = ts.vehicleOf.get(g.id);
  ts.vehicleOf.delete(g.id);
  if (v) {
    ts.ghostOf.delete(v.id);
    if (disposeVehicle) removeVehicle(deps.scene, v);
  }
}

/** Take over an NPC road vehicle that is not a ghost (a convoy car that drove off): it becomes part of the population. */
export function adopt(ts: TrafficState, v: Vehicle, d: Driver): Ghost {
  const { cruise, corner } = speedsOf(v.kind);
  const t = laneT(ts.graph, d.from, d.to, v.x, v.z);
  const p = lanePose(ts.graph, d.from, d.to, t);
  const g = createGhost(ts.graph, { from: d.from, to: d.to, t, x: p.x, z: p.z, yaw: p.yaw }, v.kind, v.tint, cruise, corner);
  g.errand = d.errand;
  g.next = d.next;
  g.live = true;
  ts.ghosts.push(g);
  ts.vehicleOf.set(g.id, v);
  ts.ghostOf.set(v.id, g);
  return g;
}

/** One frame of the wide-area population: counts, spawns, hidden moves, off-screen driving, and live <-> ghost swaps. */
export function updateGhosts(ts: TrafficState, deps: TrafficDeps, dt: number, vehicles: Vehicle[], px: number, pz: number, viewers: Viewer[]): void {
  const view = viewers[0];
  const teleported = ts.lastView === null || Math.hypot(view.x - ts.lastView.x, view.z - ts.lastView.z) > TELEPORT;
  ts.lastView = { x: view.x, z: view.z };

  // Release ghosts whose vehicle is no longer an ambient NPC: stolen, ejected, wrecked, taken by a quest, removed.
  const inWorld = new Set(vehicles);
  for (let i = ts.ghosts.length - 1; i >= 0; i--) {
    const g = ts.ghosts[i];
    if (!g.live) continue;
    const v = ts.vehicleOf.get(g.id);
    if (!v || !inWorld.has(v) || v.driver !== 'npc' || v.questOwned || v.exploded) dropGhost(ts, deps, g, false);
  }

  // How many cars to keep round here (more in town, fewer out on the highways).
  ts.recountT -= dt;
  if (ts.recountT <= 0 || teleported) {
    ts.recountT = RECOUNT_SECONDS;
    ts.target = targetPopulation(ts.graph, px, pz);
  }

  // Moved far (a teleport) or just started: start over round the new spot, anywhere (the screen is faded or just loaded).
  let moves = 0;
  let avoid = occupied(ts, vehicles);
  for (const g of ts.ghosts) {
    if (g.live) continue;
    const d = Math.hypot(g.x - px, g.z - pz);
    if (!teleported && d <= TRAFFIC.simRadius * SIM_SLACK) continue;
    if (!teleported && moves >= MAX_MOVES_PER_FRAME) break;
    const spot = spotFor(ts, px, pz, viewers, avoid, teleported);
    if (!spot) continue;
    respawn(ts, g, spot);
    avoid.push(spot);
    moves++;
  }

  // Fill up to the population (all at once on a teleport), or let a surplus car go where nobody sees it.
  const perFrame = teleported ? TRAFFIC.maxCars : MAX_SPAWNS_PER_FRAME;
  for (let s = 0; s < perFrame && ts.ghosts.length < ts.target; s++) {
    const spot = spotFor(ts, px, pz, viewers, avoid, teleported);
    if (!spot) break;
    const kind = pickKind(ts, deps, spot.x, spot.z);
    const { cruise, corner } = speedsOf(kind);
    ts.ghosts.push(createGhost(ts.graph, spot, kind, pick(MOWER_TINTS), cruise, corner));
    avoid.push(spot);
  }
  if (ts.ghosts.length > ts.target + 4) {
    let far: Ghost | null = null;
    let farD = -1;
    for (const g of ts.ghosts) {
      if (g.live || !hiddenFromAll(viewers, g.rx, g.rz)) continue;
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d > farD) { farD = d; far = g; }
    }
    if (far) dropGhost(ts, deps, far, true);
  }

  // Live ghosts follow their vehicle (so off-screen cars queue behind them); then the off-screen ones drive.
  for (const g of ts.ghosts) {
    if (!g.live) continue;
    const v = ts.vehicleOf.get(g.id)!;
    const d = ts.drivers.get(v.id);
    if (d) { g.from = d.from; g.to = d.to; g.t = laneT(ts.graph, d.from, d.to, v.x, v.z); }
    g.x = v.x; g.z = v.z; g.yaw = v.yaw; g.speed = Math.max(0, v.speed);
  }
  // Real cars with no NPC driver (the player's, parked or abandoned ones) are solid to the off-screen cars: they queue behind them.
  const obstacles: Obstacle[] = [];
  for (const v of vehicles) {
    if (v.driver === 'npc' || v.spec.flies || v.spec.boat || v.exploded) continue;
    obstacles.push({ x: v.x, z: v.z, radius: v.spec.radius });
  }
  stepGhosts(ts.ghosts, dt, ts.graph, Math.random, obstacles);

  // Live <-> ghost: far live cars go back to ghosts; the nearest ghosts in the ring come to life (up to maxLive).
  for (const g of ts.ghosts) {
    if (!g.live) continue;
    const v = ts.vehicleOf.get(g.id)!;
    if (Math.hypot(v.x - px, v.z - pz) <= TRAFFIC.liveRadiusOut) continue;
    // Not while it touches another car (the player's parked one): as a ghost it would sit inside it.
    if (vehicles.some((o) => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < v.spec.radius + o.spec.radius)) continue;
    dematerialize(ts, deps, g, v, vehicles);
  }
  let live = 0;
  for (const g of ts.ghosts) if (g.live) live++;
  if (live < TRAFFIC.maxLive) {
    const near = ts.ghosts
      .filter((g) => !g.live && Math.hypot(g.x - px, g.z - pz) < TRAFFIC.liveRadius && !inKeepOut(ts.keepOut, g.x, g.z, 3))
      .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
    let made = 0;
    for (const g of near) {
      if (live >= TRAFFIC.maxLive || (made >= MAX_MATERIALIZE_PER_FRAME && !teleported)) break;
      const r = VEHICLES[g.kind].radius;
      // Not on top of another vehicle (it waits as an impostor a moment longer).
      if (vehicles.some((o) => Math.hypot(o.x - g.x, o.z - g.z) < r + o.spec.radius + 0.5)) continue;
      materialize(ts, deps, g, vehicles);
      made++;
      live++;
    }
  }

  // Far cars as impostors (smoothed pose: they ease round corners).
  ts.impostorPoses.length = 0;
  for (const g of ts.ghosts) {
    if (g.live || Math.hypot(g.rx - view.x, g.rz - view.z) > TRAFFIC.hideDistance + 40) continue;
    const a = nodeOf(ts, g.from), b = nodeOf(ts, g.to);
    ts.impostorPoses.push({ kind: g.kind, tint: g.tint, x: g.rx, y: a && b ? roadY(a, b, g.rx, g.rz) : heightAt(g.rx, g.rz), z: g.rz, yaw: g.ryaw });
  }
  ts.impostors.update(ts.impostorPoses);
  avoid = [];
}
