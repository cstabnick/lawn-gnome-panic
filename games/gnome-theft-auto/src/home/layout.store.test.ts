// Round trip: the home layout text (key gta-home-v1) is written back in the same shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { loadLayout, resetLayoutCache, saveLayout } from './layout';
import { FLOOR_COLOURS, WALL_COLOURS } from './types';

describe('home layout store (registry)', () => {
  it('loads the old shape and saves it back unchanged', () => {
    const old = `{"v":1,"kind":"flat","items":[],"stored":{},"wall":"${WALL_COLOURS[0].id}","floor":"${FLOOR_COLOURS[0].id}","next":1,"placedEver":0}`;
    const map = new Map<string, string>([['gta-home-v1', old]]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    resetLayoutCache();
    const l = loadLayout(st);
    saveLayout(l, st);
    expect(map.get('gta-home-v1')).toBe(old);
    resetLayoutCache();
  });
});
