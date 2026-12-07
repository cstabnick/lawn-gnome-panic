import { describe, expect, it } from 'vitest';
import { createInventory, INVENTORY_KEY } from './inventory';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('inventory through defineStore', () => {
  it('reads the old-shape save and writes the same text back for an unchanged bag', () => {
    const old = '{"v":1,"items":{"crab-apple":2},"quick":"crab-apple"}';
    const s = fakeStorage({ [INVENTORY_KEY]: old });
    const inv = createInventory(s);
    expect(inv.count('crab-apple')).toBe(2);
    expect(inv.quick()).toBe('crab-apple');
    inv.add('crab-apple', 1);
    inv.remove('crab-apple', 1);
    expect(s.map.get(INVENTORY_KEY)).toBe(old);
  });
});
