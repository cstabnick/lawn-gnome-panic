// W4-2: the road through the Double Pot tunnel (street x = 120, between the two terracotta pot halves, z -111..-69) is
// drivable end to end in both directions on the real world's colliders. Drives the player's chassis (stepVehicle).
import '../questSim/globals';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { VehicleKind, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
(globalThis as { location?: { search: string } }).location ??= { search: '' };

const { buildWorld } = await import('../worldBuild/world');
const { createVehicle, stepVehicle } = await import('../vehicle/vehicles');
const { angleDiff } = await import('../vehicle/collide');
const { buildRooftops } = await import('../interiors/rooftopsBuild');

const ROAD_X = 120;
let world: World | null = null;
function getWorld(): World {
  if (!world) {
    world = buildWorld(new THREE.Scene(), undefined as unknown as THREE.WebGLRenderer);
    buildRooftops(new THREE.Scene(), world); // as app.ts does right after buildWorld: the slab's parapets become colliders
  }
  return world;
}

/** Drive `kind` along x = 120 from z = from to z = to; returns the z reached and the first z where it stalled. */
function drive(kind: VehicleKind, from: number, to: number): { reached: boolean; z: number; x: number } {
  const w = getWorld();
  const dir = Math.sign(to - from);
  const v = createVehicle(new THREE.Scene(), kind, ROAD_X, from, dir > 0 ? 0 : Math.PI);
  let stall = 0, last = from;
  for (let i = 0; i < 60 * 40; i++) {
    const want = Math.atan2(ROAD_X - v.x, dir * 10);
    const steer = Math.max(-1, Math.min(1, -angleDiff(want, v.yaw) * 2));
    stepVehicle(v, { throttle: 1, steer, lift: 0 }, 1 / 60, w);
    if (dir * (v.z - to) >= 0) return { reached: true, z: v.z, x: v.x };
    if (Math.abs(v.z - last) > 0.5) { last = v.z; stall = 0; } else if (++stall > 60 * 4) break;
  }
  return { reached: false, z: v.z, x: v.x };
}

describe('Double Pot tunnel road', () => {
  for (const kind of ['ride-on', 'hoa-van'] as VehicleKind[]) {
    it(`${kind} drives north through the tunnel`, () => {
      const r = drive(kind, -60, -125);
      expect(r, JSON.stringify(r)).toMatchObject({ reached: true });
    }, 60000);
    it(`${kind} drives south through the tunnel`, () => {
      const r = drive(kind, -125, -60);
      expect(r, JSON.stringify(r)).toMatchObject({ reached: true });
    }, 60000);
  }
});
