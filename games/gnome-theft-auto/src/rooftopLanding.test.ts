// L75: a helicopter flown in from the side settles onto a tower roof helipad and stays there.
import { beforeEach, describe, expect, it } from 'vitest';
import { VEHICLES } from './config';
import { stepAircraft, floorUnder } from './craft/aircraft';
import { addRooftop, clearRooftops } from './interiors/rooftops';
import type { DriveControls, Vehicle, World } from './types';

const ROOF_Y = 40;
const tower = { minX: 0, maxX: 20, minZ: 0, maxZ: 20, h: ROOF_Y };

function copter(x: number, y: number, z: number, yaw: number): Vehicle {
  return {
    id: 7, kind: 'sycamore-copter', spec: VEHICLES['sycamore-copter'], x, y, z, yaw, speed: 0, vy: 0,
    driver: 'player', hp: 1,
  } as unknown as Vehicle;
}

describe('rooftop landing', () => {
  beforeEach(() => {
    clearRooftops();
    addRooftop({
      id: 'tower', ...tower, y: ROOF_Y, solid: true, parapet: true, pad: { x: 10, z: 10, r: 6 },
    } as never);
  });

  it('lands on the roof surface from a standard approach, at rest, undamaged', () => {
    const world = { boxes: [{ ...tower }], half: 900 } as unknown as World;
    let damaged = 0;
    const damage = (_v: Vehicle, a: number): void => { damaged += a; };
    // From 40 m out and 15 m over the roof, heading +x (yaw pi/2), the pad is straight ahead.
    const v = copter(-40, ROOF_Y + 15, 10, Math.PI / 2);
    const dt = 1 / 60;
    // Proportional approach: the speed target shrinks with the distance to the pad; descend once over it.
    const ctl = (): DriveControls => {
      const toPad = 10 - v.x;
      const target = Math.max(-3, Math.min(6, toPad * 0.3));
      const throttle = Math.max(-1, Math.min(1, (target - v.speed) * 0.5));
      const over = Math.abs(toPad) < 4;
      const alt = v.y - ROOF_Y;
      const lift = over ? (alt > 4 ? -0.5 : alt > 0.3 ? -0.2 : 0) : (alt < 10 ? 0.3 : 0);
      return { throttle, steer: 0, lift };
    };
    for (let i = 0; i < 60 * 90; i++) stepAircraft(v, ctl(), dt, world, damage);
    for (let i = 0; i < 60; i++) stepAircraft(v, { throttle: 0, steer: 0, lift: 0 }, dt, world, damage);
    expect(floorUnder(v.x, v.z, v.y).y).toBe(ROOF_Y);
    expect(v.x).toBeGreaterThan(0);
    expect(v.x).toBeLessThan(20);
    expect(Math.abs(v.y - ROOF_Y)).toBeLessThan(0.3);
    expect(Math.abs(v.speed)).toBeLessThan(0.5);
    expect(damaged).toBe(0);
  });
});
