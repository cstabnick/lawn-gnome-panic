// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { createSportsStore, emptySportsSave } from './save';
import { SPORTS_SAVE_KEY } from './types';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(SPORTS_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('sports save through defineStore', () => {
  it('writes the same JSON shape after a change', () => {
    const old = JSON.stringify(emptySportsSave());
    const s = fakeStorage(old);
    const store = createSportsStore(s);
    store.setBoardOwned();
    expect(s.m.get(SPORTS_SAVE_KEY)).toBe(old.replace('"boardOwned":false', '"boardOwned":true'));
  });
});
