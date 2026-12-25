// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { loadTour, saveTour } from './achievements';
import { ROOTWELL_SAVE_KEY } from './types';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(ROOTWELL_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('rootwell tour through defineStore', () => {
  it('reads the old shape and writes it back unchanged', () => {
    const old = '{"v":1,"doors":["a-door","b-door"]}';
    const s = fakeStorage(old);
    const doors = loadTour(s);
    expect([...doors]).toEqual(['a-door', 'b-door']);
    saveTour(s, doors);
    expect(s.m.get(ROOTWELL_SAVE_KEY)).toBe(old);
  });
});
