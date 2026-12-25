// Round trip: the mowing save text (key gta-mowing-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createMowRewards, emptyMowSave } from './rewards';

describe('mowing rewards store (registry)', () => {
  it('reset writes the empty save in the old shape', () => {
    const map = new Map<string, string>([['gta-mowing-v1', '{"v":1,"total":4,"lawn":1,"byKind":{"grass":4}}']]);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
    const rewards = createMowRewards({ increment: () => undefined, earn: () => undefined, toast: () => undefined, storage: st });
    expect(rewards.save().total).toBe(4);
    rewards.reset();
    expect(map.get('gta-mowing-v1')).toBe(JSON.stringify(emptyMowSave()));
  });
});
