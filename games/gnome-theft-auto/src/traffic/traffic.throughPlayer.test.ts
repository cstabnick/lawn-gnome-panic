// W5-1: no NPC car passes through the player's stopped car once the 20 full-physics slots are full (baseline: docs/roadmaps/gta-world-fill/wave5/w5-1/baseline.md).
import * as THREE from 'three';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { TRAFFIC, VEHICLES } from '../config';
import type { RoadNode, Vehicle, VehicleKind, World } from '../types';

const mockIds = vi.hoisted(() => ({ next: 1 }));

vi.mock('../vehicle/vehicles', async (importOriginal) => {
  const real = await importOriginal<typeof import('../vehicle/vehicles')>();
  const { VEHICLES: SPECS } = await import('../config');
  return {
    ...real,
    createVehicle: (_s: unknown, kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): Vehicle => ({
      id: mockIds.next++, kind, spec: SPECS[kind], x, y: 0, z, yaw, speed: 0, vy: 0, driver: 'none', tint: tint ?? 0,
      object: new THREE.Group(), rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0, look: {},
    }) as Vehicle,
    syncVehicleMesh: (v: Vehicle) => {
      v.object.position.set(v.x, v.y, v.z);
      v.object.rotation.set(0, v.yaw, 0, 'YXZ');
    },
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
const { collideVehicles } = await import('../vehicle/vehicles');
const { resetGhostIds } = await import('./trafficSim');
const { resetDirectorClock } = await import('./trafficDirectors');

function gridNodes(): RoadNode[] {
  const lines = [-180, -120, -60, 0, 60, 120, 180];
  const nodes: RoadNode[] = [];
  const at = (x: number, z: number): number => nodes.findIndex((n) => n.x === x && n.z === z);
  for (const x of lines) for (const z of lines) nodes.push({ id: nodes.length, x, z, links: [] });
  const link = (a: number, b: number): void => { nodes[a].links.push(b); nodes[b].links.push(a); };
  for (const x of lines) for (const z of lines) {
    if (x < 180) link(at(x, z), at(x + 60, z));
    if (z < 180) link(at(x, z), at(x, z + 60));
  }
  return nodes;
}
function tune(over: Partial<Record<keyof typeof TRAFFIC, number>>): () => void {
  const t = TRAFFIC as unknown as Record<string, number>;
  const old: Record<string, number> = {};
  for (const [k, v] of Object.entries(over)) { old[k] = t[k]; t[k] = v as number; }
  return () => { for (const [k, v] of Object.entries(old)) t[k] = v; };
}
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface GhostView { x: number; z: number; live: boolean; kind: VehicleKind; speed: number }

function run(seed: number) {
  const nodes = gridNodes();
  const world = { boxes: [], roads: { nodes, laneOffset: 2.5 }, half: 600 } as unknown as World;
  onTestFinished(tune({ minCars: 64, maxCars: 64 }));
  const rnd = vi.spyOn(Math, 'random');
  resetDirectorClock();
  resetGhostIds();
  mockIds.next = 1;
  rnd.mockImplementation(seededRandom(seed));
  onTestFinished(() => { rnd.mockRestore(); resetDirectorClock(); });
  const traffic = createTraffic(new THREE.Scene(), world);
  const vehicles: Vehicle[] = [];
  const dt = 1 / 30;
  const px = -2.5;
  const pz = 30;
  for (let i = 0; i < 6; i++) traffic.update(dt, vehicles, world, px, pz);
  const player = { ...vehicles[0], id: 9000, driver: 'player', x: px, z: pz, yaw: 0, speed: 0, object: new THREE.Group() } as Vehicle;
  vehicles.push(player);
  const ghosts = traffic.debugGhosts!() as unknown as GhostView[];
  let worstLive = Infinity, worstGhost = Infinity, liveFrames = 0, ghostFrames = 0, maxLive = 0, queued = 0;
  for (let step = 0; step < 120 * 30; step++) {
    traffic.update(dt, vehicles, world, px, pz);
    collideVehicles(vehicles, dt);
    player.x = px; player.z = pz; player.speed = 0;
    let live = 0;
    let lf = false, gf = false;
    for (const v of vehicles) {
      if (v === player || v.driver !== 'npc') continue;
      live++;
      const sep = Math.hypot(v.x - px, v.z - pz) - v.spec.radius - player.spec.radius;
      worstLive = Math.min(worstLive, sep);
      if (sep < 0) lf = true;
    }
    for (const g of ghosts) {
      if (g.live) continue;
      const sep = Math.hypot(g.x - px, g.z - pz) - VEHICLES[g.kind].radius - player.spec.radius;
      worstGhost = Math.min(worstGhost, sep);
      if (sep < 0) gf = true;
      if (sep < 12 && g.speed < 0.5) queued++;
    }
    if (lf) liveFrames++;
    if (gf) ghostFrames++;
    maxLive = Math.max(maxLive, live);
  }
  return { worstLive, worstGhost, liveFrames, ghostFrames, maxLive, queued };
}

describe('NPC cars and the player\'s stopped car (W5-1)', () => {
  it('120 s with the 20 full-physics slots full: no off-screen car drives through the stopped car, and they queue behind it', () => {
    let queued = 0;
    for (const seed of [1, 2, 3]) {
      const r = run(seed);
      // An off-screen car (ghost) never overlaps the player's car (before the fix it drove right through, down to -2.8 m).
      expect(r.worstGhost, `seed ${seed} ghost`).toBeGreaterThanOrEqual(0);
      // A live car crawling round it may brush the radius circles (a pass-around, under 0.75 m), never drive through.
      expect(r.worstLive, `seed ${seed} live`).toBeGreaterThan(-0.75);
      expect(r.maxLive).toBeLessThanOrEqual(TRAFFIC.maxLive);
      expect(r.maxLive).toBe(TRAFFIC.maxLive);
      queued += r.queued;
    }
    expect(queued).toBeGreaterThan(0);
  }, 300_000);
});
