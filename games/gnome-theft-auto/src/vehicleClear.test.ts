// W4-20 vehicle clearance: the shell-camper's glazing is clear of the rider's head, and each of shell-camper, ranger-buggy, push-bike,
// bubble-mobile and cone-van has a hip-to-seat-back gap of at least 0.15 m or a reason recorded in w4-20/measure.md.
// Numbers: docs/roadmaps/gta-world-fill/wave4/w4-20/measure.md. Run: npx vitest run src/vehicleClear.test.ts
import { describe, expect, it } from 'vitest';
import { measureAhead, measureSeatBack } from './anim/seatBackMeasure';
import { VEHICLES } from './config';
import type { VehicleKind } from './types';

const KINDS: readonly VehicleKind[] = ['shell-camper', 'ranger-buggy', 'push-bike', 'bubble-mobile', 'cone-van'];
// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
const fs = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync(p: URL, enc: 'utf8'): string };
const MEASURE = fs.readFileSync(new URL('../../../docs/roadmaps/gta-world-fill/wave4/w4-20/measure.md', import.meta.url), 'utf8');
/** A recorded reason is a line `Reason (<kind>): ...` in measure.md. */
const hasReason = (k: string): boolean => new RegExp(`^Reason \\(${k}\\):\\s*\\S`, 'm').test(MEASURE);

describe('W4-20 vehicle clearance', () => {
  for (const kind of KINDS) {
    it(`${kind}: hip gap >= 0.15 m, or a recorded reason`, () => {
      const gap = measureSeatBack(VEHICLES[kind]).gaps[0];
      expect(gap >= 0.15 || hasReason(kind), `${kind} hip gap ${gap.toFixed(2)}`).toBe(true);
    });
  }
  it('push-bike keeps its seat: the reason is recorded (a handlebar that cannot move)', () => {
    expect(VEHICLES['push-bike'].seat[2]).toBeCloseTo(-0.6, 6);
    expect(hasReason('push-bike')).toBe(true);
  });
  it('the shell-camper head clears the glazing by at least 0.15 m', () => {
    const a = measureAhead(VEHICLES['shell-camper']);
    expect(a.part).toBe('windscreen');
    expect(a.clear).toBeGreaterThanOrEqual(0.15);
  });
  it('W4-23: the cone-van head clears the glazing by at least 0.15 m', () => {
    const a = measureAhead(VEHICLES['cone-van']);
    expect(a.part).toBe('windscreen');
    expect(a.clear).toBeGreaterThanOrEqual(0.15);
  });
  it('the ranger buggy and the bubble-mobile have room to lean now (a measured limit past the 0.12 floor)', () => {
    for (const k of ['ranger-buggy', 'bubble-mobile'] as const) expect(measureSeatBack(VEHICLES[k]).limit, k).toBeGreaterThan(0.18);
  });
});
