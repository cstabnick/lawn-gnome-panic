// The director's pure clock rules: the mount gate holds the scene clock until a mount sequence is done, and the fade
// curve runs 1 to 0 on a fade-in and 0 to 1 on a fade-out.
import { describe, expect, it } from 'vitest';
import { fadePhase, gate } from './clock';

describe('gate', () => {
  it('lets the clock move freely with no mounts', () => {
    expect(gate(2, [], 2.5)).toBe(2.5);
  });

  it('never moves the clock backwards', () => {
    expect(gate(3, [], 2)).toBe(3);
  });

  it('holds the clock at the mount end until the sequence is done', () => {
    const mounts = [{ done: false, end: 4 }];
    expect(gate(3, mounts, 5)).toBe(3.999);
    expect(gate(3, [{ done: true, end: 4 }], 5)).toBe(5);
  });

  it('keeps the clock where it is when the mount end is already behind it', () => {
    expect(gate(4.5, [{ done: false, end: 4 }], 6)).toBe(4.5);
  });
});

describe('fadePhase', () => {
  it('fades in from black to clear over fadeIn seconds', () => {
    expect(fadePhase('in', 0, 0.7, 0.7)).toBe(1);
    expect(fadePhase('in', 0.35, 0.7, 0.7)).toBeCloseTo(0.5);
  });

  it('fades out from clear to black over fadeOut seconds', () => {
    expect(fadePhase('out', 0, 0.7, 0.7)).toBe(0);
    expect(fadePhase('out', 0.35, 0.7, 0.7)).toBeCloseTo(0.5);
  });

  it('is clear in the play, off and after phases', () => {
    expect(fadePhase('play', 9, 0.7, 0.7)).toBe(0);
    expect(fadePhase('off', 9, 0.7, 0.7)).toBe(0);
    expect(fadePhase('after', 9, 0.7, 0.7)).toBe(0);
  });
});
