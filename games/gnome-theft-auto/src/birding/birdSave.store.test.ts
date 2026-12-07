// Round trip: the birding save text (key gta-birding-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createBirdStore } from './birdSave';

describe('bird store (registry)', () => {
  it('an unchanged optics setting writes the old shape back unchanged', () => {
    const map = new Map<string, string>();
    const old = '{"v":1,"seen":{},"heard":["robin"],"photos":[],"claimed":0,"optics":0}';
    map.set('gta-birding-v1', old);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const s = createBirdStore(st);
    expect(s.hasHeard('robin')).toBe(true);
    s.setOptics(0);
    expect(map.get('gta-birding-v1')).toBe(old);
  });
});
