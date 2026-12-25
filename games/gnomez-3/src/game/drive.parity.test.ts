// E8.6 Feel parity with Gnome Theft Auto's default "Casual" model. drive.parity.json is recorded from GTA's own handling.ts by
// `npm run parity -w games/gnomez-3` (scripts/drive-parity.mjs); this test drives the same scripted maneuvers through GnomeZ 3's chassis.
import { describe, it, expect } from 'vitest';
import { flatGround, type GroundProbe, type VehicleInput } from '@lawn/vehicle';
import parity from './drive.parity.json';
import { VEHICLE_KINDS, VEHICLE_SPECS, type Vehicle, type VehicleKind } from './vehicles';
import { createChassis, stepChassis, vehicleConfig, type DriveWorld } from './drive';

const DT = 1 / 60;
/** Mid-window start: stepChassis clamps the body inside the 4096 m window, so the origin (GTA's start) is not usable. The maneuvers only use relative motion. */
const MID = 2000;
type Num = Record<string, number | null>;
interface Rec { spec: Num; accel: Num; brake: Num; turn: Num; handbrake: Num; reverse: Num; coast: Num; cfg: unknown }
const rec = (k: VehicleKind): Rec => (parity.kinds as unknown as Record<string, Rec>)[k];

const world: DriveWorld = {
  heightAt: () => 0, boxes: [], tileBlocked: () => false, probe: flatGround(0) as GroundProbe,
};

function vehicleOf(kind: VehicleKind, speed: number): Vehicle {
  return {
    id: 1, kind, x: MID, y: 0, z: MID, yaw: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed, hp: 1, fuel: 1, wreck: false, driver: 1,
    tint: 0, wheelSpin: 0, steerVis: 0, noiseT: 0,
  };
}

interface Sim { step(i: VehicleInput): void; fwd(): number; pos(): { x: number; z: number }; tel(): { forwardSpeed: number; latAccelRight: number; yawRateRight: number; rearSlipAngle: number } }
const makeSim = (kind: VehicleKind) => (speed: number): Sim => {
  const v = vehicleOf(kind, speed);
  const ch = createChassis(v, world);
  return {
    step: (input) => { stepChassis(v, ch, input, DT, world); },
    fwd: () => ch.ctrl.telemetry.forwardSpeed,
    pos: () => ({ x: ch.ctrl.body.pos.x, z: ch.ctrl.body.pos.z }),
    tel: () => ch.ctrl.telemetry,
  };
};

// ===== MANEUVERS (mirror of scripts/drive-parity.mjs: keep textually the same apart from types) ==========================
// A sim is { step(input), fwd(), pos(), tel() }. All maneuvers: flat ground, dt 1/60, source 'keyboard', start at the origin facing +z.
type Mk = (speed: number) => Sim;
const inp = (throttle: number, steer: number, brake: number, handbrake: number): VehicleInput => ({ throttle, steer, brake, handbrake, source: 'keyboard' });
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(b.x - a.x, b.z - a.z);
function accel(mk: Mk, max: number) {
  const s = mk(0); let t = 0, t90: number | null = null, top = 0;
  for (let i = 1; i <= 20 * 60; i++) {
    s.step(inp(1, 0, 0, 0)); t = i * DT;
    if (t90 === null && s.fwd() >= 0.9 * max) t90 = t;
    if (i === 15 * 60) top = s.fwd();
  }
  return { accel90: t90, topSpeed: top };
}
function brake(mk: Mk, max: number) {
  const s = mk(0.8 * max); const p0 = s.pos(); let t = 0;
  for (let i = 1; i <= 30 * 60; i++) { s.step(inp(0, 0, 1, 0)); t = i * DT; if (Math.abs(s.fwd()) < 0.05) break; }
  return { stopDist: dist(p0, s.pos()), stopTime: t };
}
function turn(mk: Mk, max: number) {
  const s = mk(0.6 * max); let yawSum = 0, spdSum = 0, n = 0, maxLat = 0;
  for (let i = 1; i <= 6 * 60; i++) {
    s.step(inp(0.5, 1, 0, 0)); const tl = s.tel();
    maxLat = Math.max(maxLat, Math.abs(tl.latAccelRight));
    if (i > 4 * 60) { yawSum += tl.yawRateRight; spdSum += s.fwd(); n++; }
  }
  const yawRate = yawSum / n, speed = spdSum / n;
  return { yawRate, radius: speed / yawRate, maxLatAccel: maxLat };
}
function handbrake(mk: Mk, max: number) {
  const s = mk(0.8 * max); let maxSlip = 0;
  for (let i = 1; i <= 3.5 * 60; i++) {
    s.step(i <= 1.5 * 60 ? inp(1, 0.6, 0, 1) : inp(1, 0.6, 0, 0));
    maxSlip = Math.max(maxSlip, Math.abs(s.tel().rearSlipAngle));
  }
  return { maxRearSlip: maxSlip, speedLost: 0.8 * max - s.fwd() };
}
function reverse(mk: Mk) {
  const s = mk(0); const p0 = s.pos();
  for (let i = 1; i <= 4 * 60; i++) s.step(inp(0, 0, 1, 0));
  return { speed: s.fwd(), distance: dist(p0, s.pos()) };
}
function coast(mk: Mk, max: number) {
  const s = mk(0.6 * max);
  for (let i = 1; i <= 5 * 60; i++) s.step(inp(0, 0, 0, 0));
  return { speedLeft: s.fwd() };
}
// ===== end MANEUVERS =====================================================================================================

/** Within `rel` of the GTA number, or within `abs` (for numbers near zero). */
function near(label: string, got: number | null, want: number | null, rel: number, abs = 0): void {
  if (want === null) { expect(got, label).toBeNull(); return; }
  expect(got, label).not.toBeNull();
  const tol = Math.max(Math.abs(want) * rel, abs);
  expect(Math.abs((got as number) - want), `${label}: got ${got}, GTA ${want}`).toBeLessThanOrEqual(tol);
}

describe('GnomeZ 3 drive parity with GTA Casual', () => {
  it('records the 8 kinds', () => { expect(Object.keys(parity.kinds).sort()).toEqual([...VEHICLE_KINDS].sort()); });

  for (const kind of VEHICLE_KINDS) {
    describe(kind, () => {
      const spec = VEHICLE_SPECS[kind];
      const g = rec(kind);
      it('spec numbers equal GTA', () => {
        const got = { maxSpeed: spec.maxSpeed, accel: spec.accel, radius: spec.radius, halfWidth: spec.halfWidth, scale: spec.scale };
        expect(got).toEqual(g.spec);
      });
      it('chassis config equals GTA cfg field for field', () => {
        expect(JSON.parse(JSON.stringify(vehicleConfig(spec)))).toEqual(g.cfg);
      });
      it('maneuvers reproduce the GTA numbers', () => {
        const mk = makeSim(kind), m = spec.maxSpeed;
        const a = accel(mk, m), b = brake(mk, m), t = turn(mk, m), h = handbrake(mk, m), r = reverse(mk), c = coast(mk, m);
        const rows: [string, number | null, number | null][] = [
          ['accel90 s', a.accel90, g.accel.accel90], ['topSpeed m/s', a.topSpeed, g.accel.topSpeed],
          ['stopDist m', b.stopDist, g.brake.stopDist], ['stopTime s', b.stopTime, g.brake.stopTime],
          ['turn yawRate rad/s', t.yawRate, g.turn.yawRate], ['turn radius m', t.radius, g.turn.radius], ['turn maxLat m/s2', t.maxLatAccel, g.turn.maxLatAccel],
          ['hb maxRearSlip rad', h.maxRearSlip, g.handbrake.maxRearSlip], ['hb speedLost m/s', h.speedLost, g.handbrake.speedLost],
          ['reverse speed m/s', r.speed, g.reverse.speed], ['reverse dist m', r.distance, g.reverse.distance], ['coast speedLeft m/s', c.speedLeft, g.coast.speedLeft],
        ];
        console.info(`parity ${kind}\n` + rows.map(([n, got, want]) => `  ${n.padEnd(20)} GTA ${String(want).padStart(9)}  GnomeZ3 ${String(got === null ? null : Math.round(got * 1e4) / 1e4).padStart(9)}`).join('\n'));
        near('accel90', a.accel90, g.accel.accel90, 0.03, DT);
        near('topSpeed', a.topSpeed, g.accel.topSpeed, 0.02);
        near('stopDist', b.stopDist, g.brake.stopDist, 0.03);
        near('stopTime', b.stopTime, g.brake.stopTime, 0.03, DT);
        near('yawRate', t.yawRate, g.turn.yawRate, 0.03);
        near('radius', t.radius, g.turn.radius, 0.03);
        near('maxLat', t.maxLatAccel, g.turn.maxLatAccel, 0.03);
        near('maxRearSlip', h.maxRearSlip, g.handbrake.maxRearSlip, 0, 0.03);
        near('speedLost', h.speedLost, g.handbrake.speedLost, 0, 0.02 * m);
        near('reverse speed', r.speed, g.reverse.speed, 0.02);
        near('reverse dist', r.distance, g.reverse.distance, 0.03);
        near('coast', c.speedLeft, g.coast.speedLeft, 0.02, 0.02 * m);
      });
    });
  }
});
