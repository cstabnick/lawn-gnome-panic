import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../types';
import type { PlaceQuery } from './place';
import { validateLine } from './placeLines';

const flat: PlaceQuery = { heightAt: () => 0, slopeDeg: () => 0, depthAt: () => 0, inBounds: () => true };
const wet: PlaceQuery = { ...flat, depthAt: () => 0.3 };

describe('validateLine: rope', () => {
  it('passes a short downhill line on dry ground', () => {
    const r = validateLine('rope', [0, 5, 0], [3, 1, 0], flat);
    expect(r.ok).toBe(true);
    expect(r.reason).toBe('');
  });
  it('fails when the top is not higher', () => {
    expect(validateLine('rope', [0, 1, 0], [3, 1, 0], flat).reason).toBe('Rope must run downhill');
  });
  it('fails when too long', () => {
    expect(validateLine('rope', [0, 9.2, 0], [0, 0, 0], flat).reason).toBe('Line too long: 9.2 / 8 m');
  });
  it('fails when too steep', () => {
    expect(validateLine('rope', [0, 5, 0], [1, 0, 0], flat).reason).toBe('Too steep: 79 / 70°');
  });
  it('fails when an end is wet', () => {
    const r = validateLine('rope', [0, 5, 0], [3, 1, 0], wet);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('Needs ground at both ends');
  });
});

describe('validateLine: ladder', () => {
  it('passes a ledge of 2 m with the ladder leaning on it', () => {
    expect(validateLine('ladder', [0, 2, 0], [1, 0, 0], flat).ok).toBe(true);
  });
  it('fails a ledge that is too low', () => {
    expect(validateLine('ladder', [0, 0.3, 0], [0, 0, 0], flat).reason).toBe('Ledge too low: 0.3 / 0.5 m');
  });
  it('fails a ledge that is too high', () => {
    expect(validateLine('ladder', [0, 3.4, 0], [0, 0, 0], flat).reason).toBe('Ledge too high: 3.4 / 3 m');
  });
  it('fails when the ladder does not lean on the ledge', () => {
    expect(validateLine('ladder', [0, 2, 0], [2, 0, 0], flat).reason).toBe('Ladder must lean on the ledge');
  });
  it('fails when an end is wet', () => {
    expect(validateLine('ladder', [0, 2, 0], [1, 0, 0], wet).reason).toBe('Needs ground at both ends');
  });
});

describe('validateLine: ropeBridge', () => {
  it('passes a bridge of 8 m between level ends', () => {
    expect(validateLine('ropeBridge', [0, 2, 0], [8, 2, 0], flat).ok).toBe(true);
  });
  it('fails a span that is too long', () => {
    expect(validateLine('ropeBridge', [0, 2, 0], [12.4, 2, 0], flat).reason).toBe('Span too long: 12.4 / 12 m');
  });
  it('fails ends that are too uneven', () => {
    expect(validateLine('ropeBridge', [0, 2.3, 0], [5, 0, 0], flat).reason).toBe('Ends too uneven: 2.3 / 2 m');
  });
  it('fails when an end is wet', () => {
    expect(validateLine('ropeBridge', [0, 2, 0], [8, 2, 0], wet).reason).toBe('Needs ground at both ends');
  });
});

describe('validateLine: zip', () => {
  it('passes the world.md zip (90, 13, -55) -> (55, 2.5, -40) on a flat-0 query', () => {
    const r = validateLine('zip', [90, 13, -55], [55, 2.5, -40], flat);
    expect(r.ok).toBe(true);
    expect(r.reason).toBe('');
  });
  it('fails a line that is too short', () => {
    expect(validateLine('zip', [0, 13, 0], [6, 2.5, 0], flat).reason).toBe('Too short: 6.0 / 8 m');
  });
  it('fails a line that is too long', () => {
    expect(validateLine('zip', [0, 13, 0], [41, 2.5, 0], flat).reason).toBe('Too long: 41.0 / 40 m');
  });
  it('fails a drop that is too shallow', () => {
    expect(validateLine('zip', [0, 13, 0], [38, 12, 0], flat).reason).toBe('Drop too shallow: 3 / 5 %');
  });
  it('fails a drop that is too steep', () => {
    expect(validateLine('zip', [0, 13, 0], [10, 9.6, 0], flat).reason).toBe('Drop too steep: 34 / 30 %');
  });
  it('fails a cable that runs into a ridge', () => {
    const ridge: PlaceQuery = { ...flat, heightAt: (x) => (x >= 15 && x <= 25 ? 13 : 0) };
    expect(validateLine('zip', [0, 13, 0], [40, 2.5, 0], ridge).reason).toBe('Line blocked');
  });
});
