import { describe, expect, it } from 'vitest';
import { SHOOT_SEAT, createTally, passengerShootRun } from './objectivesPassengerShoot';

describe('passenger-shoot tally', () => {
  it('counts a victim 10 m away with range 30', () => {
    const t = createTally(3, 30);
    expect(t.credit({ x: 0, z: 0 }, { x: 10, z: 0 })).toBe(true);
    expect(t.kills).toBe(1);
  });

  it('does not count a victim 50 m away with range 30', () => {
    const t = createTally(3, 30);
    expect(t.credit({ x: 0, z: 0 }, { x: 50, z: 0 })).toBe(false);
    expect(t.kills).toBe(0);
  });

  it('is done exactly when kills reaches the target and never exceeds it', () => {
    const t = createTally(2, 30);
    expect(t.done).toBe(false);
    t.credit({ x: 0, z: 0 }, { x: 1, z: 1 });
    expect(t.done).toBe(false);
    t.credit({ x: 0, z: 0 }, { x: 2, z: 2 });
    expect(t.done).toBe(true);
    expect(t.kills).toBe(2);
    t.credit({ x: 0, z: 0 }, { x: 3, z: 3 });
    expect(t.kills).toBe(2);
    expect(t.done).toBe(true);
  });
});

describe('passenger-shoot constants and runner', () => {
  it('seats the player in seat 1', () => {
    expect(SHOOT_SEAT).toBe(1);
  });

  it('exports the runner as a function', () => {
    expect(typeof passengerShootRun).toBe('function');
  });
});
