// W4-4 probe on the REAL terrain (terrain.ts, unmocked): 60 m strips with a mean grade of 12 to 15 degrees found by scanning
// the height grid, driven up and down. Prints the numbers for baseline.md.
import { describe, it, vi } from 'vitest';
import type { VehicleKind } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
(globalThis as { location?: { search: string } }).location ??= { search: '' };
const { runStrip } = await import('./slopeRig');
const { slopeWorld } = await import('./slopeTerrain');
const { heightAt } = await import('../terrain/terrain');

/** Start x, z, unit direction, mean grade (from the scan). */
export const STRIPS = [
  { x: -560, z: -1350, dx: 1, dz: 0 },
  { x: -530, z: 700, dx: 0, dz: 1 },
  { x: 110, z: -900, dx: 1, dz: 0 },
  { x: 420, z: -240, dx: 1, dz: 0 },
];
const KINDS: VehicleKind[] = ['ride-on', 'golf-cart'];

describe('slope probe on the real terrain', () => {
  it('prints the metrics', () => {
    slopeWorld.fn = heightAt;
    const rows: string[] = ['mode kind strip dir | bounce vyDev speedDev speedEnd sink minWheels restH heaveMean heaveDev'];
    for (const sim of [true, false]) {
      for (const kind of KINDS) {
        STRIPS.forEach((s, i) => {
          for (const dirSign of [1, -1]) {
            const sx = dirSign > 0 ? s.x : s.x + s.dx * 60;
            const sz = dirSign > 0 ? s.z : s.z + s.dz * 60;
            const yaw = Math.atan2(s.dx * dirSign, s.dz * dirSign);
            const m = runStrip({ kind, sim, x: sx, z: sz, yaw, seconds: 8.5, settle: 1.5 });
            rows.push(`${sim ? 'sim   ' : 'arcade'} ${kind} s${i} ${dirSign > 0 ? 'up  ' : 'down'} | ${Object.values(m).flat().map((n) => n.toFixed(3)).join(' ')}`);
          }
        });
      }
    }
    console.log(rows.join('\n'));
  }, 300_000);
});
