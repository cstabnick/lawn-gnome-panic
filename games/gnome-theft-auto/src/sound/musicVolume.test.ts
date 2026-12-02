import { describe, expect, it, vi } from 'vitest';

// bus.ts pulls in audio.ts, which registers a window key listener at load.
vi.hoisted(() => {
  const g = globalThis as unknown as { window?: unknown };
  if (!g.window) g.window = { addEventListener() {}, removeEventListener() {} };
});

const { getMusicVolume, setMusicVolume, onMusicVolume } = await import('./bus');

describe('music volume', () => {
  it('defaults to 1', () => {
    expect(getMusicVolume()).toBe(1);
  });

  it('clamps to 0..1', () => {
    setMusicVolume(5);
    expect(getMusicVolume()).toBe(1);
    setMusicVolume(-2);
    expect(getMusicVolume()).toBe(0);
    setMusicVolume(0.4);
    expect(getMusicVolume()).toBe(0.4);
  });

  it('tells listeners until they unsubscribe', () => {
    const seen: number[] = [];
    const off = onMusicVolume((v) => seen.push(v));
    setMusicVolume(0.25);
    off();
    setMusicVolume(0.75);
    expect(seen).toEqual([0.25]);
  });
});
