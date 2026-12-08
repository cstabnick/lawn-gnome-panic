import { describe, expect, it } from 'vitest';
import { artPixelScale, artSize, FENCELAND_TOON, LOOK_ART_ROWS, lookFromQuery } from './look';

describe('art-pixel scale', () => {
  it('is an integer >= 1 that lands near LOOK_ART_ROWS on the short side', () => {
    for (const [w, h] of [[960, 600], [1920, 1080], [3840, 2160], [780, 1688], [320, 200]]) {
      const s = artPixelScale(w, h);
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(1);
      const rows = Math.min(w, h) / s;
      if (s > 1) expect(rows).toBeGreaterThan(LOOK_ART_ROWS * 0.6);
      expect(rows).toBeLessThan(LOOK_ART_ROWS * 2);
    }
  });
  it('a tiny buffer never goes below one device pixel per art pixel', () => {
    expect(artPixelScale(100, 80)).toBe(1);
  });
  it('the art target covers the whole buffer', () => {
    const { w, h } = artSize(1921, 1081, 4);
    expect(w * 4).toBeGreaterThanOrEqual(1921);
    expect(h * 4).toBeGreaterThanOrEqual(1081);
  });
});

describe('look query', () => {
  it('defaults to toon with automatic pixels', () => {
    expect(lookFromQuery(new URLSearchParams(''))).toEqual({ name: 'toon', px: 0 });
  });
  it('reads plain and a clamped px', () => {
    expect(lookFromQuery(new URLSearchParams('look=plain&px=3'))).toEqual({ name: 'plain', px: 3 });
    expect(lookFromQuery(new URLSearchParams('px=99')).px).toBe(8);
    expect(lookFromQuery(new URLSearchParams('px=nope')).px).toBe(0);
  });
});

describe('Fenceland toon tuning', () => {
  it('keeps the tints near 1 so the look does not darken the scene overall', () => {
    for (const t of [FENCELAND_TOON.shadowTint, FENCELAND_TOON.lightTint]) {
      const lum = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2];
      expect(lum).toBeGreaterThan(0.9);
      expect(lum).toBeLessThan(1.1);
    }
  });
});
