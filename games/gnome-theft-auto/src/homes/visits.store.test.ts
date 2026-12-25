// Round trip: the visited-homes text (key gta-homes-visited-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { HOMES } from './data';
import { createHomeVisits } from './visits';

describe('home visits store (registry)', () => {
  it('loads the old list and appends a newly visited door in the same shape', () => {
    const first = 'mayor-mulch';
    const map = new Map<string, string>([['gta-homes-visited-v1', JSON.stringify([first])]]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const v = createHomeVisits({ increment: () => undefined, toast: () => undefined, storage: st });
    expect(v.visited()).toEqual([first]);
    const other = HOMES.find((h) => h.acknowledged && h.door && h.characterId !== 'player' && h.characterId !== first);
    expect(other?.door).toBeDefined();
    v.update(other!.door![0], other!.door![1]);
    expect(map.get('gta-homes-visited-v1')).toBe(JSON.stringify([first, other!.characterId]));
  });
});
