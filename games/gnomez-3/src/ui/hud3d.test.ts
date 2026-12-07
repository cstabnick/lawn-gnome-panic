import { describe, expect, it } from 'vitest';
import { bearingLetter, compassOffset, formatClock, mossColor } from './hud3d';

describe('hud3d pure helpers', () => {
  it('bearingLetter reads the compass from forward yaw (yaw pi faces -Z, north)', () => {
    expect(bearingLetter(Math.PI)).toBe('N');
    expect(bearingLetter(0)).toBe('S');
    expect(bearingLetter(Math.PI / 2)).toBe('E');
    expect(bearingLetter(-Math.PI / 2)).toBe('W');
    expect(bearingLetter(Math.PI * 0.75)).toBe('NE');
  });

  it('formatClock gives day (1-based), 24 h time, zero padded', () => {
    expect(formatClock({ tick: 0, day: 2, hour: 14.0833, season: 0 })).toBe('Day 3  14:05');
    expect(formatClock({ tick: 0, day: 0, hour: 0, season: 1 })).toBe('Day 1  00:00');
  });

  it('mossColor differs between healthy and fully mossed', () => {
    expect(mossColor(0)).not.toBe(mossColor(1));
    expect(mossColor(0)).toBe('rgb(192,57,43)');
  });

  it('compassOffset wraps: yaw and yaw + 2pi give the same offset', () => {
    const yaw = 0.7;
    const a = compassOffset(yaw, 200);
    const b = compassOffset(yaw + Math.PI * 2, 200);
    expect(Math.abs(a - b)).toBeLessThan(1e-6);
    expect(Math.abs(compassOffset(-1.3, 150) - compassOffset(-1.3 + Math.PI * 4, 150))).toBeLessThan(1e-6);
  });
});
