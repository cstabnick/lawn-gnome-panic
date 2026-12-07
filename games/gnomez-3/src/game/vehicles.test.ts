import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import type { Lot } from '../world/types';
import type { Box } from '../view/buildings';
import { add, count, createInventory } from './inventory';
import type { Ctx } from './inventory';
import {
  CRASH_MIN, CRASH_SCALE, FUEL_PER_CAN, VEHICLE_KINDS, VEHICLE_SPECS, burn, crash, createVehicleStore, damageStage,
  engineNoise, makeVehicle, refuel, repair, repairCost, type Vehicle,
} from './vehicles';

const UID = 7;
const scent = new Uint8Array(2048 * 2048);

/** A ctx whose player agent (slot 1) carries the mats plane; other items live in the bag. */
function makeCtx(): Ctx {
  const views = {
    agUid: new Uint32Array([0, UID, 0, 0]),
    agInvMats: new Uint8Array(4),
  } as unknown as KernelViews;
  return { views, uid: UID };
}

function makeViews(): KernelViews {
  scent.fill(0);
  return { scent } as unknown as KernelViews;
}

function lot(id: number, over: Partial<Lot> = {}): Lot {
  return { id, x: 10 + (id % 37) * 12, y: 10 + Math.floor(id / 37) * 12, w: 10, h: 10, zone: 'res', door: (id % 4) as 0 | 1 | 2 | 3, seed: id * 7919 + 3, landmark: null, ...over };
}

function lots(n: number, base = 1): Lot[] {
  return Array.from({ length: n }, (_, i) => lot(base + i));
}

/** True when the vehicle's capsule comes within the box (XZ), with slack. */
function capsuleOverlaps(v: Vehicle, b: Box): boolean {
  const spec = VEHICLE_SPECS[v.kind];
  const r = spec.halfWidth + 0.05;
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  for (let i = 0; i <= 64; i++) {
    const s = -spec.radius + (2 * spec.radius * i) / 64;
    const px = v.x + fx * s, pz = v.z + fz * s;
    const dx = Math.max(b.minX - px, 0, px - b.maxX);
    const dz = Math.max(b.minZ - pz, 0, pz - b.maxZ);
    // 0.1 m slack: the store samples the axis more coarsely.
    if (Math.sqrt(dx * dx + dz * dz) < r - 0.1) return true;
  }
  return false;
}

describe('makeVehicle', () => {
  it('builds a driveable parked vehicle with defaults', () => {
    const v = makeVehicle(12, 'ride-on', 4, 6, Math.PI / 2);
    expect(v.hp).toBe(1);
    expect(v.fuel).toBe(0.5);
    expect(v.wreck).toBe(false);
    expect(v.driver).toBe(-1);
    expect(v.speed).toBe(0);
    expect(v.y).toBe(0);
    expect(v.noiseT).toBe(0);
    expect(v.wheelSpin).toBe(0);
    expect(v.steerVis).toBe(0);
    expect(v.qx).toBe(0);
    expect(v.qz).toBe(0);
    expect(v.qy).toBeCloseTo(Math.sin(Math.PI / 4));
    expect(v.qw).toBeCloseTo(Math.cos(Math.PI / 4));
    expect([0xd94a3a, 0x3a7bd9, 0x3ad98a, 0xd9c23a]).toContain(v.tint);
  });

  it('makes a wreck with hp 0.2 and no fuel', () => {
    const v = makeVehicle(3, 'pot-rod', 0, 0, 0, { wreck: true });
    expect(v.wreck).toBe(true);
    expect(v.hp).toBe(0.2);
    expect(v.fuel).toBe(0);
  });

  it('takes an explicit tint and height', () => {
    const v = makeVehicle(3, 'hoa-van', 0, 0, 0, { tint: 0x123456, y: 1.5 });
    expect(v.tint).toBe(0x123456);
    expect(v.y).toBe(1.5);
  });
});

describe('createVehicleStore', () => {
  it('is deterministic for a fixed seed', () => {
    const ls = lots(200);
    const a = createVehicleStore();
    const b = createVehicleStore();
    a.sync(ls, 0, 0, 42, []);
    b.sync(ls, 0, 0, 42, []);
    const pa = a.list().map((v) => [v.id, v.kind, v.x, v.z, v.yaw]);
    const pb = b.list().map((v) => [v.id, v.kind, v.x, v.z, v.yaw]);
    expect(pa.length).toBeGreaterThan(0);
    expect(pa).toEqual(pb);
  });

  it('is idempotent on a second sync with the same lots', () => {
    const ls = lots(200);
    const s = createVehicleStore();
    s.sync(ls, 0, 0, 42, []);
    const before = s.list().map((v) => [v.id, v.x, v.z]);
    s.sync(ls, 0, 0, 42, []);
    expect(s.list().map((v) => [v.id, v.x, v.z])).toEqual(before);
  });

  it('gives ids lot.id * 4 and makes every vehicle a wreck', () => {
    const s = createVehicleStore();
    s.sync(lots(200), 0, 0, 1, []);
    for (const v of s.list()) {
      expect(v.id % 4).toBe(0);
      expect(v.wreck).toBe(true);
      expect(v.hp).toBe(0.2);
      expect(s.get(v.id)).toBe(v);
    }
  });

  it('skips park and landmark lots', () => {
    const s = createVehicleStore();
    s.sync(lots(200).map((l) => ({ ...l, zone: 'park' as const })), 0, 0, 5, []);
    expect(s.list()).toHaveLength(0);
    const t = createVehicleStore();
    t.sync(lots(200).map((l) => ({ ...l, landmark: 'site:tower' })), 0, 0, 5, []);
    expect(t.list()).toHaveLength(0);
  });

  it('places roughly 40% of lots over 200 lots', () => {
    const s = createVehicleStore();
    s.sync(lots(200), 0, 0, 9, []);
    const share = s.list().length / 200;
    expect(share).toBeGreaterThanOrEqual(0.25);
    expect(share).toBeLessThanOrEqual(0.55);
  });

  it('keeps every kind in the spawn list reachable', () => {
    const s = createVehicleStore();
    s.sync(lots(2000), 0, 0, 11, []);
    const kinds = new Set(s.list().map((v) => v.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(6);
    for (const k of kinds) expect(VEHICLE_KINDS).toContain(k);
  });

  it('places no wreck overlapping a collider box', () => {
    const ls = lots(200);
    const free = createVehicleStore();
    free.sync(ls, 0, 0, 21, []);
    // A box across the middle of every lot, leaving only the edges free.
    const boxes: Box[] = ls.map((l) => ({
      minX: l.x * 2 + 3, maxX: l.x * 2 + l.w * 2 - 3,
      minZ: l.y * 2 + 3, maxZ: l.y * 2 + l.h * 2 - 3,
      minY: 0, maxY: 3,
    }));
    const s = createVehicleStore();
    s.sync(ls, 0, 0, 21, boxes);
    for (const v of s.list()) for (const b of boxes) expect(capsuleOverlaps(v, b)).toBe(false);
    // Boxes do reduce the count: a wreck needs a clear spot.
    expect(s.list().length).toBeLessThanOrEqual(free.list().length);
  });

  it('places no wreck when a box covers the whole lot', () => {
    const l = lot(77);
    const s = createVehicleStore();
    s.sync([l], 0, 0, 3, [{ minX: l.x * 2, maxX: l.x * 2 + 20, minZ: l.y * 2, maxZ: l.y * 2 + 20, minY: 0, maxY: 3 }]);
    expect(s.list()).toHaveLength(0);
  });

  it('rebase shifts x and z of every vehicle', () => {
    const s = createVehicleStore();
    s.sync(lots(100), 0, 0, 4, []);
    const before = s.list().map((v) => [v.id, v.x, v.z]);
    s.rebase(10, -6);
    for (const [id, x, z] of before) {
      const v = s.get(id as number)!;
      expect(v.x).toBeCloseTo((x as number) + 10);
      expect(v.z).toBeCloseTo((z as number) - 6);
    }
  });

  it('nearest finds the closest vehicle in range and skips driven ones', () => {
    const s = createVehicleStore();
    s.sync(lots(200), 0, 0, 8, []);
    const v = s.list()[0];
    expect(s.nearest(v.x + 0.1, v.z, 5)).toBe(v);
    v.driver = 2;
    expect(s.nearest(v.x + 0.1, v.z, 5)).not.toBe(v);
    expect(s.nearest(1e6, 1e6, 5)).toBeNull();
  });
});

describe('repair', () => {
  it('costs repairCost mats and turns a wreck into a running vehicle', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    const v = makeVehicle(4, 'hoa-van', 0, 0, 0, { wreck: true });
    expect(repairCost(v.kind)).toBe(5);
    add(inv, 'mats', 5, ctx);
    const r = repair(v, inv, ctx);
    expect(r).toEqual({ ok: true, message: `Repaired the ${VEHICLE_SPECS['hoa-van'].name}.` });
    expect(count(inv, 'mats', ctx)).toBe(0);
    expect(v.wreck).toBe(false);
    expect(v.hp).toBe(0.6);
    expect(v.fuel).toBe(0);
  });

  it('refuses without enough mats and keeps the bag', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    const v = makeVehicle(4, 'push-bike', 0, 0, 0, { wreck: true });
    add(inv, 'mats', 1, ctx);
    expect(repair(v, inv, ctx)).toEqual({ ok: false, message: 'Needs 2 mats.' });
    expect(count(inv, 'mats', ctx)).toBe(1);
    expect(v.wreck).toBe(true);
  });

  it('patches a running vehicle that is damaged for one mat', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    const v = makeVehicle(4, 'ride-on', 0, 0, 0);
    v.hp = 0.5;
    add(inv, 'mats', 1, ctx);
    expect(repair(v, inv, ctx).ok).toBe(true);
    expect(v.hp).toBeCloseTo(0.9);
    expect(count(inv, 'mats', ctx)).toBe(0);
  });

  it('says it runs fine when there is nothing to fix', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'mats', 5, ctx);
    const v = makeVehicle(4, 'ride-on', 0, 0, 0);
    expect(repair(v, inv, ctx)).toEqual({ ok: false, message: 'It runs fine.' });
    expect(count(inv, 'mats', ctx)).toBe(5);
  });
});

describe('refuel', () => {
  it('consumes one can and adds half a tank', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'black-dew', 2);
    const v = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 0 });
    expect(refuel(v, inv, ctx)).toEqual({ ok: true, message: 'Poured in Black Dew.' });
    expect(v.fuel).toBeCloseTo(FUEL_PER_CAN);
    expect(count(inv, 'black-dew')).toBe(1);
  });

  it('caps the tank at full', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'black-dew', 2);
    const v = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 0.8 });
    refuel(v, inv, ctx);
    expect(v.fuel).toBe(1);
  });

  it('refuses a full tank without using a can', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'black-dew', 1);
    const v = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 1 });
    expect(refuel(v, inv, ctx)).toEqual({ ok: false, message: 'Tank is full.' });
    expect(count(inv, 'black-dew')).toBe(1);
  });

  it('refuses without a can', () => {
    const inv = createInventory();
    const v = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 0 });
    expect(refuel(v, inv, makeCtx())).toEqual({ ok: false, message: 'Needs Black Dew.' });
    expect(v.fuel).toBe(0);
  });
});

describe('burn', () => {
  it('burns faster at full throttle than idling', () => {
    const idle = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 1 });
    const full = makeVehicle(5, 'ride-on', 0, 0, 0, { fuel: 1 });
    burn(idle, 10, 0);
    burn(full, 10, 1);
    expect(1 - idle.fuel).toBeCloseTo(0.005);
    expect(1 - full.fuel).toBeCloseTo(0.04);
    expect(full.fuel).toBeLessThan(idle.fuel);
  });

  it('returns true once, on the call that runs the tank dry', () => {
    const v = makeVehicle(4, 'ride-on', 0, 0, 0, { fuel: 0.01 });
    expect(burn(v, 3, 1)).toBe(true);
    expect(v.fuel).toBe(0);
    expect(burn(v, 3, 1)).toBe(false);
  });
});

describe('crash', () => {
  it('does nothing below CRASH_MIN', () => {
    const v = makeVehicle(4, 'ride-on', 0, 0, 0);
    expect(crash(v, CRASH_MIN)).toBe(0);
    expect(crash(v, CRASH_MIN - 1)).toBe(0);
    expect(v.hp).toBe(1);
    expect(v.wreck).toBe(false);
  });

  it('loses hp in proportion to the impact above CRASH_MIN', () => {
    const v = makeVehicle(4, 'ride-on', 0, 0, 0);
    const lost = crash(v, CRASH_MIN + CRASH_SCALE * 0.1);
    expect(lost).toBeCloseTo(0.1);
    expect(v.hp).toBeCloseTo(0.9);
    expect(v.wreck).toBe(false);
  });

  it('becomes a wreck at hp 0.25 or below', () => {
    const v = makeVehicle(4, 'ride-on', 0, 0, 0);
    crash(v, CRASH_MIN + CRASH_SCALE * 0.8);
    expect(v.hp).toBeCloseTo(0.2);
    expect(v.wreck).toBe(true);
  });
});

describe('damageStage', () => {
  it('maps hp to stages 0..3', () => {
    const at = (hp: number) => damageStage({ ...makeVehicle(1, 'ride-on', 0, 0, 0), hp });
    expect(at(1)).toBe(0);
    expect(at(0.76)).toBe(0);
    expect(at(0.75)).toBe(1);
    expect(at(0.51)).toBe(1);
    expect(at(0.5)).toBe(2);
    expect(at(0.26)).toBe(2);
    expect(at(0.25)).toBe(3);
    expect(at(0)).toBe(3);
  });
});

describe('engineNoise', () => {
  it('stamps scent only while driven with fuel', () => {
    const views = makeViews();
    const v = makeVehicle(4, 'ride-on', 100, 100, 0, { fuel: 0.5 });
    v.speed = 10;
    engineNoise(v, views, 1);
    expect(scent.some((x) => x > 0)).toBe(false); // not driven

    v.driver = UID;
    engineNoise(v, views, 0.2);
    expect(scent.some((x) => x > 0)).toBe(false); // under 0.5 s

    engineNoise(v, views, 0.4);
    expect(scent[50 * 2048 + 50]).toBeGreaterThan(0); // tile (50, 50) is the engine's tile
    expect(v.noiseT).toBe(0);

    const dry = makeVehicle(5, 'ride-on', 100, 100, 0, { fuel: 0 });
    dry.driver = UID;
    scent.fill(0);
    engineNoise(dry, views, 1);
    expect(scent.some((x) => x > 0)).toBe(false);
  });
});
