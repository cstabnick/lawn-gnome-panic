// Round trip through defineStore: the stored text stays the same shape as before the store.
import { describe, expect, it } from 'vitest';
import { CHECKLIST, CHECKLIST_KEY, createChecklistStore } from './checklist';

function fakeStorage(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(CHECKLIST_KEY, initial);
  return { m, getItem: (key: string) => m.get(key) ?? null, setItem: (key: string, value: string) => void m.set(key, value) };
}

describe('unmown checklist through defineStore', () => {
  it('keeps known ids in the stored array and writes it back', () => {
    const [first, second] = CHECKLIST;
    const s = fakeStorage(JSON.stringify([first.id, 'not-an-id']));
    const store = createChecklistStore(s);
    expect([...store.seen()]).toEqual([first.id]);
    expect(store.mark(second.id)).toBe(true);
    expect(s.m.get(CHECKLIST_KEY)).toBe(JSON.stringify([first.id, second.id]));
  });
});
