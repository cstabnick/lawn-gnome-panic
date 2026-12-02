import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { CAMPUS_PARKED } from './carPark';
import { CAMPUS } from './types';

/** Bay centres from grounds.ts: x 1016.5 + 5k (k = 0..6), north row z -186.25, south row z -173.75. */
const BAYS: { k: number; x: number; z: number; row: 'north' | 'south' }[] = [];
for (let k = 0; k <= 6; k++) {
  BAYS.push({ k, x: 1016.5 + 5 * k, z: -186.25, row: 'north' });
  BAYS.push({ k, x: 1016.5 + 5 * k, z: -173.75, row: 'south' });
}

/** The bay a spot sits in (within 0.6 m of its centre), or null. */
function bayOf(x: number, z: number) {
  return BAYS.find((b) => Math.hypot(x - b.x, z - b.z) <= 0.6) ?? null;
}

describe('campus car park', () => {
  it('lies inside the car park', () => {
    for (const p of CAMPUS_PARKED) {
      expect(p.x).toBeGreaterThanOrEqual(CAMPUS.parking.minX);
      expect(p.x).toBeLessThanOrEqual(CAMPUS.parking.maxX);
      expect(p.z).toBeGreaterThanOrEqual(CAMPUS.parking.minZ);
      expect(p.z).toBeLessThanOrEqual(CAMPUS.parking.maxZ);
    }
  });

  it('parks five cars, one per bay, each inside a bay', () => {
    expect(CAMPUS_PARKED).toHaveLength(5);
    const used = new Set<string>();
    for (const p of CAMPUS_PARKED) {
      const bay = bayOf(p.x, p.z);
      expect(bay, `spot at (${p.x}, ${p.z}) is not in a bay`).not.toBeNull();
      const id = `${bay!.row}-${bay!.k}`;
      expect(used.has(id), `two cars in ${id}`).toBe(false);
      used.add(id);
    }
  });

  it('faces each car into its bay (north row yaw PI, south row yaw 0)', () => {
    for (const p of CAMPUS_PARKED) {
      const bay = bayOf(p.x, p.z)!;
      expect(p.yaw).toBe(bay.row === 'north' ? Math.PI : 0);
    }
  });

  it("puts the Dean's car in the DEAN bay (north row, east-most)", () => {
    const dean = CAMPUS_PARKED.find((p) => p.kind === 'deux-pots' && Math.abs(p.x - 1046.5) < 0.1);
    expect(dean).toBeDefined();
    expect(bayOf(dean!.x, dean!.z)).toMatchObject({ row: 'north', k: 6 });
  });

  it('uses only civilian land vehicles that exist in VEHICLES', () => {
    for (const p of CAMPUS_PARKED) {
      const spec = VEHICLES[p.kind];
      expect(spec, `unknown kind ${p.kind}`).toBeDefined();
      expect(spec.boat ?? false).toBe(false);
      expect(spec.flies).toBe(false);
    }
  });
});
