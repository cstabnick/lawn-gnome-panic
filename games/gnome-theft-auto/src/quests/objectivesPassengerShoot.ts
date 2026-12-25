// Objective runner for 'passenger-shoot' (S1): the player rides in seat 1 of an NPC-driven car and shoots the chasers.
import { CAST } from '../cutscene/cast';
import { gnomeState, makeGnome, randomTownLook } from '../npc/gnomes';
import type { Blip, Vehicle } from '../types';
import { collideVehicles, createVehicle, removeVehicle, syncVehicleMesh } from '../vehicle/vehicles';
import { driveToward } from '../vehicle/npcChassis';
import type { ObjectiveDef, QuestDeps, Run } from './types';
import { banterDue } from './objectivesPassenger';
import { clearVehicleSpawn, expandRoadWaypoints, steerToward } from './objectivesDrive';

export type PassengerShootObj = Extract<ObjectiveDef, { kind: 'passenger-shoot' }>;

/** The seat the player rides in. */
export const SHOOT_SEAT = 1;

const BLIP_COLOR = '#ff4b4b';
/** How far behind the ride the first chasers spawn, and where replacements spawn (m). */
const FIRST_BACK = 25;
const REPLACE_BACK = 30;
/** A down chaser stays on the road this long, then is removed (s). */
const WRECK_SECONDS = 6;
/** A waypoint counts as reached inside this distance (m). */
const WAYPOINT_RADIUS = 10;
/** The ride stops once it is this close to endAt (m). */
const ARRIVE_RADIUS = 6;

/** Kills so far against a target; a kill counts only when the victim is within `range` of the shooter. */
export interface Tally {
  readonly kills: number;
  readonly target: number;
  readonly done: boolean;
  /** Credit a down chaser. True (and kills + 1, capped at target) when it is within range of the shooter. */
  credit(shooter: { x: number; z: number }, victim: { x: number; z: number }): boolean;
}

export function createTally(target: number, range: number): Tally {
  let kills = 0;
  return {
    get kills() {
      return kills;
    },
    target,
    get done() {
      return kills >= target;
    },
    credit(shooter, victim) {
      if (Math.hypot(victim.x - shooter.x, victim.z - shooter.z) > range) return false;
      kills = Math.min(target, kills + 1);
      return true;
    },
  };
}

export function passengerShootRun(obj: PassengerShootObj, deps: QuestDeps, changed: () => void, say: (t: string) => void): Run {
  const tally = createTally(obj.kills, obj.range);
  const route = expandRoadWaypoints(obj.route, deps);
  const path: [number, number][] = route.length > 0 ? route : [[obj.start[0], obj.start[1]]];

  // The ride car, driven by an NPC with a seated driver.
  const car = createVehicle(deps.scene, obj.rideKind, obj.start[0], obj.start[1], obj.start[2]);
  const driverLook = { ...randomTownLook(), ...(CAST[obj.driverWho]?.look ?? {}) };
  const driver = makeGnome(car.object, driverLook);
  driver.object.position.set(...car.spec.seat);
  driver.update(gnomeState(0, 0, 0, 0, 0, true), 0);
  car.rider = driver;
  car.riderLook = driverLook;
  car.driver = 'npc';
  car.questOwned = true;
  deps.vehicles?.push(car);

  let wp = 0;
  let rideT = 0;
  let banterIdx = 0;
  let seated = false;
  let doneFlag = false;
  let arrived = false;
  let giveUpSaid = false;

  /** Live chasers (driving), and wrecks (down, waiting to be removed). */
  let chasers: Vehicle[] = [];
  const wrecks: { v: Vehicle; t: number }[] = [];
  const downed = new Set<Vehicle>();
  const everSpawned = new Set<Vehicle>();

  const spawnChaser = (back: number): void => {
    const bx = car.x - Math.sin(car.yaw) * back;
    const bz = car.z - Math.cos(car.yaw) * back;
    const [sx, sz] = clearVehicleSpawn(bx, bz, 2, deps.world);
    const v = createVehicle(deps.scene, obj.chaserKind, sx, sz, car.yaw, 0x222226);
    const look = randomTownLook({ hat: 0x141414, shirt: 0x3b3528 });
    const rider = makeGnome(v.object, look);
    rider.object.position.set(...v.spec.seat);
    rider.update(gnomeState(0, 0, 0, 0, 0, true), 0);
    v.rider = rider;
    v.riderLook = look;
    v.driver = 'npc';
    v.questOwned = true;
    deps.vehicles?.push(v);
    chasers.push(v);
    everSpawned.add(v);
  };

  for (let i = 0; i < obj.chasers; i++) spawnChaser(FIRST_BACK);

  const removeChaser = (v: Vehicle): void => {
    if (deps.player?.vehicle === v) return;
    const idx = deps.vehicles?.indexOf(v) ?? -1;
    if (idx >= 0) deps.vehicles?.splice(idx, 1);
    removeVehicle(deps.scene, v);
    everSpawned.delete(v);
  };

  const finish = (): void => {
    if (doneFlag) return;
    doneFlag = true;
    if (deps.player?.vehicle === car) deps.placePlayer(car.x + 3, car.z, car.yaw);
    changed();
    say(obj.onEnd ?? `${obj.driverName}: Lost them!`);
  };

  const driveRoute = (dt: number): void => {
    const target = path[wp];
    if (Math.hypot(target[0] - car.x, target[1] - car.z) < WAYPOINT_RADIUS) {
      wp = (wp + 1) % path.length;
    }
    const aim = path[wp];
    steerToward(car, aim[0], aim[1], obj.speed, dt, deps);
  };

  return {
    lines: (): string[] => {
      if (!tally.done) return [obj.text, `Wreck the chasers: {{${tally.kills}/${tally.target}}}`];
      if (obj.endAt && !doneFlag) return [obj.text, `Ride to {{${obj.hint}}}`];
      return [obj.text];
    },
    done: () => doneFlag,
    update(dt) {
      if (doneFlag) return;
      rideT += dt;

      // Seat the player in seat 1 on the first frame (deps.player is ready by now).
      if (!seated) {
        seated = true;
        const p = deps.player;
        if (p) {
          if (p.vehicle && p.vehicle !== car) p.exit();
          if (p.vehicle !== car) p.enter(car, SHOOT_SEAT);
        }
        say(obj.onStart ?? `${obj.driverName}: Hold on to your hat!`);
      }

      // Banter, like the passenger rides.
      const banter = obj.banter ?? [];
      while (banterIdx < banterDue(rideT, banter.length)) say(banter[banterIdx++]);

      // Chasers that went down: credit each once, then queue the wreck for removal.
      if (!tally.done) {
        const stillLive: Vehicle[] = [];
        for (const c of chasers) {
          if (c.exploded || c.driver !== 'npc') {
            if (!downed.has(c)) {
              downed.add(c);
              if (tally.credit({ x: car.x, z: car.z }, { x: c.x, z: c.z })) say('Hit!');
              wrecks.push({ v: c, t: 0 });
            }
          } else {
            stillLive.push(c);
          }
        }
        chasers = stillLive;
      } else {
        // Tally done: the chasers give up and stop where they are.
        if (!giveUpSaid) {
          giveUpSaid = true;
          say('Chasers: ...they give up!');
        }
        for (const c of chasers) {
          if (c.exploded || c.driver !== 'npc') continue;
          c.speed = 0;
          syncVehicleMesh(c, dt);
        }
      }

      // Wrecks: remove after a few seconds.
      for (let i = wrecks.length - 1; i >= 0; i--) {
        const w = wrecks[i];
        w.t += dt;
        if (w.t >= WRECK_SECONDS) {
          removeChaser(w.v);
          wrecks.splice(i, 1);
        }
      }

      // Drive the chasers at the ride, and keep the live count at obj.chasers until the tally is done.
      if (!tally.done) {
        for (const c of chasers) {
          const speed = Math.min(0.85 * c.spec.maxSpeed, obj.speed * 1.15);
          driveToward(c, car.x, car.z, speed, dt, deps.world);
          syncVehicleMesh(c, dt);
        }
      }
      if (deps.vehicles) collideVehicles(deps.vehicles);
      if (!tally.done) {
        while (chasers.length < obj.chasers) spawnChaser(REPLACE_BACK);
      }

      // The ride: route while shooting; after the tally, to endAt (if any).
      if (!tally.done) {
        driveRoute(dt);
      } else if (!obj.endAt) {
        finish();
      }
      if (tally.done && obj.endAt && !doneFlag) {
        if (!arrived) {
          const [ex, ez] = obj.endAt;
          if (Math.hypot(ex - car.x, ez - car.z) <= ARRIVE_RADIUS) {
            arrived = true;
            car.speed = 0;
            syncVehicleMesh(car, dt);
          } else {
            steerToward(car, ex, ez, obj.speed, dt, deps);
          }
        } else {
          car.speed = 0;
          syncVehicleMesh(car, dt);
          if (Math.abs(car.speed) < 1) finish();
        }
      }
    },
    onCracked() {},
    failed(): string | null {
      if (doneFlag) return null;
      if (seated && deps.player && (deps.player.vehicle !== car || deps.player.seat !== SHOOT_SEAT)) {
        return 'You jumped out of the car';
      }
      if (car.exploded) return 'The car was wrecked';
      return null;
    },
    blips: (): Blip[] => (doneFlag ? [] : [{ x: car.x, z: car.z, color: BLIP_COLOR, quest: obj.hint }]),
    cracked: () => [],
    cleanup() {
      if (deps.player?.vehicle === car) deps.placePlayer(car.x + 3, car.z, car.yaw);
      const all: Vehicle[] = [car, ...everSpawned];
      for (const v of all) {
        if (deps.player?.vehicle === v) continue;
        const idx = deps.vehicles?.indexOf(v) ?? -1;
        if (idx >= 0) deps.vehicles?.splice(idx, 1);
        removeVehicle(deps.scene, v);
      }
      everSpawned.clear();
      chasers = [];
      wrecks.length = 0;
    },
  };
}
