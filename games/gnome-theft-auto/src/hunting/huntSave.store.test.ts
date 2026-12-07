// Round trip: the hunting save text (key gta-hunting-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createHuntStore, emptyHuntSave } from './huntSave';

function fake(): Pick<Storage, 'getItem' | 'setItem'> & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
}

describe('hunting store (registry)', () => {
  it('an empty sale writes the old shape back unchanged', () => {
    const st = fake();
    const old = JSON.stringify({ ...emptyHuntSave(), licensed: true });
    st.map.set('gta-hunting-v1', old);
    const s = createHuntStore(st);
    expect(s.licensed()).toBe(true);
    s.sellAll();
    expect(st.map.get('gta-hunting-v1')).toBe(old);
  });
});
