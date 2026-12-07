import { describe, expect, it } from 'vitest';
import { createOwnership, OWNERSHIP_KEY } from './ownership';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

const economy = {
  spend: () => true,
  borrow: () => true,
  state: () => ({ acorns: 0, debtRemaining: 0, debtPaidOff: true, loans: [] }),
};

describe('ownership through defineStore', () => {
  it('reads the old-shape save and writes the same text back for an unchanged record', () => {
    const old = '{"v":1,"properties":[],"policies":{},"wrecks":[],"bought":{"car-1":120}}';
    const s = fakeStorage({ [OWNERSHIP_KEY]: old });
    const own = createOwnership({ economy, storage: s });
    expect(own.boughtFor('car-1')).toBe(120);
    own.setBought('car-1', 120);
    expect(s.map.get(OWNERSHIP_KEY)).toBe(old);
  });
});
