import { describe, expect, it } from 'vitest';
import { angleDiff, clamp, clamp01, dist2, lerp, mulberry32, segDist, wrapAngle } from './math';
import { declaredFlags, flag, flagNumber, flagOn, setFlagSearch } from './flags';
import { defineStore, cloudStoreKeys } from '../save/store';

describe('core/math', () => {
  it('clamps, lerps and wraps', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp01(-1)).toBe(0);
    expect(lerp(2, 4, 0.5)).toBe(3);
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(-Math.PI);
    expect(angleDiff(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(0.2);
    expect(dist2(0, 0, 3, 4)).toBe(25);
    expect(segDist(0, 1, -1, 0, 1, 0)).toBe(1);
    expect(mulberry32(7)()).toBe(mulberry32(7)());
  });
});

describe('core/flags', () => {
  it('reads and declares flags', () => {
    setFlagSearch('?a&b=0&n=12&bad=x');
    const o = { doc: 'test', kind: 'dev' } as const;
    expect(flag('a', o)).toBe('');
    expect(flagOn('a', o)).toBe(true);
    expect(flagOn('b', o)).toBe(false);
    expect(flagOn('missing', o)).toBe(false);
    expect(flagNumber('n', o, 1)).toBe(12);
    expect(flagNumber('bad', o, 1)).toBe(1);
    expect(declaredFlags().map((f) => f.name)).toContain('missing');
    setFlagSearch(null);
  });
});

describe('save/store', () => {
  it('round-trips, falls back on garbage, and registers cloud keys', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = defineStore({ key: 'gta-test-store-v1', sync: 'cloud', fallback: () => ({ n: 0 }), storage });
    expect(s.load()).toEqual({ n: 0 });
    s.save({ n: 4 });
    expect(s.load()).toEqual({ n: 4 });
    mem.set('gta-test-store-v1', '{bad');
    expect(s.load()).toEqual({ n: 0 });
    expect(cloudStoreKeys()).toContain('gta-test-store-v1');
    const d = defineStore({ key: 'gta-test-device-v1', sync: 'device', fallback: () => 1, parse: (r) => Number(r), storage });
    d.save(5);
    expect(d.load()).toBe(5);
    expect(cloudStoreKeys()).not.toContain('gta-test-device-v1');
  });
});
