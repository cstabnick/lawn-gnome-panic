// Round trip: the Gnomey Bird best score (key gta-gnomeybird-v1, stored as { best }) keeps its shape after the registry store.
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe('gnomey bird store (registry)', () => {
  it('reads the old { best } text and writes it back in the same shape', async () => {
    const map = new Map<string, string>([['gta-gnomeybird-v1', '{"best":7}']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
      removeItem: (k: string) => { map.delete(k); },
    });
    const bird = await import('./gnomeyBird');
    expect(bird.bestScore()).toBe(7);
    bird.writeBest(12);
    expect(map.get('gta-gnomeybird-v1')).toBe('{"best":12}');
  });
});
