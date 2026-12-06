// W4-4 probe: how vehicles drive a 15-degree slope up, down and across. Prints the numbers (see
// docs/roadmaps/gta-world-fill/wave4/w4-4/baseline.md); the regression bounds live in slope.test.ts.
import { describe, it, vi } from 'vitest';
import type { VehicleKind } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
vi.mock('../terrain/terrain', async (orig) => (await import('./slopeTerrain')).mockTerrain(await orig<object>()));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { runStrip } = await import('./slopeRig');
const { slopeWorld, SLOPE, SCENARIOS } = await import('./slopeTerrain');

const KINDS: VehicleKind[] = ['ride-on', 'golf-cart'];

describe('slope probe', () => {
  it('prints the metrics', () => {
    const rows: string[] = ['mode kind scenario | bounce vyDev speedDev speedEnd sink minWheels restH heaveMean heaveDev'];
    for (const sim of [true, false]) {
      for (const kind of KINDS) {
        for (const [name, sc] of Object.entries(SCENARIOS)) {
          slopeWorld.fn = sc.fn;
          const m = runStrip({ kind, sim, x: sc.x, z: sc.z, yaw: sc.yaw, seconds: sc.seconds });
          rows.push(`${sim ? 'sim   ' : 'arcade'} ${kind} ${name} | ${Object.values(m).flat().map((n) => n.toFixed(3)).join(' ')}`);
        }
      }
    }
    console.log(rows.join('\n'));
    void SLOPE;
  }, 300_000);
});
