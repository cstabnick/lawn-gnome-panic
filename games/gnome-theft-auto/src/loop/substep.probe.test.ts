// Sub-stepping of the non-driven systems (docs/process/gta-loop.md). A 300 ms hitch at frame 60 of a fake-clock run with
// three things moving: the driven car, one NPC car and one walking townsgnome. 'once' is the loop as W4-3 left it (the
// others get the whole frame dt in one call, up to 1/30 s); 'sliced' is the loop now (forEachBulkStep: slices of <= 1/60 s).
// Pure: no real timers. Numbers: docs/roadmaps/gta-world-fill/wave4/w4-3-substep/baseline.md. Do not import src/app.ts.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { BULK_SPLIT_DT, MAX_STEPS, STEP, forEachBulkStep, forEachStep, timingFor } from './frameClock';
import type { Fx, Npc, Npcs, Vehicle, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { createVehicle, stepVehicle } = await import('../vehicle/vehicles');
const { stepNpcCar } = await import('../vehicle/npcChassis');

/** Normal frame length, ms. */
const FRAME_MS = 16.7;
const HITCH_FRAME = 60;
const HITCH_MS = 300;
const LAST_FRAME = 120;
/** Frames before the hitch used for the normal-frame median (skips settling). */
const PRE_FROM = 10;
/** After the hitch, nothing moves more than this many normal frames' worth in one frame. */
const MAX_HITCH_X = 2.2;

type Mode = 'once' | 'sliced';

interface Track { delta: number[]; maxSlice: number }
interface Result { driven: Track; car: Track; gnome: Track; calls: number[] }

const rawMsOf = (i: number): number => (i === HITCH_FRAME ? HITCH_MS : FRAME_MS);

let world: World;
let createNpcs: typeof import('../npc/npcs').createNpcs;

beforeAll(async () => {
  installFakeDom();
  const { buildWorld } = await import('../worldBuild/world');
  world = buildWorld(new THREE.Scene(), null as unknown as THREE.WebGLRenderer);
  createNpcs = (await import('../npc/npcs')).createNpcs;
}, 120_000);

function walkerOf(npcs: Npcs): Npc | undefined {
  return npcs.list.find((g) => !g.quest && g.state === 'walk');
}

export function runScenario(mode: Mode): Result {
  const flat = { boxes: [], half: 1800 } as unknown as World;
  const scene = new THREE.Scene();
  const driven = createVehicle(scene, 'taxi', 0, 0, 0);
  const npcCar: Vehicle = createVehicle(scene, 'taxi', 40, 0, 0);
  npcCar.driver = 'npc';
  const npcs = createNpcs(new THREE.Scene(), world, { crack: () => undefined } as unknown as Fx);
  // Seed, then run until some pedestrian is walking; follow that one.
  npcs.update(0.1, world, 0, 0, []);
  for (let k = 0; k < 300 && !walkerOf(npcs); k++) npcs.update(0.1, world, 0, 0, []);
  const gn = walkerOf(npcs);
  if (!gn) throw new Error('no walking pedestrian');

  const tr = (): Track => ({ delta: [], maxSlice: 0 });
  const out: Result = { driven: tr(), car: tr(), gnome: tr(), calls: [] };
  const ctrl = { throttle: 1, steer: 0, lift: 0 };

  for (let i = 0; i <= LAST_FRAME; i++) {
    const timing = timingFor(rawMsOf(i) / 1000);
    const d0 = { x: driven.x, z: driven.z };
    const c0 = { x: npcCar.x, z: npcCar.z };
    const g0 = { x: gn.x, z: gn.z };
    let calls = 0;
    const slice = (t: Track, d: number): void => { t.maxSlice = Math.max(t.maxSlice, d); };

    forEachStep(timing, (d) => { stepVehicle(driven, ctrl, d, flat); slice(out.driven, d); });
    const bulk = (fn: (d: number) => void): void => {
      if (mode === 'once') fn(timing.dt);
      else forEachBulkStep(timing, fn);
    };
    bulk((d) => { stepNpcCar(npcCar, ctrl, d, flat); slice(out.car, d); calls++; });
    bulk((d) => { npcs.update(d, world, 0, 0, []); slice(out.gnome, d); });

    out.calls.push(calls);
    out.driven.delta.push(Math.hypot(driven.x - d0.x, driven.z - d0.z));
    out.car.delta.push(Math.hypot(npcCar.x - c0.x, npcCar.z - c0.z));
    out.gnome.delta.push(Math.hypot(gn.x - g0.x, gn.z - g0.z));
  }
  return out;
}

const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const maxAfter = (xs: number[]): number => Math.max(...xs.slice(HITCH_FRAME));
const medianPre = (xs: number[]): number => median(xs.slice(PRE_FROM, HITCH_FRAME));

describe('hitch: NPC cars and gnomes in 1/60 s slices', { timeout: 120_000 }, () => {
  it('the frame clock caps bulk steps and only splits long frames', () => {
    expect(timingFor(FRAME_MS / 1000).bulkSteps).toBe(1);
    expect(timingFor(BULK_SPLIT_DT).bulkSteps).toBe(1);
    for (const raw of [0.03, 0.05, 0.3, 5]) {
      const t = timingFor(raw);
      expect(t.bulkSteps).toBeLessThanOrEqual(MAX_STEPS);
      expect(t.bulkDt * t.bulkSteps).toBeCloseTo(t.dt, 9);
      if (t.bulkSteps > 1) expect(t.bulkDt).toBeLessThanOrEqual(STEP + 1e-9);
    }
    let n = 0;
    forEachBulkStep(timingFor(0.3), () => n++);
    expect(n).toBe(MAX_STEPS);
  });

  it('sliced: after the hitch no car or gnome moves over two normal frames, slices stay <= 1/60 s, calls capped', () => {
    const before = runScenario('once');
    const after = runScenario('sliced');
    const report = (n: string, t: Track): string => `${n}: median ${medianPre(t.delta).toFixed(4)} max-after-hitch ${maxAfter(t.delta).toFixed(4)} max-slice ${t.maxSlice.toFixed(5)}`;
    console.log(['once', report('driven', before.driven), report('car', before.car), report('gnome', before.gnome),
      'sliced', report('driven', after.driven), report('car', after.car), report('gnome', after.gnome)].join('\n'));
    for (const t of [after.car, after.gnome]) {
      expect(t.maxSlice).toBeLessThanOrEqual(STEP * 1.01); // a normal 16.7 ms frame is one slice of 16.7 ms
    }
    expect(after.car.delta[HITCH_FRAME]).toBeLessThanOrEqual(MAX_HITCH_X * after.car.delta[HITCH_FRAME - 1]); // the car still accelerates: compare with the frame before
    expect(maxAfter(after.gnome.delta)).toBeLessThanOrEqual(MAX_HITCH_X * Math.max(medianPre(after.gnome.delta), 0.01));
    expect(Math.max(...after.calls)).toBeLessThanOrEqual(MAX_STEPS);
    expect(after.calls[HITCH_FRAME]).toBe(MAX_STEPS);
    expect(after.calls[PRE_FROM]).toBe(1);
  });

  it('the driven car is unchanged by the bulk slicing', () => {
    const a = runScenario('once');
    const b = runScenario('sliced');
    expect(b.driven.delta).toEqual(a.driven.delta);
  });

  it('the NPC car covers the same distance either way (same total time)', () => {
    const a = runScenario('once').car.delta.reduce((x, y) => x + y, 0);
    const b = runScenario('sliced').car.delta.reduce((x, y) => x + y, 0);
    expect(Math.abs(a - b) / a).toBeLessThan(0.02);
  });
});
