// Round trip: the Pebblewick save text (key gta-outskirts-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createOutskirtsStore, emptyOutskirtsSave } from './save';

describe('outskirts store (registry)', () => {
  it('loads the old shape and writes it back with the wish count changed', () => {
    const map = new Map<string, string>([['gta-outskirts-v1', JSON.stringify(emptyOutskirtsSave())]]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const s = createOutskirtsStore(st);
    expect(s.addWish()).toBe(1);
    expect(map.get('gta-outskirts-v1')).toBe(JSON.stringify({ ...emptyOutskirtsSave(), wished: 1 }));
  });
});
