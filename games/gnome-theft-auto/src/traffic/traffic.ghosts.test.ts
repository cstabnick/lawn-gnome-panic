// A live NPC car meeting an off-screen car (a ghost, drawn as an impostor) brakes for it or goes round it, never through
// it (HB3, L119). The ghost is held parked on the live car's lane, kept out of the live tier (maxLive 0).
import * as THREE from 'three';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { TRAFFIC, VEHICLES } from '../config';
import type { RoadNode, Vehicle, VehicleKind, World } from '../types';

// Same light vehicle and gnome stand-ins as traffic.test.ts: the drivers only need a vehicle record and the physics.
vi.mock('../vehicle/vehicles', async (importOriginal) => {
  const real = await importOriginal<typeof import('../vehicle/vehicles')>();
  const { VEHICLES: SPECS } = await import('../config');
  let id = 1;
  return {
    ...real,
    createVehicle: (_s: unknown, kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): Vehicle => ({
      id: id++, kind, spec: SPECS[kind], x, y: 0, z, yaw, speed: 0, vy: 0, driver: 'none', tint: tint ?? 0,
      object: new THREE.Group(), rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0, look: {},
    }) as Vehicle,
    syncVehicleMesh: () => undefined,
    setVehicleLook: (v: Vehicle, look: unknown) => { (v as { look?: unknown }).look = look; },
    removeVehicle: () => undefined,
  };
});
(globalThis as { location?: { search: string } }).location ??= { search: '' };
vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../vehicle/driverHands', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../vehicle/driverHands')>()),
  clearHands: () => undefined,
}));
vi.mock('@lawn/gnome', () => ({ createGnomeModel: () => ({ object: new THREE.Group(), update: () => undefined }) }));
vi.mock('../npc/gnomes', () => ({ gnomeState: () => ({ position: new THREE.Vector3() }), randomTownLook: () => ({}), biomeLookFor: () => ({}) }));

const { createTraffic } = await import('./traffic');
const { setTerrainOptions, resetTerrainOptions } = await import('../terrain/terrain');

interface GhostView { from: number; to: number; t: number; x: number; z: number; yaw: number; speed: number; dwellT: number; kind: VehicleKind }

describe('live traffic and off-screen cars', () => {
  it('a live car comes up behind a parked ghost on its lane and never drives through it', () => {
    setTerrainOptions({ amplitude: 0, water: false });
    onTestFinished(() => resetTerrainOptions());
    const O = 3000;
    const nodes: RoadNode[] = [
      { id: 0, x: O, z: O, links: [1] },
      { id: 1, x: O, z: O + 400, links: [0] },
    ];
    const world = { boxes: [], roads: { nodes, laneOffset: 2.5 }, half: 6000 } as unknown as World;
    const t = TRAFFIC as unknown as Record<string, number>;
    const over = { liveRadius: 0, liveRadiusOut: 1e9, minCars: 1, maxCars: 1, maxLive: 0 };
    const old: Record<string, number> = {};
    for (const [k, v] of Object.entries(over)) { old[k] = t[k]; t[k] = v; }
    onTestFinished(() => { for (const [k, v] of Object.entries(old)) t[k] = v; });
    let s = 7;
    const rnd = vi.spyOn(Math, 'random').mockImplementation(() => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; });
    onTestFinished(() => rnd.mockRestore());

    const traffic = createTraffic(new THREE.Scene(), world);
    const vehicles: Vehicle[] = [];
    traffic.update(1 / 60, vehicles, world, O, O);
    const g = traffic.debugGhosts!()[0] as unknown as GhostView;
    expect(g).toBeDefined();
    // Parked 80 m up the lane (the lane is to the right of the road: x = O - 2.5 heading +z).
    const park = { from: 0, to: 1, t: 80, x: O - 2.5, z: O + 80, yaw: 0, speed: 0, dwellT: 1e6 };
    Object.assign(g, park);
    const [car] = traffic.spawnConvoy([0, 1], ['ride-on'], vehicles);
    const reach = car.spec.radius + VEHICLES[g.kind].radius;
    let closest = Infinity;
    for (let i = 0; i < 25 * 60; i++) {
      traffic.update(1 / 60, vehicles, world, O, O);
      Object.assign(g, park);
      closest = Math.min(closest, Math.hypot(car.x - g.x, car.z - g.z));
    }
    // It got there (it did not just stop far back) and kept clear of the parked car.
    expect(car.z).toBeGreaterThan(O + 60);
    expect(closest).toBeGreaterThan(reach - 0.3);
  }, 60_000);
});
