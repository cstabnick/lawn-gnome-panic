import { describe, expect, it } from 'vitest';
import type { GunKind } from '../types';
import { buyMods, GUNMOD_SAVE_KEY, gunModStorageForTest, ownedMods } from './gunModStore';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('gun mod store through defineStore', () => {
  it('reads the old-shape save and writes the same text back for unchanged mods', () => {
    const gun = 'pistol' as GunKind;
    const old = '{"owned":{"pistol":["red-dot"]},"fitted":{}}';
    const s = fakeStorage({ [GUNMOD_SAVE_KEY]: old });
    gunModStorageForTest(s);
    expect(ownedMods(gun).has('red-dot')).toBe(true);
    buyMods(gun, ['red-dot']);
    expect(s.map.get(GUNMOD_SAVE_KEY)).toBe(old);
    gunModStorageForTest(null);
  });
});
