import { describe, expect, it } from 'vitest';
import { MEGA_BLOCK, tunnelLamps } from './megaBlock';

describe('R3-G1: the Double Pot tunnel is lit at night', () => {
  const { roof } = MEGA_BLOCK;
  const lamps = tunnelLamps();
  it('has lamps at both tunnel mouths, over the road', () => {
    for (const mouthZ of [roof.minZ, roof.maxZ]) {
      expect(lamps.some((l) => Math.abs(l.z - mouthZ) <= 2 && l.x >= 115 && l.x <= 125)).toBe(true);
    }
  });
  it('every lamp hangs under the slab, on the road, with a light pool', () => {
    for (const l of lamps) {
      expect(l.x).toBeGreaterThanOrEqual(115);
      expect(l.x).toBeLessThanOrEqual(125);
      expect(l.z).toBeGreaterThan(roof.minZ);
      expect(l.z).toBeLessThan(roof.maxZ);
      expect(l.y).toBeLessThan(roof.y - roof.thickness);
      expect(l.pool).toBeGreaterThan(0);
    }
  });
  it('the pools leave no unlit gap along the road centre line (neighbours overlap)', () => {
    const zs = lamps.filter((l) => l.x === 116).map((l) => l.z).sort((a, b) => a - b);
    const r = lamps.find((l) => l.x === 116)!.pool;
    for (let i = 0; i + 1 < zs.length; i++) expect(zs[i + 1] - zs[i]).toBeLessThanOrEqual(2 * r);
  });
});
