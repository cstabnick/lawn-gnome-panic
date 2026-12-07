// W2-1 route-follow probe: one NPC car drives three real planned routes (city, Ring Road, country road) in the whole
// world; per route it reports the worst lateral error from the planned lane centre and the stuck events.
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from './testing/fakeDom';
import type { Vehicle, VehicleKind, World } from './types';
import { addSkywayRoads } from './highways/roads';
import { planRoute } from './traffic/errands';
import { TRAFFIC } from './config';

vi.mock('./vehicle/vehicles', async (importOriginal) => {
  const real = await importOriginal<typeof import('./vehicle/vehicles')>();
  const { VEHICLES } = await import('./config');
  const { heightAt: land } = await import('./terrain/terrain');
  let next = 1;
  return {
    ...real,
    createVehicle: (_s: unknown, kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): Vehicle => ({
      id: next++, kind, spec: VEHICLES[kind], x, y: land(x, z), z, yaw, speed: 0, vy: 0, driver: 'none', tint: tint ?? 0,
      object: new THREE.Group(), rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0, look: {},
    }) as Vehicle,
    syncVehicleMesh: () => undefined,
    setVehicleLook: (v: Vehicle, look: unknown) => { (v as { look?: unknown }).look = look; },
    removeVehicle: () => undefined,
  };
});
vi.mock('./engine/audio', () => ({ play: () => undefined }));
vi.mock('./vehicle/driverHands', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./vehicle/driverHands')>()),
  clearHands: () => undefined,
}));
vi.mock('@lawn/gnome', () => ({ createGnomeModel: () => ({ object: new THREE.Group(), update: () => undefined }) }));
vi.mock('./npc/gnomes', () => ({ gnomeState: () => ({ position: new THREE.Vector3() }), randomTownLook: () => ({}), biomeLookFor: () => ({}) }));

const LOADED_MS = 600_000;
let world: World;
let createTraffic: typeof import('./traffic/traffic').createTraffic;

beforeAll(async () => {
  installFakeDom();
  const { buildWorld } = await import('./worldBuild/world');
  world = buildWorld(new THREE.Scene(), undefined as unknown as THREE.WebGLRenderer);
  addSkywayRoads(world.roads);
  ({ createTraffic } = await import('./traffic/traffic'));
}, LOADED_MS);

/** The ground road node nearest (x, z). */
function nodeNear(x: number, z: number): number {
  let best = -1;
  let bd = Infinity;
  for (const n of world.roads.nodes) {
    if (n.links.length === 0 || n.deck !== undefined || n.ring !== undefined) continue;
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bd) { bd = d; best = n.id; }
  }
  return best;
}

const ROUTES: { name: string; from: [number, number]; to: [number, number] }[] = [
  { name: 'city: west end to the east shops', from: [-120, -120], to: [120, 60] },
  { name: 'Ring Road: ring-nw to ring-se', from: [-346, -171], to: [200, 400] },
  { name: 'country road: town edge to Cloverfield Farms', from: [0, 250], to: [40, 570] },
];

const STUCK_SPEED = 1;
const STUCK_SECONDS = 3;

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

describe('NPC route following (probe)', () => {
  for (const kind of ['ride-on', 'zero-turn', 'combine'] as const) for (const r of ROUTES) {
    it(`${kind}: ${r.name}`, () => {
      const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      const saved = { ...TRAFFIC };
      Object.assign(TRAFFIC, { liveRadius: 1e9, liveRadiusOut: 1e9, minCars: 0, maxCars: 0, maxLive: 0 });
      onTestFinished(() => { rnd.mockRestore(); Object.assign(TRAFFIC, saved); });
      const nodes = world.roads.nodes;
      const byId = new Map(nodes.map((n) => [n.id, n] as const));
      const route = planRoute(nodes, nodeNear(...r.from), nodeNear(...r.to));
      expect(route).not.toBeNull();
      const path = route!;
      const off = world.roads.laneOffset;
      const lanes: { ax: number; az: number; bx: number; bz: number }[] = [];
      let routeLen = 0;
      for (let i = 0; i + 1 < path.length; i++) {
        const a = byId.get(path[i])!, b = byId.get(path[i + 1])!;
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        routeLen += len;
        const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
        lanes.push({ ax: a.x - dz * off, az: a.z + dx * off, bx: b.x - dz * off, bz: b.z + dx * off });
      }
      const traffic = createTraffic(new THREE.Scene(), world);
      const vehicles: Vehicle[] = [];
      const [car] = traffic.spawnConvoy(path, [kind], vehicles);
      const end = byId.get(path[path.length - 1])!;

      const dt = 1 / 30;
      let worst = 0, worstAt = '';
      let stuck = 0, still = 0, stuckAt = '';
      let reached = false, t = 0;
      const limit = Math.ceil((routeLen / 6 + 120) * 30);
      for (let step = 0; step < limit; step++) {
        traffic.update(dt, vehicles, world, car.x, car.z);
        t += dt;
        if (!vehicles.includes(car)) break;
        if (Math.hypot(car.x - end.x, car.z - end.z) < 14) { reached = true; break; }
        let e = Infinity;
        for (const l of lanes) e = Math.min(e, distToSeg(car.x, car.z, l.ax, l.az, l.bx, l.bz));
        if (e > worst) { worst = e; worstAt = `t=${t.toFixed(0)}s at ${car.x.toFixed(0)},${car.z.toFixed(0)}`; }
        if (Math.abs(car.speed) < STUCK_SPEED) {
          still += dt;
          if (still > STUCK_SECONDS && still - dt <= STUCK_SECONDS) { stuck++; stuckAt += ` [${car.x.toFixed(0)},${car.z.toFixed(0)} t=${t.toFixed(0)}s]`; }
        } else still = 0;
      }
      // eslint-disable-next-line no-console
      console.log(`ROUTEFOLLOW ${kind} / ${r.name}: nodes=${path.length} len=${routeLen.toFixed(0)}m worstErr=${worst.toFixed(2)}m (${worstAt}) stuck=${stuck}${stuckAt} reached=${reached} time=${t.toFixed(0)}s`);
      expect(worst).toBeLessThan(4);
      expect(stuck).toBe(0);
      expect(reached).toBe(true);
    }, LOADED_MS);
  }
});
