// Round trip: the jobs career save text (key gta-jobs-v1) is written back unchanged by commit().
import { describe, expect, it } from 'vitest';
import { createJobsStore, emptySave, serializeSave } from './career';

describe('jobs career store (registry)', () => {
  it('commit writes the same text it loaded', () => {
    const map = new Map<string, string>();
    const old = serializeSave({ ...emptySave(), parcels: 3 });
    map.set('gta-jobs-v1', old);
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const s = createJobsStore(st);
    expect(s.get().parcels).toBe(3);
    s.commit();
    expect(map.get('gta-jobs-v1')).toBe(old);
  });
});
