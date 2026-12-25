// Traffic collisions, pair by pair (HB3, L119 "some traffic collision doesn't work"): NPC cars on the Casual sim chassis
// (npcChassis.ts) and on the arcade step, against the player's car, each other, buildings and the other level of a Skyway
// deck. Real vehicles, the real chassis and the frame order app.ts uses: drive, collideVehicles, stepKnock.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AIRFIELD } from '../config';
import { capsuleGap, vehicleCapsule } from '../vehicle/collide';
import { resetTerrainOptions, setTerrainOptions } from '../terrain/terrain';
import type { Box, Vehicle, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { collideVehicles, createVehicle, stepKnock } = await import('../vehicle/vehicles');
const { createSimDrive, stepSimDrive } = await import('../vehicle/simdrive');
const { createNpcChassis, dropNpcChassis, npcChassisOf, stepNpcCar } = await import('../vehicle/npcChassis');

const DT = 1 / 60;
const scene = new THREE.Scene();
const worldWith = (boxes: Box[] = []): World => ({ boxes, half: 900, biomeAt: () => 'desert', airfield: AIRFIELD }) as unknown as World;

afterEach(() => resetTerrainOptions());

/** An NPC ride-on at (x, z) facing yaw, on the chassis (or the arcade step), already rolling at `speed`. */
function npc(x: number, z: number, yaw: number, speed: number, chassis: boolean): Vehicle {
  const v = createVehicle(scene, 'ride-on', x, z, yaw);
  v.driver = 'npc';
  v.speed = speed;
  if (chassis) createNpcChassis(v);
  return v;
}

/** The player's ride-on on the sim model at (x, z) facing yaw, rolling at `speed`. */
function player(x: number, z: number, yaw: number, speed: number): Vehicle {
  const v = createVehicle(scene, 'ride-on', x, z, yaw);
  v.driver = 'player';
  v.speed = speed;
  v.sim = createSimDrive(v);
  return v;
}

const gapOf = (a: Vehicle, b: Vehicle): number => {
  const ca = vehicleCapsule(a.spec), cb = vehicleCapsule(b.spec);
  return capsuleGap(a.x, a.z, a.yaw, ca, b.x, b.z, b.yaw, cb).dist - ca.r - cb.r;
};

/** Hold speed `keep` (a traffic driver braking to a stop uses keep 0) with the arcade-style command traffic sends. */
const hold = (v: Vehicle, keep: number) => ({ throttle: Math.max(-1, Math.min(1, keep > 0 ? (keep - v.speed) * 0.8 : -v.speed * 1.5)), steer: 0, lift: 0 });

/** Run the frame loop for `seconds`: NPCs drive, the player drives (holding throttle), then collisions and knocks. */
function run(world: World, cars: { v: Vehicle; keep: number }[], seconds: number, onFrame?: () => void): void {
  for (let i = 0; i < seconds / DT; i++) {
    for (const { v, keep } of cars) {
      if (v.driver === 'player') stepSimDrive(v, v.sim!, { moveX: 0, moveY: keep > 0 ? 1 : 0, lift: 0 } as never, DT, world);
      else stepNpcCar(v, hold(v, keep), DT, world);
    }
    const list = cars.map((c) => c.v);
    collideVehicles(list, DT);
    stepKnock(list, DT, world);
    onFrame?.();
  }
}

describe('traffic collisions', () => {
  it('the player rear-ending a stopped NPC chassis car shoves it forward and never passes through', () => {
    setTerrainOptions({ amplitude: 0, water: false });
    const world = worldWith();
    const stopped = npc(0, 0, 0, 0, true);
    const me = player(0, -6, 0, 12);
    let minGap = Infinity;
    let maxNpcSpeed = 0;
    run(world, [{ v: stopped, keep: 0 }, { v: me, keep: 12 }], 0.6, () => {
      minGap = Math.min(minGap, gapOf(stopped, me));
      maxNpcSpeed = Math.max(maxNpcSpeed, Math.hypot(npcChassisOf(stopped)!.ctrl.body.vel.x, npcChassisOf(stopped)!.ctrl.body.vel.z));
    });
    // The bump hands the stopped car real momentum (its chassis body moves), not just a positional nudge per frame.
    expect(maxNpcSpeed).toBeGreaterThan(4);
    expect(stopped.z).toBeGreaterThan(1.5);
    expect(me.z).toBeLessThan(stopped.z);
    expect(minGap).toBeGreaterThan(-0.35);
    dropNpcChassis(stopped);
  });

  it('a side hit on an NPC chassis car slides it sideways, and the slide is in its chassis (no stale knock left behind)', () => {
    setTerrainOptions({ amplitude: 0, water: false });
    const world = worldWith();
    const target = npc(0, 0, 0, 6, true);
    const me = player(-6, 0.5, Math.PI / 2, 12);
    let maxSide = 0;
    run(world, [{ v: target, keep: 6 }, { v: me, keep: 12 }], 0.5, () => {
      const b = npcChassisOf(target)!.ctrl.body;
      maxSide = Math.max(maxSide, b.vel.x);
    });
    expect(maxSide).toBeGreaterThan(2);
    run(world, [{ v: target, keep: 6 }], 2);
    expect(target.knock).toBeUndefined();
    dropNpcChassis(target);
  });

  for (const [name, ca, cb] of [['chassis vs chassis', true, true], ['chassis vs arcade', true, false], ['arcade vs arcade', false, false]] as const) {
    it(`two NPC cars head-on at 8 m/s each (${name}) bounce apart and never swap places`, () => {
      setTerrainOptions({ amplitude: 0, water: false });
      const world = worldWith();
      const a = npc(0, 0, 0, 8, ca);
      const b = npc(0.4, 7, Math.PI, 8, cb);
      let minGap = Infinity;
      run(world, [{ v: a, keep: 8 }, { v: b, keep: 8 }], 0.8, () => { minGap = Math.min(minGap, gapOf(a, b)); });
      expect(a.z).toBeLessThan(b.z);
      expect(minGap).toBeGreaterThan(-0.4);
      dropNpcChassis(a);
      dropNpcChassis(b);
    });
  }

  for (const chassis of [true, false]) {
    it(`an NPC ${chassis ? 'chassis' : 'arcade'} car driving into a wall stops at it`, () => {
      setTerrainOptions({ amplitude: 0, water: false });
      const wall: Box = { minX: -10, maxX: 10, minZ: 10, maxZ: 10.6, h: 4 };
      const world = worldWith([wall]);
      const v = npc(0, 0, 0, 10, chassis);
      let deepest = -Infinity;
      run(world, [{ v, keep: 10 }], 2, () => { deepest = Math.max(deepest, v.z + v.spec.radius - 10); });
      expect(v.z).toBeLessThan(10);
      expect(deepest).toBeLessThan(0.3);
      dropNpcChassis(v);
    });
  }

  it('a car on a Skyway deck and one on the street under it do not collide', () => {
    setTerrainOptions({ amplitude: 0, water: false });
    const a = npc(0, 0, 0, 8, false);
    const b = npc(0, 0.5, Math.PI, 8, false);
    b.y = a.y + 6;
    const before = { ax: a.x, az: a.z, bx: b.x, bz: b.z, as: a.speed, bs: b.speed };
    collideVehicles([a, b], DT);
    expect({ ax: a.x, az: a.z, bx: b.x, bz: b.z, as: a.speed, bs: b.speed }).toEqual(before);
  });

  it('a knock (an explosion, a mulch slick) on an NPC chassis car moves its chassis instead of being lost', () => {
    setTerrainOptions({ amplitude: 0, water: false });
    const world = worldWith();
    const v = npc(0, 0, 0, 0, true);
    v.knock = { x: 6, z: 0, spin: 2 };
    const yaw0 = v.yaw;
    run(world, [{ v, keep: 0 }], 0.5);
    expect(v.x).toBeGreaterThan(0.8);
    expect(Math.abs(v.yaw - yaw0)).toBeGreaterThan(0.1);
    dropNpcChassis(v);
  });
});
