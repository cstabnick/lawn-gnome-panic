// W4-12 gap: the driving style's own back lean must not push the body through the seat back. Each seated vehicle's
// `seatBack` (VehicleSpec) comes from its prefab's geometry (seatBackMeasure.ts), and the ride animator clamps the total
// backward rig rotation (style plus the seat's push) to it.
import { describe, expect, it } from 'vitest';
import { SEAT_LEAN_MAX, VEHICLES } from '../config';
import type { VehicleKind } from '../types';
import { isSeated, measureSeatBack, rideLean, SEAT_BACK_FAR, SEAT_BACK_FLOOR } from './seatBackMeasure';

const KINDS = (Object.keys(VEHICLES) as VehicleKind[]).filter((k) => isSeated(VEHICLES[k]));
/** Seeds 0..15 reach every npc driving style (ANY_STYLE has four) as well as the vehicle's own. */
const SEEDS = Array.from({ length: 16 }, (_, i) => i);
const EPS = 1e-6;

describe('seatBack values follow the geometry', () => {
  for (const kind of KINDS) {
    it(`${kind}: seatBack is the measured limit (floored at ${SEAT_BACK_FLOOR}), absent when the seat back is far`, () => {
      const m = measureSeatBack(VEHICLES[kind]);
      const sb = VEHICLES[kind].seatBack;
      if (m.limit >= SEAT_BACK_FAR) expect(sb).toBeUndefined();
      else {
        expect(sb).toBeDefined();
        // Never looser than the geometry (or the floor), and not needlessly tight either.
        expect(sb!).toBeLessThanOrEqual(Math.max(SEAT_BACK_FLOOR, m.limit) + 0.005);
        expect(sb!).toBeGreaterThanOrEqual(Math.max(SEAT_BACK_FLOOR, m.limit) - 0.02);
      }
    });
  }
});

describe('backward lean at peak acceleration stays within the vehicle seat back', () => {
  for (const kind of KINDS) {
    it(`${kind}: every driving style`, () => {
      const limit = VEHICLES[kind].seatBack ?? SEAT_BACK_FAR;
      for (const seed of SEEDS) {
        for (const npc of [false, true]) {
          const { back } = rideLean(kind, { seed, npc });
          expect(back, `${kind} seed ${seed} npc ${npc}`).toBeGreaterThanOrEqual(-limit - EPS);
        }
      }
    });
  }
});

describe('the clamp only changes vehicles that exceed their limit', () => {
  for (const kind of KINDS) {
    it(`${kind}: accelerating, cruising and braking`, () => {
      const limit = VEHICLES[kind].seatBack;
      for (const seed of SEEDS) {
        for (const npc of [false, true]) {
          for (const mode of ['accel', 'cruise', 'brake'] as const) {
            const before = rideLean(kind, { seed, npc, mode, ignoreSeatBack: true });
            const after = rideLean(kind, { seed, npc, mode });
            const exceeded = limit !== undefined && before.back < -limit - EPS;
            const ctx = `${kind} seed ${seed} npc ${npc} ${mode}`;
            if (exceeded) expect(after.back, ctx).toBeCloseTo(-limit, 4);
            else expect(after.back, ctx).toBeCloseTo(before.back, 6);
            // Braking and white knuckles lean forward from the style's pose: the same unless the style itself was brought forward.
            if (!exceeded) expect(after.fwd, ctx).toBeCloseTo(before.fwd, 6);
          }
        }
      }
    });
  }
  it('the default limit (no seatBack) is still SEAT_LEAN_MAX for the seat push', () => {
    const { back } = rideLean('combine', { seed: 3, npc: false });
    expect(back).toBeGreaterThanOrEqual(-Math.max(SEAT_LEAN_MAX, 0.23) - EPS);
  });
});
