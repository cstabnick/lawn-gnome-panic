// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { createLivingProgress, LIVING_KEY } from './watches';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(LIVING_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('living progress through defineStore', () => {
  it('writes the same JSON shape after a change', () => {
    const s = fakeStorage('{"hides":[],"places":["p-1"],"rides":[],"birds":[]}');
    const progress = createLivingProgress(s);
    expect(progress.add('hides', 'h-1')).toBe(true);
    expect(progress.add('hides', 'h-1')).toBe(false);
    expect(s.m.get(LIVING_KEY)).toBe('{"hides":["h-1"],"places":["p-1"],"rides":[],"birds":[]}');
  });
});
