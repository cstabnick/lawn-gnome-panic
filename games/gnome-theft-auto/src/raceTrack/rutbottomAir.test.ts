// Rutbottom's two jumps throw a full-speed Knobbly Dirt-Mower: 0.6 to 1.0 s of air each (G5#30, FX14 A8).
// A scripted run on the real sim chassis (the player's physics): full throttle, steering at a point 12 m ahead on the centre line.
import { describe, expect, it, vi } from 'vitest';
import { VEHICLES } from '../config';
import { groundAt } from '../terrain/terrain';
import type { Vehicle, World } from '../types';
import { TRACKS } from './tracks';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { createSimDrive, stepChassis } = await import('../vehicle/simdrive');

const T = TRACKS.rutbottom;
const world = { boxes: [], half: 4000 } as unknown as World;
const DT = 1 / 60;
const RUN_UP = 60;

interface Flight { air: number; peak: number; speed: number; flights: number[] }

/** Start RUN_UP m before the jump at full speed and drive through it; returns the longest time with no wheel down. */
function fly(jumpS: number): Flight {
  const s0 = jumpS - RUN_UP;
  const f0 = T.frame(s0);
  const spec = VEHICLES['dirt-bike'];
  const v = { spec, kind: spec.kind, x: f0.x, y: groundAt(f0.x, f0.z, 0), z: f0.z, yaw: f0.yaw, speed: spec.maxSpeed, vy: 0, driver: 'player', steerVis: 0, slideX: 0, slideZ: 0 } as unknown as Vehicle;
  const sd = createSimDrive(v);
  let s = s0, airT = 0, wasAir = false, peak = 0, speedAtLip = 0;
  const flights: number[] = [];
  for (let i = 0; i < 12 * 60; i++) {
    s = T.locate(v.x, v.z)?.s ?? s;
    const aim = T.frame(s + 12);
    let err = Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    const steer = Math.max(-1, Math.min(1, -err * 2));
    stepChassis(v, sd, { steer, throttle: 1, brake: 0, handbrake: 0, source: 'stick' }, DT, world);
    const air = sd.ctrl.telemetry.groundedWheels === 0;
    if (air) {
      if (!wasAir) speedAtLip = v.speed;
      airT += DT;
      peak = Math.max(peak, sd.ctrl.body.pos.y - sd.ctrl.rideHeight - groundAt(v.x, v.z, 0));
    } else if (wasAir) { flights.push(airT); airT = 0; }
    wasAir = air;
    if (s > jumpS + 40) break;
  }
  return { air: Math.max(0, ...flights), peak, speed: speedAtLip, flights };
}

describe('rutbottom jumps', () => {
  for (const id of ['claryhump', 'teaseltable']) {
    it(`${id} gives a full-speed Knobbly 0.6 to 1.0 s of air`, () => {
      const j = T.def.jumps.find((x) => x.id === id)!;
      const r = fly(j.s);
      console.log(`rutbottom ${id}: airtime ${r.air.toFixed(2)} s, peak ${r.peak.toFixed(2)} m above ground, ${r.speed.toFixed(1)} m/s at the lip, flights`, r.flights.map((f) => f.toFixed(2)).join(' '));
      expect(r.air).toBeGreaterThanOrEqual(0.6);
      expect(r.air).toBeLessThanOrEqual(1.0);
    });
  }
});
