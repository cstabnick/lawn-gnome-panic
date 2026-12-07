// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { emptySocietySave, loadSocietySave, updateSocietySave, SOCIETY_SAVE_KEY } from './save';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(SOCIETY_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('societies save through defineStore', () => {
  it('writes the same JSON shape after a change', () => {
    const old = JSON.stringify(emptySocietySave());
    const s = fakeStorage(old);
    expect(loadSocietySave(s)).toEqual(emptySocietySave());
    updateSocietySave((save) => { save.sermonsStood = 1; }, s);
    expect(s.m.get(SOCIETY_SAVE_KEY)).toBe(old.replace('"sermonsStood":0', '"sermonsStood":1'));
  });
});
