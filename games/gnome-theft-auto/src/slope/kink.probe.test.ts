// W4-4 kink probe: a hard 15-degree grade break at 8 m/s, per-wheel lift and body compression. Prints the numbers
// (docs/roadmaps/gta-world-fill/wave4/w4-4-kink/baseline.md); the regression bounds live in kink.test.ts.
import { describe, it, vi } from 'vitest';
import type { VehicleKind } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../terrain/terrain', async (orig) => (await import('./slopeTerrain')).mockTerrain(await orig<object>()));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { runStrip } = await import('./slopeRig');
const { slopeWorld, SCENARIOS } = await import('./slopeTerrain');

const KINDS: VehicleKind[] = ['ride-on', 'golf-cart'];

describe('kink probe', () => {
  it('prints the metrics', () => {
    const rows: string[] = ['kind scenario | liftM[wheels 0..3] | liftFrames | compression pitchSpan bounce sink minWheels'];
    for (const kind of KINDS) {
      for (const name of ['rampUp', 'rampDown']) {
        const sc = SCENARIOS[name];
        slopeWorld.fn = sc.fn;
        const m = runStrip({ kind, sim: true, x: sc.x, z: sc.z, yaw: sc.yaw, seconds: sc.seconds });
        rows.push(`${kind} ${name} | ${m.wheelLift.map((n) => n.toFixed(3)).join(' ')} | ${m.liftFrames.join(' ')} | ${m.compression.toFixed(3)} ${m.pitchSpan.toFixed(3)} ${m.bounce.toFixed(3)} ${m.sink.toFixed(3)} ${m.minWheels}`);
      }
    }
    console.log(rows.join('\n'));
  }, 300_000);
});
