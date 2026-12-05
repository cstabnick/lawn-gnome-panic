import { describe, expect, it } from 'vitest';
import { SEAT_LEAN_MAX } from '../config';
import { newSeatWeight, stepSeatWeight } from './seatWeight';

const DT = 1 / 60;

describe('seat weight', () => {
  it('stays at zero with no motion', () => {
    const s = newSeatWeight();
    for (let i = 0; i < 300; i++) expect(stepSeatWeight(s, 0, DT)).toBe(0);
  });

  it('a stop leans forward, then settles back near zero', () => {
    const s = newSeatWeight();
    let peak = 0;
    for (let i = 0; i < 60; i++) peak = Math.max(peak, stepSeatWeight(s, 8, DT)); // braking for a second
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(SEAT_LEAN_MAX * 1.3);
    let lean = 0;
    for (let i = 0; i < 240; i++) lean = stepSeatWeight(s, 0, DT); // stopped
    expect(Math.abs(lean)).toBeLessThan(0.005);
  });

  it('survives a long frame', () => {
    const s = newSeatWeight();
    const lean = stepSeatWeight(s, 30, 0.5);
    expect(Number.isFinite(lean)).toBe(true);
    expect(Math.abs(lean)).toBeLessThan(1);
  });

  it('pushes back a little when speeding up', () => {
    const s = newSeatWeight();
    let low = 0;
    for (let i = 0; i < 60; i++) low = Math.min(low, stepSeatWeight(s, -6, DT));
    expect(low).toBeLessThan(0);
    expect(low).toBeGreaterThan(-SEAT_LEAN_MAX);
  });
});
