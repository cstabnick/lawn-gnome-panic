import { describe, expect, it, vi } from 'vitest';
import { TILE } from '../config';
import type { World } from '../types';
import { lineHoldSeconds, resolvePos } from './director';

const worldWith = (marks: Record<string, [number, number]>): World =>
  ({ stage: { marks } }) as unknown as World;

describe('resolvePos', () => {
  it('passes a plain [x, z] through', () => {
    expect(resolvePos([3, -2], null)).toEqual([3, -2]);
  });

  it('resolves a mark to the centre of its cell', () => {
    const world = worldWith({ door: [2, 5] });
    const [x, z] = resolvePos('mark:door', world);
    expect(x).toBeCloseTo(2.5 * TILE);
    expect(z).toBeCloseTo(5.5 * TILE);
  });

  it('falls back to the origin with a warning for an unknown mark', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(resolvePos('mark:nope', worldWith({}))).toEqual([0, 0]);
    expect(resolvePos('mark:door', null)).toEqual([0, 0]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('lineHoldSeconds', () => {
  it('never holds shorter than the voice', () => {
    expect(lineHoldSeconds('hi', 5)).toBe(5);
  });

  it('grows with the length of the text', () => {
    const short = lineHoldSeconds('a short line', 0);
    const long = lineHoldSeconds('a much longer line that takes a while to read through', 0);
    expect(long).toBeGreaterThan(short);
    expect(short).toBeCloseTo(1.2 + 12 / 22);
  });
});
