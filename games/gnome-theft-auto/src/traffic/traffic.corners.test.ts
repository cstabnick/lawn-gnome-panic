// NPC cars take corners in their lane (HB3, L119 "gnomes continue to regularly overshoot on turns"): live traffic on the
// real road graph round the Turfton grid, the Skyway ramps, a roundabout and Pardonlin's tight streets, measuring how far each
// car strays from its lane path (the lane line of the segment it is on and the one it came from). Both driving models are
// measured: the Casual sim chassis near the player (npcChassis.ts) and the arcade step for far cars, under every handling
// preset the player can pick (NPCs ignore it, so the numbers must not move).
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import type { RoadNode, Vehicle, VehicleKind, World } from '../types';
import { addSkywayRoads } from '../highways/roads';
import { resetGhostIds } from './trafficSim';
import { resetDirectorClock } from './trafficDirectors';
import { TRAFFIC } from '../config';

const mockIds = vi.hoisted(() => ({ next: 1 }));

// Light vehicle records (no meshes); the real physics, chassis and traffic code run.
vi.mock('../vehicle/vehicles', async (importOriginal) => {
  const real = await importOriginal<typeof import('../vehicle/vehicles')>();
  const { VEHICLES } = await import('../config');
  const { heightAt: land } = await import('../terrain/terrain');
  return {
    ...real,
    createVehicle: (_s: unknown, kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): Vehicle => ({
      id: mockIds.next++, kind, spec: VEHICLES[kind], x, y: land(x, z), z, yaw, speed: 0, vy: 0, driver: 'none', tint: tint ?? 0,
      object: new THREE.Group(), rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0, look: {},
    }) as Vehicle,
    syncVehicleMesh: () => undefined,
    setVehicleLook: (v: Vehicle, look: unknown) => { (v as { look?: unknown }).look = look; },
    removeVehicle: () => undefined,
  };
});
vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../vehicle/driverHands', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../vehicle/driverHands')>()),
  clearHands: () => undefined,
}));
vi.mock('@lawn/gnome', () => ({ createGnomeModel: () => ({ object: new THREE.Group(), update: () => undefined }) }));
vi.mock('../npc/gnomes', () => ({ gnomeState: () => ({ position: new THREE.Vector3() }), randomTownLook: () => ({}), biomeLookFor: () => ({}) }));

const LOADED_MS = 300_000;
let world: World;
let createTraffic: typeof import('./traffic').createTraffic;
let collideVehicles: typeof import('../vehicle/vehicles').collideVehicles;
let stepKnock: typeof import('../vehicle/vehicles').stepKnock;
let NPC_CHASSIS: Record<string, number>;
let setTune: (id: string) => unknown;
let getTune: () => { id: string };
let TUNE_IDS: string[];

beforeAll(async () => {
  installFakeDom();
  const { buildWorld } = await import('../worldBuild/world');
  world = buildWorld(new THREE.Scene(), undefined as unknown as THREE.WebGLRenderer);
  addSkywayRoads(world.roads);
  ({ createTraffic } = await import('./traffic'));
  ({ collideVehicles, stepKnock } = await import('../vehicle/vehicles'));
  NPC_CHASSIS = (await import('../vehicle/npcChassis')).NPC_CHASSIS as unknown as Record<string, number>;
  const sd = await import('../vehicle/simdrive');
  setTune = sd.setTune;
  getTune = sd.getTune;
  TUNE_IDS = sd.TUNES.map((t) => t.id);
}, LOADED_MS);

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The lane path's points at b between a -> b and b -> c: where the lane lines (the lane offset to the right of each) meet;
 * b's lane end without c; for a U-turn (a dead end) the end of one lane and the start of the other.
 */
function corners(a: RoadNode, b: RoadNode, c: RoadNode | undefined, off: number): { x: number; z: number }[] {
  const dir = (p: RoadNode, q: RoadNode) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: (q.x - p.x) / l, z: (q.z - p.z) / l }; };
  const d1 = dir(a, b);
  if (!c) return [{ x: b.x - d1.z * off, z: b.z + d1.x * off }];
  const d2 = dir(b, c);
  const cos = d1.x * d2.x + d1.z * d2.z;
  if (cos < Math.cos(2.4)) return [{ x: b.x - d1.z * off, z: b.z + d1.x * off }, { x: b.x - d2.z * off, z: b.z + d2.x * off }];
  const k = Math.min(2.5, 1 / Math.max(1e-3, 1 + cos));
  return [{ x: b.x + (-d1.z - d2.z) * off * k, z: b.z + (d1.x + d2.x) * off * k }];
}

/**
 * Distance from (x, z) to the lane path through `nodes` (the lane line of each segment, joined where the lane lines meet), and
 * how far of that is to the outside of the nearest bend (a car swinging wide), not cutting in.
 */
function pathDev(nodes: RoadNode[], off: number, x: number, z: number): { dev: number; wide: number } {
  const pts: { x: number; z: number }[] = [];
  const f = nodes[0], s1 = nodes[1];
  const l0 = Math.hypot(s1.x - f.x, s1.z - f.z) || 1;
  pts.push({ x: f.x - ((s1.z - f.z) / l0) * off, z: f.z + ((s1.x - f.x) / l0) * off });
  for (let i = 1; i < nodes.length; i++) pts.push(...corners(nodes[i - 1], nodes[i], nodes[i + 1], off));
  let dev = Infinity, wide = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len)));
    const d = Math.hypot(a.x + dx * u - x, a.z + dz * u - z);
    if (d >= dev) continue;
    dev = d;
    // Right of the segment is positive; the bend at the nearer end turns right (+) or left (-); the outside is the other side.
    const lat = (-(x - a.x) * dz + (z - a.z) * dx) / len;
    const k = u > 0.5 ? i + 1 : i;
    let turn = 0;
    if (k > 0 && k < pts.length - 1) {
      const p0 = pts[k - 1], p1 = pts[k], p2 = pts[k + 1];
      turn = Math.sign((p1.x - p0.x) * (p2.z - p1.z) - (p1.z - p0.z) * (p2.x - p1.x));
    }
    wide = turn === 0 ? d : Math.max(0, -turn * lat);
  }
  return { dev, wide };
}

interface CornerRun { max: number; p99: number; wide: number; wideP99: number; samples: number; worst: string; worstWide: string; turns: number }

/**
 * Live traffic round (fx, fz) for `seconds` of game time: every NPC car's distance from its lane path (the lane line of
 * its segment and of the one it came from), skipping cars pulling out, backing out, parked, blocked or bumped.
 * `chassis` true puts every car on the Casual sim chassis, false keeps every car on the arcade step.
 */
function cornerRun(fx: number, fz: number, seconds: number, chassis: boolean, seed = 3): CornerRun {
  resetDirectorClock();
  resetGhostIds();
  mockIds.next = 1;
  const rnd = vi.spyOn(Math, 'random').mockImplementation(lcg(seed));
  const savedT = { ...TRAFFIC };
  const savedC = { ...NPC_CHASSIS };
  try {
    Object.assign(TRAFFIC, { liveRadius: 200, liveRadiusOut: 230, simRadius: 220, minCars: 12, maxCars: 12, maxLive: 12 });
    Object.assign(NPC_CHASSIS, chassis ? { radius: 1e9, maxCars: 64 } : { radius: -1, maxCars: 0 });
    const traffic = createTraffic(new THREE.Scene(), world);
    const nodes = new Map<number, RoadNode>(world.roads.nodes.map((n) => [n.id, n]));
    const off = world.roads.laneOffset;
    const vehicles: Vehicle[] = [];
    const dt = 1 / 60;
    const prev = new Map<number, { from: number; to: number; seg: [number, number] | null; calm: number }>();
    const devs: number[] = [];
    const wides: number[] = [];
    let max = 0;
    let wideMax = 0;
    let worst = '';
    let worstWide = '';
    let turns = 0;
    for (let step = 0; step < seconds / dt; step++) {
      traffic.update(dt, vehicles, world, fx, fz);
      collideVehicles(vehicles, dt);
      stepKnock(vehicles, dt, world);
      for (const v of vehicles) {
        if (v.driver !== 'npc' || v.spec.boat || v.spec.flies) continue;
        const d = traffic.debugDriver?.(v.id);
        if (!d) continue;
        let p = prev.get(v.id);
        if (!p) { p = { from: d.from, to: d.to, seg: null, calm: 0 }; prev.set(v.id, p); }
        if (p.from !== d.from || p.to !== d.to) {
          p.seg = [p.from, p.to];
          p.from = d.from; p.to = d.to;
          turns++;
        }
        const busy = d.passing || d.reversing || d.visiting || d.blocked || !!v.knock || v.speed < 1;
        p.calm = busy ? 0 : p.calm + dt;
        if (p.calm < 1.5) continue;
        const a = nodes.get(d.from), b = nodes.get(d.to);
        if (!a || !b) continue;
        const chain: RoadNode[] = [];
        if (p.seg && p.seg[1] === a.id) { const pa = nodes.get(p.seg[0]); if (pa) chain.push(pa); }
        chain.push(a, b);
        const n = d.next !== null ? nodes.get(d.next) : undefined;
        if (n) chain.push(n);
        const r = pathDev(chain, off, v.x, v.z);
        devs.push(r.dev);
        wides.push(r.wide);
        const where = `${v.kind} at ${v.x.toFixed(1)},${v.z.toFixed(1)} t=${(step * dt).toFixed(1)} speed ${v.speed.toFixed(1)} seg ${d.from}->${d.to}`;
        if (r.dev > max) { max = r.dev; worst = where; }
        if (r.wide > wideMax) { wideMax = r.wide; worstWide = where; }
      }
    }
    devs.sort((x, y) => x - y);
    wides.sort((x, y) => x - y);
    return {
      max, p99: devs[Math.floor(devs.length * 0.99)] ?? 0, wide: wideMax, wideP99: wides[Math.floor(wides.length * 0.99)] ?? 0,
      samples: devs.length, worst, worstWide, turns,
    };
  } finally {
    Object.assign(TRAFFIC, savedT);
    Object.assign(NPC_CHASSIS, savedC);
    rnd.mockRestore();
    resetDirectorClock();
  }
}

/** The spots: the Turfton grid's 90-degree corners, the Skyway decks and ramps, a roundabout, Pardonlin's 7 m streets. */
const SPOTS = [
  ['turfton grid', 0, -60],
  ['skyway', 255, -60],
  ['trellis-cross roundabout', -950, -30],
  ['pardonlin', -1594, 153],
] as const;

/**
 * Lane path tolerance (m). A car may cut inside a corner a little (its arc, npcChassis/traffic CORNER_CUT 1.3 m) but never
 * swing out wide of its lane: before HB3 the Casual chassis cars were up to 23-36 m off (p99 12-23 m), arcade 2-7 m.
 */
const MAX_DEV = 2;
const P99_DEV = 1.5;
const MAX_WIDE = 1.2;
const P99_WIDE = 0.6;

describe('NPC cars take corners in their lane', () => {
  for (const [name, x, z] of SPOTS) {
    for (const chassis of [true, false]) {
      it(`${name}, ${chassis ? 'Casual sim chassis' : 'arcade step'}`, () => {
        const r = cornerRun(x, z, 90, chassis);
        console.log(`HB3 ${name} ${chassis ? 'sim' : 'arcade'}: max ${r.max.toFixed(2)} p99 ${r.p99.toFixed(2)} wide ${r.wide.toFixed(2)} wideP99 ${r.wideP99.toFixed(2)} samples ${r.samples} turns ${r.turns}
  worst ${r.worst}
  worst wide ${r.worstWide}`);
        expect(r.samples).toBeGreaterThan(2000);
        expect(r.turns).toBeGreaterThan(20);
        expect(r.p99).toBeLessThan(P99_DEV);
        expect(r.max).toBeLessThan(MAX_DEV);
        expect(r.wideP99).toBeLessThan(P99_WIDE);
        expect(r.wide).toBeLessThan(MAX_WIDE);
      }, LOADED_MS);
    }
  }

  it('the player handling preset does not change NPC driving', () => {
    const saved = getTune().id;
    onTestFinished(() => { setTune(saved); });
    const runs = TUNE_IDS.map((id) => { setTune(id); return cornerRun(0, -60, 20, true); });
    for (const r of runs) {
      expect(r.max).toBeCloseTo(runs[0].max, 6);
      expect(r.samples).toBe(runs[0].samples);
    }
  }, LOADED_MS);
});
