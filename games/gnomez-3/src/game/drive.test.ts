import { describe, expect, it } from 'vitest';
import { flatGround, slopeGround, qRotate, v3, type GroundProbe, type VehicleInput } from '@lawn/vehicle';
import { baseVehicleConfig, createChassis, stepChassis, stockSetupOf, SUSPENSION_GAME, vehicleConfig, type DriveWorld } from './drive';
import { VEHICLE_KINDS, VEHICLE_SPECS, type Vehicle, type VehicleKind } from './vehicles';
import type { Box } from '../view/buildings';

const DT = 1 / 60;
const idle: VehicleInput = { steer: 0, throttle: 0, brake: 0, handbrake: 0, source: 'keyboard' };
const inp = (p: Partial<VehicleInput>): VehicleInput => ({ ...idle, ...p });

function world(probe: GroundProbe = flatGround(0), heightAt: (x: number, z: number) => number = () => 0, boxes: Box[] = []): DriveWorld {
  return { heightAt, boxes, tileBlocked: () => false, probe };
}
function car(kind: VehicleKind, x = 2000, z = 2000, yaw = 0, speed = 0): Vehicle {
  return {
    id: 1, kind, x, y: 0, z, yaw, qx: 0, qy: 0, qz: 0, qw: 1, speed, hp: 1, fuel: 1, wreck: false, driver: 1, tint: 0,
    wheelSpin: 0, steerVis: 0, noiseT: 0,
  };
}
const tiltDeg = (ch: ReturnType<typeof createChassis>): number =>
  Math.acos(Math.min(1, qRotate(ch.ctrl.body.quat, v3(0, 1, 0)).y)) * 180 / Math.PI;
function run(v: Vehicle, ch: ReturnType<typeof createChassis>, w: DriveWorld, input: VehicleInput, secs: number, until?: () => boolean) {
  let maxTilt = 0, impact = 0, t = 0;
  for (; t < secs; t += DT) {
    const e = stepChassis(v, ch, input, DT, w);
    impact = Math.max(impact, e.impact);
    maxTilt = Math.max(maxTilt, tiltDeg(ch));
    if (until?.()) break;
  }
  return { maxTilt, impact, t };
}

describe('config', () => {
  for (const kind of VEHICLE_KINDS) {
    it(`${kind} builds with game dampers`, () => {
      const spec = VEHICLE_SPECS[kind];
      const base = baseVehicleConfig(spec), cfg = vehicleConfig(spec);
      expect(cfg.suspension.bumpDamperNsPerM).toBeCloseTo(base.suspension.bumpDamperNsPerM * SUSPENSION_GAME.bumpDamper, 6);
      expect(cfg.suspension.reboundDamperNsPerM).toBeCloseTo(base.suspension.reboundDamperNsPerM * SUSPENSION_GAME.reboundDamper, 6);
      expect(Object.keys(stockSetupOf(kind)).length).toBeGreaterThan(5);
    });
  }
});

describe('flat ground', () => {
  it('standing still stays still for 5 s', () => {
    const w = world(), v = car('ride-on'), ch = createChassis(v, w);
    const { x, z } = v;
    run(v, ch, w, idle, 5);
    expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.05);
    expect(Math.abs(v.speed)).toBeLessThan(0.05);
  });
  for (const kind of VEHICLE_KINDS) {
    it(`${kind} reaches top speed without tipping`, () => {
      const w = world(), v = car(kind), ch = createChassis(v, w);
      const r = run(v, ch, w, inp({ throttle: 1 }), 12);
      expect(v.speed).toBeGreaterThan(VEHICLE_SPECS[kind].maxSpeed * 0.95);
      expect(v.speed).toBeLessThan(VEHICLE_SPECS[kind].maxSpeed * 1.05);
      expect(r.maxTilt).toBeLessThan(20);
    });
  }
  it('full steer at half speed turns and stays upright', () => {
    const w = world(), v = car('ride-on', 2000, 2000, 0, 12), ch = createChassis(v, w);
    const yaw0 = v.yaw;
    const r = run(v, ch, w, inp({ steer: 1, throttle: 0.5 }), 3);
    expect(Math.abs(v.yaw - yaw0)).toBeGreaterThan(0.5);
    expect(r.maxTilt).toBeLessThan(45);
  });
  it('brake from 80% top speed stops', () => {
    const spec = VEHICLE_SPECS['ride-on'];
    const w = world(), v = car('ride-on', 2000, 2000, 0, spec.maxSpeed * 0.8), ch = createChassis(v, w);
    run(v, ch, w, inp({ brake: 1 }), 6, () => Math.abs(v.speed) < 0.1);
    expect(Math.abs(v.speed)).toBeLessThan(0.5);
  });
  it('handbrake and steer at speed does not roll', () => {
    const w = world(), v = car('ride-on', 2000, 2000, 0, 20), ch = createChassis(v, w);
    const r = run(v, ch, w, inp({ steer: 1, handbrake: 1 }), 3);
    expect(r.maxTilt).toBeLessThan(45);
  });
  it('a body moved by 100 m between frames moves with it', () => {
    const w = world(), v = car('ride-on'), ch = createChassis(v, w);
    run(v, ch, w, idle, 0.5);
    const x = v.x;
    v.x += 100;
    stepChassis(v, ch, idle, DT, w);
    expect(v.x - x).toBeGreaterThan(99.9);
    expect(v.x - x).toBeLessThan(100.1);
  });
});

describe('slope', () => {
  it('a parked vehicle on 15 degrees does not run away', () => {
    const a = 15 * Math.PI / 180;
    const w = world(slopeGround(a), (x) => x * Math.tan(a));
    const v = car('ride-on', 2000, 2000, 0, 0);
    const ch = createChassis(v, w);
    run(v, ch, w, inp({ handbrake: 1 }), 4);
    const x = v.x, z = v.z;
    run(v, ch, w, inp({ handbrake: 1 }), 3);
    expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(1.5);
  });
});

describe('walls', () => {
  it('driving into a wall reports an impact and loses speed', () => {
    const box = { minX: 2000 - 20, maxX: 2000 + 20, minZ: 2030, maxZ: 2032, minY: -1, maxY: 5 } as unknown as Box;
    const w = world(flatGround(0), () => 0, [box]);
    const v = car('ride-on', 2000, 2000, 0, 0), ch = createChassis(v, w);
    const r = run(v, ch, w, inp({ throttle: 1 }), 8);
    expect(r.impact).toBeGreaterThan(1);
    expect(v.z).toBeLessThan(2030);
    expect(v.speed).toBeLessThan(VEHICLE_SPECS['ride-on'].maxSpeed * 0.5);
  });
});

describe('measured (ride-on)', () => {
  it('prints numbers', () => {
    const spec = VEHICLE_SPECS['ride-on'];
    const w = world();
    let v = car('ride-on'), ch = createChassis(v, w);
    const r = run(v, ch, w, inp({ throttle: 1 }), 20, () => v.speed >= spec.maxSpeed * 0.9);
    const t90 = r.t;
    run(v, ch, w, inp({ throttle: 1 }), 10 - t90);
    const top10 = v.speed;
    v = car('ride-on', 2000, 2000, 0, spec.maxSpeed * 0.8); ch = createChassis(v, w);
    const z0 = v.z;
    run(v, ch, w, inp({ brake: 1 }), 10, () => v.speed < 0.05);
    console.log(`MEASURED t90=${t90.toFixed(2)} top10=${top10.toFixed(2)} stop=${(v.z - z0).toFixed(2)}`);
  });
});
