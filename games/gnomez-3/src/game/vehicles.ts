// E8.1 Vehicles and wrecks: the kinds (a subset of Gnome Theft Auto's ground vehicles, same numbers), wrecks found in yards,
// condition, fuel (Black Dew), repair with mats, engine noise into the scent plane.
// Scene-local metres (the same space as PlayerState.pos): X = local tile x * 2, Z = local tile y * 2; forward = (sin yaw, cos yaw).
// The foundation (types and VEHICLE_SPECS) is final; the function bodies are filled by E8.1.
import type { KernelViews } from '../sim/kernelStream';
import type { Lot } from '../world/types';
import type { Box } from '../view/buildings';
import { count, remove, type Inventory, type Ctx } from './inventory';
import { stampNoise } from './combat';

export type VehicleKind = 'push-bike' | 'ride-on' | 'zero-turn' | 'golf-cart' | 'pot-rod' | 'ranger-buggy' | 'euro-hatch' | 'hoa-van';
export const VEHICLE_KINDS: readonly VehicleKind[] = ['push-bike', 'ride-on', 'zero-turn', 'golf-cart', 'pot-rod', 'ranger-buggy', 'euro-hatch', 'hoa-van'];

/** Forked from games/gnome-theft-auto/src/config.ts VEHICLES (same numbers: GTA Casual feel parity depends on them). */
export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  /** @lawn/prefabs id of the body. */
  prefab: string;
  /** Scale applied to the prefab model (root unscaled). */
  scale: number;
  /** Forward top speed, m/s. Reverse is 40% of it. */
  maxSpeed: number;
  accel: number;
  /** Bounding radius (about half the length). The collision capsule is halfWidth + 0.05 wide. */
  radius: number;
  halfWidth: number;
  /** Where the rider's feet go, vehicle-root local space (after scaling). */
  seat: [number, number, number];
  mass: number;
  /** Closed cabin (the driver is hidden), else open. */
  closed: boolean;
  /** Tint the prefab with Vehicle.tint (mowers and carts only). */
  tinted: boolean;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  'push-bike': { kind: 'push-bike', name: 'Push-Mower Bike', prefab: 'push-mower-bike', scale: 1.6, maxSpeed: 20, accel: 17.5, radius: 0.9, halfWidth: 0.6, seat: [0, 0.3, -0.6], mass: 1, closed: false, tinted: true },
  'ride-on': { kind: 'ride-on', name: 'Ride-On Mower', prefab: 'ride-on-mower', scale: 1.5, maxSpeed: 25, accel: 12.5, radius: 1.4, halfWidth: 1.05, seat: [0, 0.42, -0.52], mass: 2, closed: false, tinted: true },
  'zero-turn': { kind: 'zero-turn', name: 'Zero-Turn Racer', prefab: 'zero-turn-mower', scale: 1.5, maxSpeed: 34, accel: 20, radius: 1.4, halfWidth: 0.95, seat: [0, 0.45, -0.45], mass: 2, closed: false, tinted: true },
  'golf-cart': { kind: 'golf-cart', name: 'Putting-Green Cart', prefab: 'golf-cart', scale: 1.3, maxSpeed: 21, accel: 11, radius: 1.5, halfWidth: 1.04, seat: [0.42, 0.72, -0.3], mass: 1.8, closed: false, tinted: true },
  'pot-rod': { kind: 'pot-rod', name: 'Pot Rod', prefab: 'gta-pot-rod', scale: 1.5, maxSpeed: 13, accel: 7, radius: 1.2, halfWidth: 0.58, seat: [0, 0.39, -0.08], mass: 1.6, closed: false, tinted: false },
  'ranger-buggy': { kind: 'ranger-buggy', name: 'Unmown Ranger Buggy', prefab: 'gta-ranger-buggy', scale: 1.6, maxSpeed: 21, accel: 12, radius: 1.1, halfWidth: 0.66, seat: [0.256, 0.496, 0.004], mass: 1.6, closed: false, tinted: false },
  'euro-hatch': { kind: 'euro-hatch', name: 'Petit Pois', prefab: 'gta-euro-hatch', scale: 1.8, maxSpeed: 24, accel: 13, radius: 1.1, halfWidth: 0.76, seat: [0.27, 0.4, -0.14], mass: 2.2, closed: true, tinted: false },
  'hoa-van': { kind: 'hoa-van', name: 'HOA Code-Enforcement Van', prefab: 'hoa-van', scale: 1.8, maxSpeed: 27, accel: 13, radius: 2.1, halfWidth: 1.19, seat: [0, 0.94, 0.63], mass: 4.5, closed: true, tinted: false },
};

/** One vehicle in the world. Position is scene-local metres; y is the ground height under the object origin. */
export interface Vehicle {
  /** Stable for the life of the world: derived from the lot id and a slot, never reused. */
  id: number;
  kind: VehicleKind;
  x: number; y: number; z: number;
  yaw: number;
  /** Orientation of the chassis (stepChassis writes it; a parked vehicle has the yaw-only quaternion). */
  qx: number; qy: number; qz: number; qw: number;
  /** Forward speed, m/s (negative = reversing). */
  speed: number;
  /** Condition 0..1. 0 = a wreck (cannot be driven). Crashes lower it. */
  hp: number;
  /** Black Dew in the tank, 0..1. 0 = dry (cannot be driven). */
  fuel: number;
  /** True until it has been repaired once with mats. A wreck has hp <= 0.25 and stays parked. */
  wreck: boolean;
  /** Player uid driving it, or -1. */
  driver: number;
  /** Body tint (0xRRGGBB) for tinted kinds. */
  tint: number;
  /** Spin of the wheels (rad, view only) and visual steer (-1..1, view only): stepChassis writes both. */
  wheelSpin: number;
  steerVis: number;
  /** Seconds since the engine last stamped noise (engineNoise owns it). */
  noiseT: number;
}

/** What the vehicle store keeps and the play loop reads. */
export interface VehicleStore {
  /** Every vehicle that exists (parked wrecks, the one being driven, abandoned ones). */
  list(): Vehicle[];
  get(id: number): Vehicle | undefined;
  /** Put a vehicle into the store (test helper, and later vehicles brought in from outside). */
  add(v: Vehicle): void;
  /** Create the wrecks for lots not seen before (deterministic from `seed` and lot ids; never twice for one lot). `colliders` keeps them out of walls. */
  sync(lots: readonly Lot[], originX: number, originY: number, seed: number, colliders: readonly Box[]): void;
  /** The window shifted: add (dxM, dzM) to every vehicle's x and z. */
  rebase(dxM: number, dzM: number): void;
  /** Nearest vehicle to (x, z) within maxM that nobody drives, or null. */
  nearest(x: number, z: number, maxM: number): Vehicle | null;
}

/** Mats a wreck needs to be repaired, by mass: 2 for mass <= 2, 3 for <= 3, else 5. */
export function repairCost(kind: VehicleKind): number {
  const m = VEHICLE_SPECS[kind].mass;
  return m <= 2 ? 2 : m <= 3 ? 3 : 5;
}
/** Black Dew cans to fill a dry tank. One can gives 0.5 of a tank. */
export const FUEL_PER_CAN = 0.5;
/** Impact speed (m/s into a wall) under which nothing is damaged, and the scale: hp -= (impact - CRASH_MIN) / CRASH_SCALE. */
export const CRASH_MIN = 5;
export const CRASH_SCALE = 45;

const MOWER_TINTS = [0xd94a3a, 0x3a7bd9, 0x3ad98a, 0xd9c23a] as const;
/** Share of lots that start with a wreck in their yard. E12.11: was 0.4 (two yards in five: a mower in every street, too many to be a find); about one yard in five still puts a wreck within a block of any house, and each needs mats to run. */
const WRECK_CHANCE = 0.2;
/** Spawn weights by kind (out of 100). */
const KIND_WEIGHTS: readonly [VehicleKind, number][] = [
  ['ride-on', 25], ['push-bike', 20], ['golf-cart', 15], ['pot-rod', 12], ['ranger-buggy', 10], ['zero-turn', 8], ['euro-hatch', 6], ['hoa-van', 4],
];
/** Samples along the chassis axis for the capsule-vs-box test. */
const CAPSULE_SAMPLES = 32;

function clamp01(v: number): number { return v < 0 ? 0 : v > 1 ? 1 : v; }

/** Deterministic hash of three integers, in [0, 1). */
function unit(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul(c | 0, 0xc2b2ae3d);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function pickKind(u: number): VehicleKind {
  let acc = 0;
  for (const [kind, w] of KIND_WEIGHTS) {
    acc += w;
    if (u * 100 < acc) return kind;
  }
  return KIND_WEIGHTS[KIND_WEIGHTS.length - 1][0];
}

/** True when a capsule (radius halfWidth + 0.05, axis along yaw, half-length radius) at (x, z) overlaps no box (XZ only: conservative). */
function capsuleClear(x: number, z: number, yaw: number, spec: VehicleSpec, colliders: readonly Box[]): boolean {
  const r = spec.halfWidth + 0.05;
  const hl = spec.radius;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (const b of colliders) {
    for (let i = 0; i <= CAPSULE_SAMPLES; i++) {
      const s = -hl + (2 * hl * i) / CAPSULE_SAMPLES;
      const px = x + fx * s, pz = z + fz * s;
      const dx = Math.max(b.minX - px, 0, px - b.maxX);
      const dz = Math.max(b.minZ - pz, 0, pz - b.maxZ);
      if (dx * dx + dz * dz <= r * r) return false;
    }
  }
  return true;
}

/** A parked spot in the yard on the lot's door side (between the building and the lot edge), or null when none is clear. */
function yardSpot(lot: Lot, spec: VehicleSpec, seed: number, colliders: readonly Box[]): { x: number; z: number; yaw: number } | null {
  const ox = lot.x * 2, oz = lot.y * 2;
  const W = lot.w * 2, D = lot.h * 2;
  const alongX = lot.door === 0 || lot.door === 2; // the door edge runs along X
  const yaw = alongX ? Math.PI / 2 : 0;
  const minDepth = spec.radius + 0.3;
  const maxDepth = Math.min(W, D) * 0.5;
  for (let a = 0; a < 6; a++) {
    const depth = minDepth + a * 0.5 + 0.3 * unit(seed, lot.id, 20 + a);
    if (depth > maxDepth) break;
    const t = 0.2 + 0.6 * unit(seed, lot.id, 30 + a);
    let x: number, z: number;
    switch (lot.door) {
      case 0: x = ox + W * t; z = oz + depth; break;
      case 2: x = ox + W * t; z = oz + D - depth; break;
      case 1: x = ox + W - depth; z = oz + D * t; break;
      default: x = ox + depth; z = oz + D * t; break;
    }
    if (capsuleClear(x, z, yaw, spec, colliders)) return { x, z, yaw };
  }
  return null;
}

export function createVehicleStore(): VehicleStore {
  const byId = new Map<number, Vehicle>();
  const seen = new Set<number>();
  return {
    list: () => Array.from(byId.values()),
    get: (id) => byId.get(id),
    add: (v) => { byId.set(v.id, v); },
    sync(lots, _originX, _originY, seed, colliders) {
      for (const lot of lots) {
        if (seen.has(lot.id)) continue;
        seen.add(lot.id);
        if (lot.zone === 'park' || lot.landmark) continue;
        if (unit(seed, lot.id, 0) >= WRECK_CHANCE) continue;
        const kind = pickKind(unit(seed, lot.id, 1));
        const spot = yardSpot(lot, VEHICLE_SPECS[kind], seed, colliders);
        if (!spot) continue;
        const id = lot.id * 4; // slot 0
        byId.set(id, makeVehicle(id, kind, spot.x, spot.z, spot.yaw, { wreck: true }));
      }
    },
    rebase(dxM, dzM) {
      for (const v of byId.values()) { v.x += dxM; v.z += dzM; }
    },
    nearest(x, z, maxM) {
      let best: Vehicle | null = null;
      let bestD = Infinity;
      const max2 = maxM * maxM;
      for (const v of byId.values()) {
        if (v.driver >= 0) continue;
        const d = (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z);
        if (d <= max2 && d < bestD) { bestD = d; best = v; }
      }
      return best;
    },
  };
}

/** A parked, new vehicle (not a wreck unless `wreck`): used by tests and by the store. */
export function makeVehicle(id: number, kind: VehicleKind, x: number, z: number, yaw: number, o: { wreck?: boolean; fuel?: number; tint?: number; y?: number } = {}): Vehicle {
  const wreck = o.wreck === true;
  return {
    id, kind, x, y: o.y ?? 0, z, yaw,
    qx: 0, qy: Math.sin(yaw / 2), qz: 0, qw: Math.cos(yaw / 2),
    speed: 0,
    hp: wreck ? 0.2 : 1,
    fuel: o.fuel ?? (wreck ? 0 : 0.5),
    wreck,
    driver: -1,
    tint: o.tint ?? MOWER_TINTS[Math.abs(id) % MOWER_TINTS.length],
    wheelSpin: 0, steerVis: 0, noiseT: 0,
  };
}

function needsMats(n: number): string { return `Needs ${n} ${n === 1 ? 'mat' : 'mats'}.`; }

/** Needs `mats` in the bag (repairCost). On success: wreck false, hp 0.6, fuel unchanged, mats removed. */
export function repair(v: Vehicle, inv: Inventory, ctx: Ctx): { ok: boolean; message: string } {
  const name = VEHICLE_SPECS[v.kind].name;
  if (!v.wreck) {
    if (v.hp >= 1) return { ok: false, message: 'It runs fine.' };
    if (count(inv, 'mats', ctx) < 1) return { ok: false, message: needsMats(1) };
    remove(inv, 'mats', 1, ctx);
    v.hp = Math.min(1, v.hp + 0.4);
    return { ok: true, message: `Patched the ${name}.` };
  }
  const cost = repairCost(v.kind);
  if (count(inv, 'mats', ctx) < cost) return { ok: false, message: needsMats(cost) };
  remove(inv, 'mats', cost, ctx);
  v.wreck = false;
  v.hp = 0.6;
  return { ok: true, message: `Repaired the ${name}.` };
}

/** Needs one 'black-dew' in the bag and a tank that is not full. On success: fuel += FUEL_PER_CAN (cap 1), one can removed. */
export function refuel(v: Vehicle, inv: Inventory, ctx: Ctx): { ok: boolean; message: string } {
  if (v.fuel >= 1) return { ok: false, message: 'Tank is full.' };
  if (count(inv, 'black-dew', ctx) < 1) return { ok: false, message: 'Needs Black Dew.' };
  remove(inv, 'black-dew', 1, ctx);
  v.fuel = Math.min(1, v.fuel + FUEL_PER_CAN);
  return { ok: true, message: 'Poured in Black Dew.' };
}

/** Burn fuel for dt seconds at throttle 0..1 (0.004 of a tank per second at full throttle, 0.0005 idling). Returns true when the tank just ran dry. */
export function burn(v: Vehicle, dt: number, throttle: number): boolean {
  const before = v.fuel;
  const rate = 0.0005 + 0.0035 * clamp01(throttle);
  v.fuel = Math.max(0, v.fuel - Math.max(0, dt) * rate);
  return before > 0 && v.fuel === 0;
}

/** Apply a wall impact (m/s into the wall): hp -= (impact - CRASH_MIN) / CRASH_SCALE when above CRASH_MIN. Returns the hp lost. */
export function crash(v: Vehicle, impact: number): number {
  if (impact <= CRASH_MIN) return 0;
  const lost = (impact - CRASH_MIN) / CRASH_SCALE;
  v.hp = Math.max(0, v.hp - lost);
  if (v.hp <= 0.25) v.wreck = true;
  return lost;
}

/** Damage stage 0..3 for the prefab (setPrefabDamage): hp > 0.75 -> 0, > 0.5 -> 1, > 0.25 -> 2, else 3. */
export function damageStage(v: Vehicle): number {
  if (v.hp > 0.75) return 0;
  if (v.hp > 0.5) return 1;
  if (v.hp > 0.25) return 2;
  return 3;
}

/** While an engine runs (driver >= 0 and fuel > 0), stamp noise into the scent plane every 0.5 s: radius 4 + 0.6 * |speed| tiles. Uses `stampNoise` from combat.ts. */
export function engineNoise(v: Vehicle, views: KernelViews, dt: number): void {
  if (v.driver < 0 || v.fuel <= 0) return;
  v.noiseT += dt;
  if (v.noiseT < 0.5) return;
  v.noiseT = 0;
  stampNoise(views, Math.floor(v.x / 2), Math.floor(v.z / 2), 4 + 0.6 * Math.abs(v.speed));
}
