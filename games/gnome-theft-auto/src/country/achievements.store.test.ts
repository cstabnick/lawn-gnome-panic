// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { loadCountrySave, saveCountrySave } from './achievements';
import { COUNTRY_SAVE_KEY } from './types';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(COUNTRY_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('country achievements through defineStore', () => {
  it('reads the old shape and writes it back unchanged', () => {
    const old = '{"v":1,"sites":["estate-a"],"camps":["camp-west-1"],"deer":2,"mansion":false}';
    const s = fakeStorage(old);
    const save = loadCountrySave(s);
    expect(save).toEqual({ sites: ['estate-a'], camps: ['camp-west-1'], deer: 2, mansion: false });
    saveCountrySave(s, save);
    expect(s.m.get(COUNTRY_SAVE_KEY)).toBe(old);
  });
});
