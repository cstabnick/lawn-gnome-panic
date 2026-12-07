// Round trip: the fishing save text (key gta-fishing-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createFishStore, emptyFishSave } from './fishSave';

describe('fishing store (registry)', () => {
  it('loads the old shape and writes it back with one field changed', () => {
    const map = new Map<string, string>([['gta-fishing-v1', JSON.stringify(emptyFishSave())]]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const s = createFishStore(st);
    expect(s.data().derbyBest).toBe(0);
    expect(s.recordDerby(5)).toBe(true);
    expect(map.get('gta-fishing-v1')).toBe(JSON.stringify({ ...emptyFishSave(), derbyBest: 5 }));
  });
});
