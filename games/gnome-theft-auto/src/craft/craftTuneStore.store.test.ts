// Round trip: the craft tune save text (key gta-craft-tune-v1) keeps its shape after the registry store took over.
import { afterEach, describe, expect, it } from 'vitest';
import { craftTuneStorageForTest, getCraftTune, saveCraftTune } from './craftTuneStore';
import { NO_TUNE } from './tuning';

function fake(text: string) {
  const map = new Map<string, string>([['gta-craft-tune-v1', text]]);
  return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
}

afterEach(() => craftTuneStorageForTest(null));

describe('craft tune store (registry)', () => {
  it('keeps the old shape after a load and a save', () => {
    const old = '{"push-bike":{"engine":1,"topSpeed":2,"handling":0,"lift":0}}';
    const st = fake(old);
    craftTuneStorageForTest(st);
    expect(getCraftTune('push-bike').topSpeed).toBe(2);
    saveCraftTune('push-bike', getCraftTune('push-bike'));
    expect(st.map.get('gta-craft-tune-v1')).toBe(old);
    saveCraftTune('push-bike', { ...NO_TUNE });
    expect(st.map.get('gta-craft-tune-v1')).toBe('{}');
  });
});
