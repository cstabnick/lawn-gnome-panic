// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { createRacingStore, emptyRacingSave, RACING_SAVE_KEY } from './save';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(RACING_SAVE_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('racing save through defineStore', () => {
  it('writes the same JSON shape after a change', () => {
    const old = JSON.stringify({ v: 1, ...emptyRacingSave() });
    const s = fakeStorage(old);
    const store = createRacingStore(s);
    store.noteOnlineWin();
    expect(s.m.get(RACING_SAVE_KEY)).toBe(old.replace('"onlineWins":0', '"onlineWins":1'));
  });
});
