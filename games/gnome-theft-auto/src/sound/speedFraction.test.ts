// L121: riding the Spokewheel froze the game. The gondola has maxSpeed 0, the engine sound got 0 / 0 = NaN, and
// AudioParam.setTargetAtTime threw inside the frame loop.
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { speedFraction } from './engineModel';

describe('engine speed fraction', () => {
  it('is finite for every vehicle, including ones with no top speed', () => {
    for (const spec of Object.values(VEHICLES)) {
      for (const speed of [0, 3, -3]) expect(Number.isFinite(speedFraction(speed, spec.maxSpeed)), spec.kind).toBe(true);
    }
    expect(speedFraction(0, VEHICLES['spoke-gondola'].maxSpeed)).toBe(0);
  });

  it('is |speed| / maxSpeed', () => {
    expect(speedFraction(-10, 20)).toBe(0.5);
    expect(speedFraction(30, 20)).toBe(1.5);
  });
});
