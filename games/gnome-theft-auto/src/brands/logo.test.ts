import { describe, expect, it } from 'vitest';
import { brandLogo } from './logo';
import { signTexture } from './signTexture';
import type { Brand } from './types';

// table.ts is written by another task; read it when present.
// @ts-ignore import.meta.glob is vite's; this project has no vite/client types
const mods = import.meta.glob('./table.ts', { eager: true }) as Record<string, { BRANDS: readonly Brand[] }>;
const table: readonly Brand[] = Object.values(mods)[0]?.BRANDS ?? [];

const sample: Brand = {
  id: 'test-cola', name: 'Test Cola', kind: 'drink', place: 'any', tagline: 'Fizz for gnomes',
  palette: { primary: '#c8102e', secondary: '#ffffff', ink: '#222222' }, seed: 77,
};

describe('brandLogo', () => {
  it('is deterministic', () => {
    expect(brandLogo(sample)).toEqual(brandLogo({ ...sample }));
  });
  it('wears the brand palette', () => {
    const f = brandLogo(sample);
    expect(f.palette.ink).toBe('#ffffff');
    expect(f.palette.accent).toBe('#222222');
    if (f.shape !== 'neon') expect(f.palette.bg).toBe('#c8102e');
    expect(f.glyphs.every((g) => g.colour === '#ffffff')).toBe(true);
  });
  it('puts the tagline on a second line and honours opts.text', () => {
    expect(brandLogo(sample).glyphs.map((g) => g.text).join(' ')).toContain('Fizz');
    expect(brandLogo(sample, { text: 'Hi' }).glyphs[0].text).toBe('Hi');
  });
  it('ignores unknown theme values', () => {
    expect(brandLogo({ ...sample, theme: { shape: 'nope', font: 'serif' } }).font).toBe('serif');
  });
  it('has no texture without a DOM', () => {
    if (typeof document === 'undefined') expect(signTexture(brandLogo(sample))).toBeNull();
  });
  it('every brand in the table has a face with glyphs', () => {
    for (const b of table) expect(brandLogo(b).glyphs.length, b.id).toBeGreaterThanOrEqual(1);
  });
});
