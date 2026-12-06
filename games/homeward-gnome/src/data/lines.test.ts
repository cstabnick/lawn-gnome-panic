import { describe, expect, it } from 'vitest';
import { LINES, lineFor } from './lines';

const JOBS = ['d1', 'd2', 'd3', 'd4', 'd5'];
const KEYS = [
  ...JOBS.flatMap((j) => ['offer', 'taken', 'hatOff', 'manyThanks', 'thanks'].map((k) => `${j}.${k}`)),
  'd2.short', 'd2.bridge', 'burnet.talk', 'burnet.ration', 'nettle.morning', 'plantain.talk', 'sorrel.talk',
  'cress.dry', 'cress.rising', 'cress.high', 'pip.talk', 'comfrey.talk', 'comfrey.wind', 'yarrow.fence',
];

describe('lines', () => {
  it('has at least two short lines for every key', () => {
    for (const k of KEYS) {
      expect(LINES[k]?.length ?? 0, k).toBeGreaterThanOrEqual(2);
      for (const l of LINES[k]) expect(l.text.length, `${k}: ${l.text}`).toBeLessThan(110);
    }
  });
  it('lineFor wraps and returns null for unknown keys', () => {
    expect(lineFor('d1.offer', 7)).toBe(LINES['d1.offer'][7 % LINES['d1.offer'].length]);
    expect(lineFor('nope', 0)).toBeNull();
  });
});
