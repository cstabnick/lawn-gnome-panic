// W4-4 regression: a vehicle drives a 15-degree slope smoothly, up, down and across. The probe that found the faults is
// slope.probe.test.ts; the numbers before the fix are in docs/roadmaps/gta-world-fill/wave4/w4-4/baseline.md.
import { describe, expect, it, vi } from 'vitest';
import type { VehicleKind } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../terrain/terrain', async (orig) => (await import('./slopeTerrain')).mockTerrain(await orig<object>()));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { runStrip } = await import('./slopeRig');
const { slopeWorld, SCENARIOS } = await import('./slopeTerrain');

const KINDS: VehicleKind[] = ['ride-on', 'golf-cart'];
const run = (kind: VehicleKind, name: string, sim = true) => {
  const sc = SCENARIOS[name];
  slopeWorld.fn = sc.fn;
  return runStrip({ kind, sim, x: sc.x, z: sc.z, yaw: sc.yaw, seconds: sc.seconds });
};

describe.each(KINDS)('%s on a 15 degree slope (sim chassis)', (kind) => {
  it.each(['up', 'down', 'across'])('a steady %s slope: no bounce, no sink, no body squat, speed held', (name) => {
    const m = run(kind, name);
    expect(m.bounce).toBeLessThan(0.005);
    expect(m.sink).toBeLessThan(0.005);
    expect(m.minWheels).toBe(4);
    // Baseline +-0.016: the body spring read a constant climb as a constant bump.
    expect(Math.abs(m.heaveMean)).toBeLessThan(0.004);
    expect(m.speedDev).toBeLessThan(0.02);
    // Reaches the top (and the bottom) at the commanded 8 m/s within 10%.
    expect(Math.abs(m.speedEnd - 8) / 8).toBeLessThan(0.1);
  });

  // Baseline: bounce 0.128 to 0.165, vertical speed error 0.111 to 0.134 (wheels left the ground at the grade break).
  it.each(['rampUp', 'rampDown'])('%s over a grade break: the chassis follows the ground instead of hopping', (name) => {
    const m = run(kind, name);
    expect(m.bounce).toBeLessThan(0.11);
    expect(m.vyDev).toBeLessThan(0.115);
    expect(Math.abs(m.speedEnd - 8) / 8).toBeLessThan(0.1);
    expect(m.speedDev).toBeLessThan(0.07);
  });

  it('a smooth 15 degree hill is driven over without bounce and at speed', () => {
    const m = run(kind, 'hill');
    expect(m.bounce).toBeLessThan(0.05);
    expect(m.vyDev).toBeLessThan(0.02);
    expect(Math.abs(m.speedEnd - 8) / 8).toBeLessThan(0.1);
  });

  it('flat ground is unchanged: dead level, speed held', () => {
    const m = run(kind, 'flat');
    expect(m.bounce).toBeLessThan(1e-3);
    expect(Math.abs(m.heaveMean)).toBeLessThan(1e-6);
    expect(Math.abs(m.speedEnd - 8) / 8).toBeLessThan(0.1);
  });
});

describe('arcade chassis on a 15 degree slope', () => {
  it.each(['up', 'down', 'across'])('%s: rides on the ground, no body squat, speed held', (name) => {
    const m = run('ride-on', name, false);
    expect(m.bounce).toBeLessThan(1e-3);
    expect(Math.abs(m.heaveMean)).toBeLessThan(0.004);
    expect(Math.abs(m.speedEnd - 8) / 8).toBeLessThan(0.1);
    expect(m.speedDev).toBeLessThan(0.15);
  });
});
