import { afterEach, describe, expect, it, vi } from 'vitest';
import { POSITION_KEY, readPosition, writePosition } from './positionSave';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('position save through defineStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads the old-shape record and writes the same text back for an unchanged spot', () => {
    const old = '{"v":1,"x":1.5,"z":-2,"yaw":0.25,"t":1000}';
    const s = fakeStorage({ [POSITION_KEY]: old });
    expect(readPosition(s)).toEqual({ v: 1, x: 1.5, z: -2, yaw: 0.25, t: 1000 });
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    writePosition({ x: 1.5, z: -2, yaw: 0.25 }, s);
    expect(s.map.get(POSITION_KEY)).toBe(old);
  });
});
