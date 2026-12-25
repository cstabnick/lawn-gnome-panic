import { describe, it, expect, beforeEach } from 'vitest';
import { recordLife, lives, clearChronicle, epitaph, summarise, type LifeRecord } from './chronicle';

const KEY = 'gnomez-3.chronicle';
let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  };
  clearChronicle();
});

function life(i: number, over: Partial<LifeRecord> = {}): LifeRecord {
  return {
    uid: i, name: `Gnome ${i}`, bornTick: 0, diedTick: 10, cause: 'shattered', folk: 0, rank: 0, notes: [],
    spawn: 'fresh', stats: { searched: 1, putDown: 0, daysLived: 1 }, ...over,
  };
}

describe('chronicle storage', () => {
  it('records lives oldest first', () => {
    recordLife(life(1));
    recordLife(life(2));
    expect(lives().map((l) => l.uid)).toEqual([1, 2]);
    expect(JSON.parse(store.get(KEY)!).length).toBe(2);
  });

  it('keeps only the last 200', () => {
    for (let i = 1; i <= 205; i++) recordLife(life(i));
    const all = lives();
    expect(all.length).toBe(200);
    expect(all[0].uid).toBe(6);
    expect(all[199].uid).toBe(205);
  });

  it('ignores malformed stored JSON', () => {
    store.set(KEY, '{not json');
    expect(lives()).toEqual([]);
    store.set(KEY, '{"a":1}');
    expect(lives()).toEqual([]);
  });

  it('drops malformed entries but keeps good ones', () => {
    store.set(KEY, JSON.stringify([42, null, life(7)]));
    expect(lives().map((l) => l.uid)).toEqual([7]);
  });

  it('clears the chronicle', () => {
    recordLife(life(1));
    clearChronicle();
    expect(lives()).toEqual([]);
  });

  it('keeps lives in memory when storage is missing', () => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    recordLife(life(3));
    expect(lives().map((l) => l.uid)).toEqual([3]);
  });

  it('keeps lives in memory when storage refuses writes', () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota'); },
      removeItem: () => {},
    };
    recordLife(life(4));
    recordLife(life(5));
    expect(lives().map((l) => l.uid)).toEqual([4, 5]);
  });
});

describe('epitaph and summarise', () => {
  it('writes one line', () => {
    const l = life(1, { name: 'Pip Thistlewick', spawn: 'fresh', cause: 'bitten and turned', stats: { searched: 0, putDown: 0, daysLived: 2 } });
    expect(epitaph(l)).toBe('Pip Thistlewick, fresh gnome, lasted 2 days. Bitten and turned.');
  });

  it('uses singular day and free-text causes', () => {
    const l = life(1, { name: 'Bo', spawn: 'kiln', cause: 'fell in a ditch', stats: { searched: 0, putDown: 0, daysLived: 1 } });
    expect(epitaph(l)).toBe('Bo, kiln-fired gnome, lasted 1 day. Fell in a ditch.');
  });

  it('summarises count, longest life and put-down total', () => {
    const all = [
      life(1, { stats: { searched: 0, putDown: 2, daysLived: 3 } }),
      life(2, { stats: { searched: 0, putDown: 5, daysLived: 1 } }),
    ];
    expect(summarise(all)).toEqual({ count: 2, longestDays: 3, totalPutDown: 7 });
    expect(summarise([])).toEqual({ count: 0, longestDays: 0, totalPutDown: 0 });
  });
});
