// Scripted run of D1 through stepWorld alone: take the job at Burnet, walk to Plantain, deliver "Hat off" under par.
import { describe, expect, it } from 'vitest';
import levelJson from './data/far-beds-1.level.json';
import paintJson from './data/far-beds-1.paint.json';
import { createBus, type DeliveryReport } from './events';
import { createTerrain, type FarBedsLevel, type PaintDoc } from './world';
import { PLACES } from './world/locations';
import { newSim, newWorld } from './rules/save';
import { takeJob } from './rules/jobs';
import { onDelivered } from './rules/story';
import { stepWorld } from './rules/world';
import type { InputState, Sim, Terrain } from './types';

const DT = 1 / 60;
const MAX_STEPS = 400 * 60;
const PAR_MS = 300_000;
// Waypoints from Burnet to Plantain: round the ditch's east end, past the mole ridge.
const ROUTE: [number, number][] = [[-100, 60], [-90, 52], [-80, 40], [-62, -10], [-58, -38], [-72, -62], PLACES.plantain];
const DELIVER_STOP = 2;   // m from Plantain: well inside DELIVER_R (3 m)
const REST_BELOW = 20;    // stamina: stand still (it recovers while standing) below this...
const REST_TO = 70;      // ...until it is back above this

const terrain: Terrain = createTerrain(levelJson as unknown as FarBedsLevel, paintJson as unknown as PaintDoc);

function input(move: [number, number], brace: boolean, interact: number): InputState {
  return {
    move, lean: 0, brace, hurry: false, interact, setDown: 0, eat: 0,
    build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
  };
}

describe('D1 scripted run', () => {
  it('delivers Seed for the Shed Hat off under par with stepWorld alone', () => {
    const sim: Sim = newSim(newWorld(1), terrain, { id: 'carrier', name: 'Carrier' });
    const bus = createBus();
    const reports: DeliveryReport[] = [];
    bus.on('delivered', (r) => { reports.push(r); onDelivered(sim, r, bus); });

    // Take the job at Burnet.
    const start = PLACES.burnet;
    sim.carrier.pos = [start[0], terrain.heightAt(start[0], start[1]), start[1]];
    expect(takeJob(sim, terrain, 'd1')).toBeNull();

    let wp = 0;
    let interact = 0;
    let resting = false;
    let steps = 0;
    for (; steps < MAX_STEPS && reports.length === 0; steps++) {
      const c = sim.carrier;
      const last = wp === ROUTE.length - 1;
      const [tx, tz] = ROUTE[wp];
      const ex = tx - c.pos[0];
      const ez = tz - c.pos[2];
      const ed = Math.hypot(ex, ez);
      if (!last && ed < 2) wp++;
      const atPlantain = last && ed <= DELIVER_STOP;
      if (atPlantain && interact === 0) interact = 1;

      if (c.stamina < REST_BELOW) resting = true;
      if (c.stamina >= REST_TO) resting = false;
      const speed = c.zone === 'stumble' ? 0 : c.zone === 'wobble' ? 0.6 : 1;
      const still = atPlantain || resting || ed < 1e-6;
      const move: [number, number] = still ? [0, 0] : [(ex / ed) * speed, (ez / ed) * speed];
      stepWorld(sim, terrain, input(move, c.zone === 'stumble', interact), DT, bus);
    }

    const r = reports[0];
    expect(r, `no delivery after ${steps} steps, carrier at ${sim.carrier.pos.map((v) => v.toFixed(1))}`).toBeDefined();
    expect(r.jobId).toBe('d1');
    expect(r.grade).toBe('hatOff');
    expect(r.late).toBe(false);
    expect(r.ms).toBeLessThan(PAR_MS);
  }, 120_000);
});
