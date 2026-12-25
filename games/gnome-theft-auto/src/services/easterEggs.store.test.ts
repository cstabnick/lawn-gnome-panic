import { describe, expect, it } from 'vitest';
import { COLLECTIBLES_KEY, loadCollected, saveCollected } from './easterEggs';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('collectibles through defineStore', () => {
  it('reads the old-shape save and writes the same text back for an unchanged collection', () => {
    const old = '{"acorns":["a1"],"shards":["s1"],"signs":[]}';
    const s = fakeStorage({ [COLLECTIBLES_KEY]: old });
    const loaded = loadCollected(s);
    expect(loaded.acorns).toEqual(['a1']);
    saveCollected(loaded, s);
    expect(s.map.get(COLLECTIBLES_KEY)).toBe(old);
  });
});
