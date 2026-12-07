// Round trip: the sky-traffic save text (key gta-sky-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createSkyProgress } from './progress';

describe('sky progress store (registry)', () => {
  it('loads the old list and writes the same list plus the new flag', () => {
    const map = new Map<string, string>([['gta-sky-v1', '["#spotted","ad-1"]']]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const ach = { unlock: () => undefined, increment: () => undefined };
    const p = createSkyProgress(ach, st);
    expect(p.markSpotted()).toBe(false);
    p.markTorn();
    expect(map.get('gta-sky-v1')).toBe('["#spotted","ad-1","#torn"]');
  });
});
