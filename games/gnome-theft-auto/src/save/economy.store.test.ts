import { describe, expect, it } from 'vitest';
import { createEconomy, ECONOMY_KEY } from './economy';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('economy through defineStore', () => {
  it('reads the old-shape save and writes the same text back for an unchanged wallet', () => {
    const old = '{"acorns":50,"debtRemaining":5000,"debtPaidOff":false,"loans":[]}';
    const s = fakeStorage({ [ECONOMY_KEY]: old });
    const econ = createEconomy(s);
    expect(econ.state().acorns).toBe(50);
    econ.earn(5);
    econ.spend(5);
    expect(s.map.get(ECONOMY_KEY)).toBe(old);
  });
});
