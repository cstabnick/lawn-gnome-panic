import { describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { createLapTimer, LAP_SAVE_KEY } from './lapTimer';

installFakeDom();

/** A fake localStorage on globalThis (the lap timer reads it lazily). Returns the backing map. */
function stubStorage(init: Record<string, string> = {}): Map<string, string> {
  const m = new Map<string, string>(Object.entries(init));
  const ls = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
  return m;
}

describe('lap save through defineStore', () => {
  it('reads the old-shape best laps back from storage', () => {
    stubStorage({ [LAP_SAVE_KEY]: '{"best":{"zero-turn":{"time":61.5,"splits":[30,31.5]}}}' });
    const timer = createLapTimer(document.createElement('div') as unknown as HTMLElement, () => {});
    expect(timer.best('zero-turn')).toBe(61.5);
    expect(timer.best()).toBe(61.5);
  });
});
