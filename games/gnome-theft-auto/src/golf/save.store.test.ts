// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { createGolfStore, emptyGolfSave } from './save';
import { GOLF_SAVE_KEY } from './types';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(GOLF_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('golf save through defineStore', () => {
  it('writes the same JSON shape after a change', () => {
    const old = JSON.stringify(emptyGolfSave());
    const s = fakeStorage(old);
    const store = createGolfStore(s);
    store.breakBoard();
    expect(s.m.get(GOLF_SAVE_KEY)).toBe(old.replace('"boardBroken":false', '"boardBroken":true'));
  });
});
