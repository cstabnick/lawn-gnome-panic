import { describe, it, expect } from 'vitest';
import { flatGround, slopeGround, v3 } from '@lawn/vehicle';
import { angleDiff, createGroundProbe, sweepCapsule, vehicleCapsule, wallBounce } from './groundProbe';
import type { Box } from '../view/buildings';

const flat3 = createGroundProbe(() => 3);
const deg15 = (15 * Math.PI) / 180;
const slope15 = createGroundProbe((x) => x * Math.tan(deg15));
const noTiles = () => false;
const YAW_PLUS_X = Math.PI / 2; // forward = (sin, cos) = (1, 0)

function box(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): Box {
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

// A thin wall across +x at x in [5, 5.3], 0..3 m tall.
const wall = box(5, 0, -20, 5.3, 3, 20);

describe('createGroundProbe', () => {
  it('flat ground at 3: a straight-down cast from y=5 hits at distance 2 with normal up', () => {
    const hit = flat3.cast(v3(0, 5, 0), v3(0, -1, 0), 10);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeCloseTo(2, 6);
    expect(hit!.normal.x).toBeCloseTo(0, 9);
    expect(hit!.normal.y).toBeCloseTo(1, 9);
    expect(hit!.normal.z).toBeCloseTo(0, 9);
    expect(hit!.point.y).toBeCloseTo(3, 9);
  });

  it('a slanted cast matches flatGround(3) within 1e-3', () => {
    const origin = v3(0, 5, 0);
    const dir = v3(0.4, -1, 0.2);
    const a = flat3.cast(origin, dir, 20)!;
    const b = flatGround(3).cast(origin, dir, 20)!;
    expect(a).not.toBeNull();
    expect(Math.abs(a.distance - b.distance)).toBeLessThan(1e-3);
    expect(Math.abs(a.point.x - b.point.x)).toBeLessThan(1e-3);
    expect(Math.abs(a.point.y - b.point.y)).toBeLessThan(1e-3);
    expect(Math.abs(a.point.z - b.point.z)).toBeLessThan(1e-3);
    expect(Math.abs(a.normal.y - b.normal.y)).toBeLessThan(1e-3);
  });

  it('a 15 degree slope matches slopeGround(15 deg) hit point and normal within 1e-3', () => {
    const origin = v3(-1, 4, 0);
    const dir = v3(0.2, -1, 0.1);
    const a = slope15.cast(origin, dir, 30)!;
    const b = slopeGround(deg15).cast(origin, dir, 30)!;
    expect(a).not.toBeNull();
    expect(Math.abs(a.point.x - b.point.x)).toBeLessThan(1e-3);
    expect(Math.abs(a.point.y - b.point.y)).toBeLessThan(1e-3);
    expect(Math.abs(a.point.z - b.point.z)).toBeLessThan(1e-3);
    expect(Math.abs(a.normal.x - b.normal.x)).toBeLessThan(1e-3);
    expect(Math.abs(a.normal.y - b.normal.y)).toBeLessThan(1e-3);
    expect(Math.abs(a.normal.z - b.normal.z)).toBeLessThan(1e-3);
  });

  it('a cast starting underground hits at distance 0 when pointing down', () => {
    const hit = flat3.cast(v3(0, 1, 0), v3(0, -1, 0), 10);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBe(0);
    expect(hit!.point.y).toBeCloseTo(3, 9);
    expect(hit!.normal.y).toBeCloseTo(1, 9);
  });

  it('a cast that is too short misses and returns null', () => {
    expect(flat3.cast(v3(0, 5, 0), v3(0, -1, 0), 1)).toBeNull();
  });

  it('a cast pointing away from the ground returns null', () => {
    expect(flat3.cast(v3(0, 5, 0), v3(0, 1, 0), 10)).toBeNull();
  });
});

describe('vehicleCapsule', () => {
  it('r = halfWidth + 0.05, off = radius - r', () => {
    const c = vehicleCapsule({ radius: 2.5, halfWidth: 1 });
    expect(c.r).toBeCloseTo(1.05, 9);
    expect(c.off).toBeCloseTo(1.45, 9);
  });

  it('off is zero when the radius does not exceed r', () => {
    const c = vehicleCapsule({ radius: 0.5, halfWidth: 1 });
    expect(c.r).toBeCloseTo(1.05, 9);
    expect(c.off).toBe(0);
  });
});

describe('sweepCapsule', () => {
  const cap = vehicleCapsule({ radius: 2, halfWidth: 1 }); // r 1.05, off 0.95

  it('a capsule at 20 m/s in 0.33 m frames never tunnels through a thin wall', () => {
    let x = 0, z = 0;
    let everHit = false;
    for (let frame = 0; frame < 100; frame++) {
      const p = sweepCapsule(x, z, x + 20 / 60, z, YAW_PLUS_X, cap, [wall], noTiles, 0);
      x = p.x; z = p.z;
      if (p.hit) {
        everHit = true;
        expect(p.nx).toBeCloseTo(-1, 6);
        expect(p.nz).toBeCloseTo(0, 6);
      }
    }
    expect(everHit).toBe(true);
    expect(x).toBeLessThan(5);
    expect(x + cap.off).toBeLessThanOrEqual(5 - cap.r + 1e-6);
  });

  it('a single 20 m step into a thin wall never tunnels, ends outside it and reports a normal facing back', () => {
    const p = sweepCapsule(0, 0, 20, 0, YAW_PLUS_X, cap, [wall], noTiles, 0);
    expect(p.hit).toBe(true);
    expect(p.x).toBeLessThan(5);
    expect(p.x + cap.off).toBeLessThanOrEqual(5 - cap.r + 1e-6);
    expect(p.nx).toBeCloseTo(-1, 6);
    expect(p.nz).toBeCloseTo(0, 6);
  });

  it('a glancing hit slides along the wall', () => {
    const p = sweepCapsule(0, 0, 20, 10, YAW_PLUS_X, cap, [wall], noTiles, 0);
    expect(p.hit).toBe(true);
    expect(p.x).toBeLessThan(5);
    expect(p.z).toBeGreaterThan(5);
  });

  it('a blocked tile stops it', () => {
    // Tiles with tx = 5 cover x in [10, 12).
    const p = sweepCapsule(0, 0, 20, 0, YAW_PLUS_X, cap, [], (tx) => tx === 5, 0);
    expect(p.hit).toBe(true);
    expect(p.x + cap.off).toBeLessThanOrEqual(10 - cap.r + 1e-6);
    expect(p.x).toBeLessThan(10);
    expect(p.nx).toBeCloseTo(-1, 6);
  });

  it('open ground returns the target point with hit false', () => {
    const p = sweepCapsule(0, 0, 20, 7, YAW_PLUS_X, cap, [], noTiles, 0);
    expect(p.hit).toBe(false);
    expect(p.x).toBeCloseTo(20, 9);
    expect(p.z).toBeCloseTo(7, 9);
    expect(p.nx).toBe(0);
    expect(p.nz).toBe(0);
  });

  it('a box entirely above the vehicle is ignored', () => {
    const high = box(5, 5, -20, 5.3, 8, 20);
    const p = sweepCapsule(0, 0, 20, 0, YAW_PLUS_X, cap, [high], noTiles, 0);
    expect(p.hit).toBe(false);
    expect(p.x).toBeCloseTo(20, 9);
  });

  it('a box entirely below the vehicle is ignored', () => {
    const low = box(5, -4, -20, 5.3, 0, 20);
    const p = sweepCapsule(0, 0, 20, 0, YAW_PLUS_X, cap, [low], noTiles, 0);
    expect(p.hit).toBe(false);
    expect(p.x).toBeCloseTo(20, 9);
  });
});

describe('wallBounce', () => {
  it('a head-on hit loses speed and rebounds with restitution', () => {
    // Wall normal (1, 0) points back at the vehicle; the vehicle moves at -10 into the wall.
    const b = wallBounce(-10, 0, 1, 0);
    expect(b.impact).toBeCloseTo(10, 9);
    expect(b.vx).toBeCloseTo(1.5, 9);
    expect(Math.abs(b.vx)).toBeLessThan(10);
    expect(b.vz).toBeCloseTo(0, 9);
  });

  it('moving away from the wall gives impact 0 and leaves the velocity alone', () => {
    const b = wallBounce(5, 2, 1, 0);
    expect(b.impact).toBe(0);
    expect(b.vx).toBe(5);
    expect(b.vz).toBe(2);
  });

  it('a glancing hit keeps most of its along-wall speed', () => {
    const b = wallBounce(-1, 10, 1, 0);
    expect(b.impact).toBeCloseTo(1, 9);
    expect(b.vz).toBeGreaterThan(9);
  });
});

describe('angleDiff', () => {
  it('returns the shortest signed difference', () => {
    expect(angleDiff(0.1, 6.2)).toBeCloseTo(0.1 + 0.0831853, 4);
    expect(angleDiff(Math.PI / 2, 0)).toBeCloseTo(Math.PI / 2, 9);
  });
});
