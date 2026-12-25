import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { heightAt, waterAt } from '../terrain/terrain';
import type { Vehicle } from '../types';
import { flyerExit, flyerHeight } from './exitGuard';

function plane(x: number, y: number, z: number, extra: Partial<Vehicle> = {}): Vehicle {
  return { id: 1, kind: 'plane', spec: VEHICLES.plane, x, y, z, yaw: 0, speed: 0, vy: 0, driver: 'player', hp: 1, ...extra } as unknown as Vehicle;
}

describe('getting out of a flyer (L125)', () => {
  it('a plane landed on raised ground can be left (height is over the floor, not world y)', () => {
    // A crash site on a hillside (the old `v.y > 1.5` guard said "Too low to jump" anywhere the ground is above 1.5).
    let raised = { x: 0, z: 0, h: -Infinity };
    for (let x = -1500; x <= 1500 && raised.h < 8; x += 150) for (let z = -1500; z <= 1500; z += 150) {
      const h = heightAt(x, z);
      if (h > raised.h && !waterAt(x, z)) raised = { x, z, h };
      if (raised.h >= 8) break;
    }
    expect(raised.h).toBeGreaterThan(1.5);
    const v = plane(raised.x, raised.h, raised.z);
    expect(flyerHeight(v)).toBeCloseTo(0, 3);
    expect(flyerExit(v, flyerHeight(v))).toBe('out');
  });

  it('a stopped or wrecked plane perched a little above the floor lets the gnome out', () => {
    expect(flyerExit(plane(0, 0, 0), 2.5)).toBe('out');
    expect(flyerExit(plane(0, 0, 0, { speed: 12, vy: -3, hp: 0 }), 2.5)).toBe('out');
    expect(flyerExit(plane(0, 0, 0, { speed: 12, exploded: true }), 0)).toBe('out');
  });

  it('keeps the old rules in flight: bail high up, wait when low and moving, slow down when rolling fast', () => {
    expect(flyerExit(plane(0, 0, 0, { speed: 30 }), 40)).toBe('bail');
    expect(flyerExit(plane(0, 0, 0, { speed: 30, vy: -2 }), 2.5)).toBe('tooLow');
    expect(flyerExit(plane(0, 0, 0, { speed: 20 }), 0)).toBe('slowDown');
    expect(flyerExit(plane(0, 0, 0, { speed: 3 }), 0)).toBe('out');
  });
});
