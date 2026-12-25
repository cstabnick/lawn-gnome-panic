import { afterAll, describe, expect, it, vi } from 'vitest';
import { VehicleController, v3 } from '@lawn/vehicle';
import { VEHICLES } from '../config';
import { DEFAULT_MODE_ID, tuneById, vehicleConfig } from '../vehicle/handling';
import { rampContactAt, rampGroundProbe, pushOutOfRampSides, rampNormal, rampSlope, attachRampGround } from './ramps';
import { RAMP_LAUNCH, STUNT_RAMPS, evaluateStuntJump, type StuntRamp } from '../services/stunts';
import { heightAt, terrainProbe } from '../terrain/terrain';
import type { Vehicle, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
// vehicles.ts and simdrive.ts read location when they load; the test runs in node (same stub as airtime.test.ts).
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { ARCADE_AIR } = await import('../vehicle/vehicles');
const { createSimDrive, stepChassis } = await import('../vehicle/simdrive');

const ramp = STUNT_RAMPS.find((r) => r.id === 'greenhouse-neon')!;
const hl = ramp.length / 2;
const hw = ramp.width / 2;

/** World point at a ramp-frame position (yaw 0 here: along = +z, across = +x). */
const at = (along: number, across: number) => ({ x: ramp.x + across, z: ramp.z + along });

describe('rampGroundProbe', () => {
  it('a straight-down cast from above the ramp centre hits the slope, tilted back', () => {
    const probe = rampGroundProbe(terrainProbe());
    const surfaceY = heightAt(ramp.x, ramp.z) + ramp.height / 2;
    const hit = probe.cast(v3(ramp.x, surfaceY + 2, ramp.z), v3(0, -1, 0), 50);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeCloseTo(2, 1);
    expect(hit!.point.y).toBeCloseTo(surfaceY, 1);
    expect(hit!.normal.y).toBeGreaterThan(0.9);
    expect(hit!.normal.z).toBeLessThan(-0.1);
  });

  it('a cast outside every footprint equals the base probe', () => {
    const base = terrainProbe();
    const probe = rampGroundProbe(base);
    const origin = v3(-300, 5, -300);
    const dir = v3(0, -1, 0);
    expect(probe.cast(origin, dir, 50)?.distance).toBeCloseTo(base.cast(origin, dir, 50)!.distance, 9);
  });

  it('a cast starting below the ramp top, beside the lip, does not hit the ramp', () => {
    const probe = rampGroundProbe(terrainProbe());
    const p = at(hl - 0.3, 0);
    const origin = v3(p.x, heightAt(p.x, p.z) + 0.5, p.z);
    const hit = probe.cast(origin, v3(0, -1, 0), 50);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeCloseTo(0.5, 2);
  });
});

describe('pushOutOfRampSides', () => {
  it('a circle beside the middle of a ramp at ground height is pushed out sideways', () => {
    const r = 1.4;
    const p = at(0, hw + 0.5);
    const out = pushOutOfRampSides(p.x, p.z, r, 0);
    expect(out.hit).toBe(true);
    expect(out.x).toBeCloseTo(ramp.x + hw + r, 6);
    expect(out.z).toBeCloseTo(p.z, 6);
    expect(out.nx).toBeCloseTo(1, 6);
  });

  it('just past the lip, facing back, a circle is pushed out of the lip end', () => {
    const r = 1.4;
    const p = at(hl + 0.5, 0);
    const out = pushOutOfRampSides(p.x, p.z, r, 0);
    expect(out.hit).toBe(true);
    expect(out.z).toBeCloseTo(ramp.z + hl + r, 6);
    expect(out.x).toBeCloseTo(p.x, 6);
    expect(out.nz).toBeCloseTo(1, 6);
  });

  it('at the low entry end a circle is not pushed', () => {
    const p = at(-hl - 0.5, 0);
    expect(pushOutOfRampSides(p.x, p.z, 1.4, 0).hit).toBe(false);
    const q = at(-hl + 0.5, hw + 0.5);
    expect(pushOutOfRampSides(q.x, q.z, 1.4, 0).hit).toBe(false);
  });

  it('a circle whose base is above the slope is not pushed', () => {
    const p = at(0, hw + 0.5);
    expect(pushOutOfRampSides(p.x, p.z, 1.4, 2.0).hit).toBe(false);
  });
});

describe('rampContactAt and rampNormal', () => {
  it('finds the ramp under a point and its slope height', () => {
    const c = rampContactAt(ramp.x, ramp.z);
    expect(c?.ramp.id).toBe('greenhouse-neon');
    expect(c?.elev).toBeCloseTo(ramp.height / 2, 6);
    expect(rampContactAt(ramp.x + hw + 1, ramp.z)).toBeNull();
  });

  it('the normal is unit length and tilted back from the lip', () => {
    const n = rampNormal(ramp);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 9);
    expect(n.z).toBeLessThan(0);
  });
});

describe('ramp as ground for the physics chassis (the bug)', () => {
  /** Drive a chassis up the ramp at 18 m/s, from 8 m before its entry, and record how high the body gets above the ground. */
  function driveUp(withRamp: boolean): { maxHeight: number; progress: number } {
    const base = terrainProbe();
    const ctrl = new VehicleController(
      vehicleConfig(VEHICLES['zero-turn'], tuneById(DEFAULT_MODE_ID)!),
      { ground: withRamp ? rampGroundProbe(base) : base },
    );
    if (withRamp) attachRampGround(ctrl);
    const startZ = ramp.z - hl - 8;
    ctrl.place(v3(ramp.x, heightAt(ramp.x, startZ), startZ), ramp.yaw, 18);
    const dt = 1 / 60;
    let maxHeight = 0;
    for (let i = 0; i < 3 * 60; i++) {
      ctrl.update(dt, { steer: 0, throttle: 0.6, brake: 0, handbrake: 0, source: 'keyboard' });
      const b = ctrl.body.pos;
      maxHeight = Math.max(maxHeight, b.y - heightAt(b.x, b.z));
    }
    return { maxHeight, progress: ctrl.body.pos.z - ramp.z };
  }

  it('with the ramp probe the car rides up and off the lip, well past the ramp centre', () => {
    const { maxHeight, progress } = driveUp(true);
    expect(maxHeight).toBeGreaterThan(1.5);
    expect(progress).toBeGreaterThan(hl + 8);
  });

  it('without the ramp probe the car drives through the wedge and stays low', () => {
    const { maxHeight } = driveUp(false);
    expect(maxHeight).toBeLessThan(0.8);
  });
});

/** Every ramp must still give a qualifying stunt jump in both modes (D65: the airtime values stay, no gravity changes). */
describe('every stunt ramp clears its jump (D65)', () => {
  const DT = 1 / 60;
  const idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0, source: 'keyboard' as const };
  const world = { boxes: [], half: 2000 } as unknown as World;
  const rows = new Map<string, { arcade?: string; casual?: string }>();

  /** Arcade: a car at 22 m/s leaves the lip with the arcade launch vy, then falls under ARCADE_AIR.gravity; forward speed is flat. */
  function arcadeJump(ramp: StuntRamp): { air: number; dist: number } {
    const fx = Math.sin(ramp.yaw), fz = Math.cos(ramp.yaw);
    const lipX = ramp.x + (ramp.length / 2) * fx;
    const lipZ = ramp.z + (ramp.length / 2) * fz;
    const y0 = heightAt(lipX, lipZ) + ramp.height;
    const speed = 22;
    const vy = speed * Math.sin(rampSlope(ramp)) * RAMP_LAUNCH.arcadeBoost;
    const step = 1 / 120;
    for (let t = step; t < 12; t += step) {
      const x = lipX + fx * speed * t;
      const z = lipZ + fz * speed * t;
      if (y0 + vy * t - 0.5 * ARCADE_AIR.gravity * t * t <= heightAt(x, z)) {
        return { air: t, dist: Math.hypot(x - lipX, z - lipZ) };
      }
    }
    throw new Error(`${ramp.id}: arcade car never landed`);
  }

  /** Casual: the sim chassis 8 m before the entry at 18 m/s, throttle 0.6; the longest airborne spell and its distance. */
  function casualJump(ramp: StuntRamp): { air: number; dist: number } {
    const v = {
      spec: VEHICLES['zero-turn'], x: 0, y: 0, z: 0, yaw: ramp.yaw, speed: 18, vy: 0, driver: 'player', steerVis: 0,
    } as unknown as Vehicle;
    const back = ramp.length / 2 + 8;
    v.x = ramp.x - Math.sin(ramp.yaw) * back;
    v.z = ramp.z - Math.cos(ramp.yaw) * back;
    v.y = heightAt(v.x, v.z);
    const sd = createSimDrive(v);
    attachRampGround(sd.ctrl);
    let best = { air: 0, dist: 0 };
    let cur = { air: 0, dist: 0 };
    let lx = 0, lz = 0, wasGround = true;
    for (let i = 0; i < 6 * 60; i++) {
      stepChassis(v, sd, { ...idle, throttle: 0.6 }, DT, world);
      const grounded = sd.ctrl.telemetry.groundedWheels > 0;
      if (wasGround && !grounded) { lx = v.x; lz = v.z; cur = { air: 0, dist: 0 }; }
      if (!grounded) {
        cur.air += DT;
        cur.dist = Math.hypot(v.x - lx, v.z - lz);
        if (cur.air > best.air) best = { ...cur };
      }
      wasGround = grounded;
    }
    return best;
  }

  const qualifies = (j: { air: number; dist: number }) => evaluateStuntJump(j.air, j.dist, 0, true).qualifies;

  afterAll(() => {
    const lines = [...rows].map(([id, r]) => `${id.padEnd(20)} | ${(r.arcade ?? '-').padEnd(24)} | ${r.casual ?? '-'}`);
    console.log(['ramp                 | arcade (air s, dist m)   | casual (air s, dist m)', ...lines].join('\n'));
  });

  it.each(STUNT_RAMPS.map((r) => [r.id, r] as const))('%s clears a stunt jump in Arcade', (id, ramp) => {
    const j = arcadeJump(ramp);
    rows.set(id, { ...rows.get(id), arcade: `${j.air.toFixed(2)}, ${j.dist.toFixed(1)}` });
    expect(qualifies(j), `${id} arcade: air ${j.air.toFixed(2)} s, dist ${j.dist.toFixed(1)} m`).toBe(true);
  });

  it.each(STUNT_RAMPS.map((r) => [r.id, r] as const))('%s clears a stunt jump in Casual', (id, ramp) => {
    const j = casualJump(ramp);
    rows.set(id, { ...rows.get(id), casual: `${j.air.toFixed(2)}, ${j.dist.toFixed(1)}` });
    expect(qualifies(j), `${id} casual: air ${j.air.toFixed(2)} s, dist ${j.dist.toFixed(1)} m`).toBe(true);
  });
});
