// W4-12 vans gap: the van and lorry seats sit back from the cab wall (hip ray gap >= 0.15 m), the wheel is still within reach,
// and every other vehicle's seat point is where it was. Numbers: docs/roadmaps/gta-world-fill/wave4/w4-12-vans/measure.md.
// Run: npx vitest run src/vanSeats.test.ts
import { describe, expect, it } from 'vitest';
import { measureSeatBack } from './anim/seatBackMeasure';
import { VEHICLES } from './config';
import type { VehicleKind } from './types';

/** Seats moved forward in the vans gap and W4-20: the old and the new z (vehicle-local, world units). */
const MOVED: Partial<Record<VehicleKind, { was: number; now: number }>> = {
  'crepe-van': { was: 0.76, now: 0.96 },
  'cone-van': { was: 0.76, now: 0.86 },
  'bin-lorry': { was: 1.0, now: 1.3 },
  // W4-20: open rides (measure in w4-20/measure.md); the push-bike stays (its handlebar would leave reach).
  'ranger-buggy': { was: -0.096, now: 0.004 },
  'bubble-mobile': { was: 0, now: 0.05 },
};

/** Other vehicles' driver seats, as of the vans gap. A seat that moves later goes in MOVED and here, on purpose. */
const SEATS: Record<string, readonly number[]> = {
  'shell-camper': [0.324, 0.558, 0.846],
  'fire-engine': [0.3, 0.5, 1],
  'hoa-van': [0, 0.94, 0.63],
  'taxi': [0.45, 0.36, -0.2],
  'push-bike': [0, 0.3, -0.6],
  'ride-on': [0, 0.42, -0.52],
  'zero-turn': [0, 0.45, -0.45],
  'lowrider': [0, 0.44, -0.52],
  'golf-cart': [0.42, 0.72, -0.3],
  'mulch-spreader': [0, 0.9, 0.08],
};

describe('van seats', () => {
  for (const [kind, m] of Object.entries(MOVED) as [VehicleKind, { was: number; now: number }][]) {
    it(`${kind}: seat z ${m.was} -> ${m.now}, hip gap to the cab wall is at least 0.15 m`, () => {
      const spec = VEHICLES[kind];
      expect(spec.seat[2]).toBeCloseTo(m.now, 6);
      expect(measureSeatBack(spec).gaps[0]).toBeGreaterThanOrEqual(0.15);
    });
  }
  // The steering reach (every grip 0.6..1.6 arm lengths from its shoulder, hands on at every angle) is driveGrips.test.ts.
  it('seat points of the other vehicles are unchanged', () => {
    for (const [kind, seat] of Object.entries(SEATS)) expect([...VEHICLES[kind as VehicleKind].seat], kind).toEqual([...seat]);
  });
});
