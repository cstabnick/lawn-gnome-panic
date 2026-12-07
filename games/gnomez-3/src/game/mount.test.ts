import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Box } from '../view/buildings';
import { add, createInventory, type Ctx } from './inventory';
import { newPlayer } from './types';
import { dismount, findMountable, interact, mountPrompt, seatWorld } from './mount';
import { repair, refuel, VEHICLE_SPECS, type Vehicle, type VehicleKind, type VehicleStore } from './vehicles';

vi.mock('./vehicles', async (orig) => ({
  ...(await orig<typeof import('./vehicles')>()),
  repair: vi.fn(),
  refuel: vi.fn(),
}));

const CTX = { views: {} as never, uid: 1 } as Ctx;

function veh(kind: VehicleKind, over: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 7, kind, x: 0, y: 0, z: 0, yaw: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed: 0,
    hp: 1, fuel: 0.5, wreck: false, driver: -1, tint: 0, wheelSpin: 0, steerVis: 0, noiseT: 0,
    ...over,
  };
}

function storeOf(...vs: Vehicle[]): VehicleStore {
  return {
    list: () => vs,
    get: (id) => vs.find((v) => v.id === id),
    add: (v) => { vs.push(v); },
    sync: () => {},
    rebase: () => {},
    nearest: (x, z, maxM) => {
      let best: Vehicle | null = null, bd = Infinity;
      for (const v of vs) {
        if (v.driver !== -1) continue;
        const d = Math.hypot(v.x - x, v.z - z);
        if (d <= maxM && d < bd) { best = v; bd = d; }
      }
      return best;
    },
  };
}

function box(x0: number, z0: number, x1: number, z1: number): Box {
  return { minX: x0, minY: 0, minZ: z0, maxX: x1, maxY: 2, maxZ: z1 };
}

const noTiles = (): boolean => false;
const flat = (): number => 0;

beforeEach(() => {
  vi.mocked(repair).mockReset();
  vi.mocked(refuel).mockReset();
});

describe('findMountable', () => {
  it('finds a vehicle within radius plus the mount range', () => {
    // push-bike radius 0.9, so the limit is 0.9 + 2.2 = 3.1 m from its centre
    const v = veh('push-bike');
    const p = newPlayer(1, 3.0, 0);
    expect(findMountable(storeOf(v), p)).toBe(v);
  });

  it('returns null when the player is out of range', () => {
    const v = veh('push-bike');
    expect(findMountable(storeOf(v), newPlayer(1, 3.5, 0))).toBeNull();
  });

  it('skips a vehicle that somebody already drives', () => {
    const v = veh('push-bike', { driver: 5 });
    expect(findMountable(storeOf(v), newPlayer(1, 1, 0))).toBeNull();
  });
});

describe('mountPrompt', () => {
  it('shows the repair cost for a wreck, keyboard and coarse', () => {
    const inv = createInventory();
    const v = veh('push-bike', { wreck: true, hp: 0.2, fuel: 0 });
    expect(mountPrompt(v, inv, CTX, false)).toBe('Press F: Repair (needs 2 mats)');
    expect(mountPrompt(v, inv, CTX, true)).toBe('Tap Enter: Repair (needs 2 mats)');
  });

  it('asks for Black Dew on a dry tank when the bag has none', () => {
    const inv = createInventory();
    const v = veh('golf-cart', { fuel: 0 });
    expect(mountPrompt(v, inv, CTX, false)).toBe('Press F: Refuel (needs Black Dew)');
    expect(mountPrompt(v, inv, CTX, true)).toBe('Tap Enter: Refuel (needs Black Dew)');
  });

  it('says plain Refuel on a dry tank when the bag has Black Dew', () => {
    const inv = createInventory();
    add(inv, 'black-dew', 1);
    const v = veh('golf-cart', { fuel: 0 });
    expect(mountPrompt(v, inv, CTX, false)).toBe('Press F: Refuel');
    expect(mountPrompt(v, inv, CTX, true)).toBe('Tap Enter: Refuel');
  });

  it('says Drive for a fuelled, sound vehicle', () => {
    const inv = createInventory();
    const v = veh('golf-cart', { fuel: 0.5 });
    expect(mountPrompt(v, inv, CTX, false)).toBe('Press F: Drive');
    expect(mountPrompt(v, inv, CTX, true)).toBe('Tap Enter: Drive');
  });
});

describe('interact', () => {
  it('repairs a wreck and reports repaired when repair succeeds', () => {
    vi.mocked(repair).mockReturnValue({ ok: true, message: 'Patched up.' });
    const v = veh('push-bike', { wreck: true });
    const p = newPlayer(1, 0, 0);
    const r = interact(v, p, createInventory(), CTX);
    expect(r).toEqual({ kind: 'repaired', message: 'Patched up.' });
    expect(v.driver).toBe(-1);
    expect(p.inVehicle).toBe(-1);
  });

  it('reports blocked with the message when a repair fails', () => {
    vi.mocked(repair).mockReturnValue({ ok: false, message: 'Need 2 mats.' });
    const r = interact(veh('push-bike', { wreck: true }), newPlayer(1, 0, 0), createInventory(), CTX);
    expect(r).toEqual({ kind: 'blocked', message: 'Need 2 mats.' });
  });

  it('refuels a dry tank and reports refueled when it succeeds', () => {
    vi.mocked(refuel).mockReturnValue({ ok: true, message: 'Topped up.' });
    const v = veh('golf-cart', { fuel: 0 });
    const r = interact(v, newPlayer(1, 0, 0), createInventory(), CTX);
    expect(r).toEqual({ kind: 'refueled', message: 'Topped up.' });
    expect(v.driver).toBe(-1);
  });

  it('reports blocked when a refuel fails', () => {
    vi.mocked(refuel).mockReturnValue({ ok: false, message: 'Bring Black Dew.' });
    const r = interact(veh('golf-cart', { fuel: 0 }), newPlayer(1, 0, 0), createInventory(), CTX);
    expect(r).toEqual({ kind: 'blocked', message: 'Bring Black Dew.' });
  });

  it('mounts a sound vehicle: driver set, player inside, still', () => {
    const v = veh('push-bike');
    const p = newPlayer(3, 0, 0);
    p.vel = { x: 1, y: 0, z: 2 };
    p.speed = 2.2;
    const r = interact(v, p, createInventory(), CTX);
    expect(r).toEqual({ kind: 'mounted', message: `Driving the ${VEHICLE_SPECS['push-bike'].name}.` });
    expect(v.driver).toBe(3);
    expect(p.inVehicle).toBe(v.id);
    expect(p.vel).toEqual({ x: 0, y: 0, z: 0 });
    expect(p.speed).toBe(0);
  });
});

describe('seatWorld', () => {
  // golf-cart seat is [0.42, 0.72, -0.3]
  it('places the seat at the vehicle offset when yaw is 0', () => {
    const s = seatWorld(veh('golf-cart', { x: 10, y: 1, z: 20, yaw: 0 }));
    expect(s.x).toBeCloseTo(10.42, 9);
    expect(s.z).toBeCloseTo(19.7, 9);
    expect(s.y).toBeCloseTo(1.72, 9);
  });

  it('rotates the seat with yaw pi/2', () => {
    const s = seatWorld(veh('golf-cart', { x: 10, y: 1, z: 20, yaw: Math.PI / 2 }));
    // forward (+z in local) becomes +x at this yaw, so the seat sits 0.3 m behind-left-ish: x - 0.3, z - 0.42
    expect(s.x).toBeCloseTo(9.7, 9);
    expect(s.z).toBeCloseTo(19.58, 9);
    expect(s.y).toBeCloseTo(1.72, 9);
  });
});

describe('dismount', () => {
  it('stands the player on the left first when it is clear', () => {
    const v = veh('push-bike', { x: 0, z: 0, yaw: 0, driver: 1 });
    const p = newPlayer(1, 0, 0);
    p.inVehicle = v.id;
    expect(dismount(v, p, [], noTiles, flat)).toBe(true);
    // push-bike halfWidth 0.6 + 1.0 = 1.6 m out to the left (+x at yaw 0)
    expect(p.pos.x).toBeCloseTo(1.6, 9);
    expect(p.pos.z).toBeCloseTo(0, 9);
    expect(p.yaw).toBe(v.yaw);
    expect(p.speed).toBe(0);
    expect(v.driver).toBe(-1);
    expect(p.inVehicle).toBe(-1);
  });

  it('falls back to the right when the left spot is blocked by a box', () => {
    const v = veh('push-bike', { x: 0, z: 0, yaw: 0, driver: 1 });
    const p = newPlayer(1, 0, 0);
    p.inVehicle = v.id;
    const boxes = [box(1.4, -0.5, 1.8, 0.5)];
    expect(dismount(v, p, boxes, noTiles, flat)).toBe(true);
    expect(p.pos.x).toBeCloseTo(-1.6, 9);
    expect(v.driver).toBe(-1);
  });

  it('returns false and changes nothing when all four spots are blocked', () => {
    const v = veh('push-bike', { x: 0, z: 0, yaw: 0, driver: 1 });
    const p = newPlayer(1, 0.2, 0.3);
    p.inVehicle = v.id;
    const boxes = [
      box(1.4, -0.5, 1.8, 0.5),     // left
      box(-1.8, -0.5, -1.4, 0.5),   // right
      box(-0.5, -2.3, 0.5, -1.5),   // behind (radius 0.9 + 1.0 = 1.9 along -z)
      box(-0.5, 1.5, 0.5, 2.3),     // ahead
    ];
    const before = { ...p, pos: { ...p.pos } };
    expect(dismount(v, p, boxes, noTiles, flat)).toBe(false);
    expect(p.pos).toEqual(before.pos);
    expect(p.inVehicle).toBe(v.id);
    expect(v.driver).toBe(1);
  });
});
