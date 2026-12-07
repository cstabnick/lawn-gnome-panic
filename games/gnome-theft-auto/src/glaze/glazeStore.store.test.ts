import { describe, expect, it } from 'vitest';
import { defaultLoadout, encodeLoadout } from '@lawn/glaze';
import type { VehicleKind } from '../types';
import { GLAZE_SAVE_KEY, glazeStorageForTest, ownedLoadout, saveOwnedLoadout } from './glazeStore';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('glaze store through defineStore', () => {
  it('reads the old-shape save and writes the same text back for an unchanged loadout', () => {
    const kind = 'ride-on' as VehicleKind;
    const old = JSON.stringify({ 'ride-on': encodeLoadout(defaultLoadout(0x2255aa)) });
    const s = fakeStorage({ [GLAZE_SAVE_KEY]: old });
    glazeStorageForTest(s);
    const l = ownedLoadout(kind);
    expect(l).not.toBeNull();
    saveOwnedLoadout(kind, l!);
    expect(s.map.get(GLAZE_SAVE_KEY)).toBe(old);
    glazeStorageForTest(null);
  });
});
