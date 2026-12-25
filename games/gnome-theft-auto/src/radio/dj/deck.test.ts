import { describe, expect, it } from 'vitest';
import { nextAlignTick, ticksToSeconds } from './deck';

describe('nextAlignTick', () => {
  it('lands on the song own bar lines, whatever the meter', () => {
    expect(nextAlignTick(0, 768, 1, 'bar')).toBe(768); // 4/4 at 192 PPQ
    expect(nextAlignTick(0, 576, 1, 'bar')).toBe(576); // 3/4
    expect(nextAlignTick(0, 768, 768, 'bar')).toBe(768);
  });
  it('measures from the origin, not from tick 0', () => {
    expect(nextAlignTick(1000, 576, 1500, 'bar')).toBe(1576);
    expect(nextAlignTick(1000, 576, 900, 'bar')).toBe(1000);
  });
  it('phrase lines are every 4 bars', () => {
    expect(nextAlignTick(0, 768, 3100, 'phrase')).toBe(6144);
    expect(nextAlignTick(0, 768, 100, 'phrase')).toBe(3072);
  });
});

describe('ticksToSeconds', () => {
  it('is steady at one tempo and averages through a glide', () => {
    expect(ticksToSeconds(192, 192, 120)).toBeCloseTo(0.5);
    expect(ticksToSeconds(192, 192, 100, 140)).toBeCloseTo(0.5);
  });
});
