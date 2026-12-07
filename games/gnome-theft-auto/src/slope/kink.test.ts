// W4-4 kink regression: a hard 15-degree grade break at 8 m/s (the foot and the crest of the 30 m test ramp). The probe is
// kink.probe.test.ts; the numbers before the fix are in docs/roadmaps/gta-world-fill/wave4/w4-4-kink/baseline.md.
import { describe, expect, it, vi } from 'vitest';
import type { VehicleKind } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../terrain/terrain', async (orig) => (await import('./slopeTerrain')).mockTerrain(await orig<object>()));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { runStrip } = await import('./slopeRig');
const { slopeWorld, SCENARIOS } = await import('./slopeTerrain');

// Baseline front-wheel lift (m) and body compression (m) before the fix: [rampUp, rampDown].
const BASE: Record<VehicleKind, { lift: [number, number]; comp: [number, number] }> = {
  'ride-on': { lift: [0.044, 0.066], comp: [0.092, 0.095] },
  'golf-cart': { lift: [0.041, 0.062], comp: [0.095, 0.098] },
} as Record<VehicleKind, { lift: [number, number]; comp: [number, number] }>;

describe.each(['ride-on', 'golf-cart'] as VehicleKind[])('%s over a 15 degree kink at 8 m/s', (kind) => {
  it.each([['rampUp', 0], ['rampDown', 1]] as const)('%s: wheel lift at most half the baseline, compression reduced', (name, i) => {
    const sc = SCENARIOS[name];
    slopeWorld.fn = sc.fn;
    const m = runStrip({ kind, sim: true, x: sc.x, z: sc.z, yaw: sc.yaw, seconds: sc.seconds });
    expect(Math.max(...m.wheelLift)).toBeLessThanOrEqual(BASE[kind].lift[i] / 2);
    // W4-4b: the game's firmer bump damper (SUSPENSION_GAME) takes the compression to at most 0.7 of the baseline.
    expect(m.compression).toBeLessThanOrEqual(BASE[kind].comp[i] * 0.7);
    // The chassis pitch is the grade change and nothing on top of it.
    expect(m.pitchSpan).toBeLessThan(0.28);
  });
});
