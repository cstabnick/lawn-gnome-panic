// D53 (R2-FX08): a plane the player keeps after a scene is handed back flying, not stalled out of the sky.
import { describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import type { Vehicle } from '../types';

installFakeDom();
const g = globalThis as Record<string, unknown>;
if (!g.window) g.window = { addEventListener: () => {}, removeEventListener: () => {} };
const { handBackAircraft } = await import('./sceneVehicles');

function plane(over: Partial<Vehicle> = {}): Vehicle {
  return {
    y: 60, speed: 0, vy: -9, spec: { stallSpeed: 22 }, air: { pitch: 0.3, roll: 0.5, airborne: false, stalled: true }, ...over,
  } as unknown as Vehicle;
}

describe('handBackAircraft', () => {
  it('gives a slow plane in the air flying speed and a level attitude', () => {
    const v = plane();
    handBackAircraft(v, 0);
    expect(v.speed).toBeGreaterThanOrEqual(22 * 1.3);
    expect(v.vy).toBe(0);
    expect(v.air).toMatchObject({ pitch: 0, roll: 0, airborne: true, stalled: false });
  });
  it('keeps a faster plane at its speed', () => {
    const v = plane({ speed: 50 });
    handBackAircraft(v, 0);
    expect(v.speed).toBe(50);
  });
  it('leaves a parked plane and a ground vehicle alone', () => {
    const parked = plane({ y: 0.1 });
    handBackAircraft(parked, 0);
    expect(parked.speed).toBe(0);
    expect(parked.air?.stalled).toBe(true);
    const car = plane({ air: undefined, spec: {} as Vehicle['spec'] });
    handBackAircraft(car, 0);
    expect(car.speed).toBe(0);
  });
});
