import { describe, expect, it } from 'vitest';
import { BORDERS, FONTS, PALETTES, SHAPES, makeSign, makeSignSet } from './index';

describe('signs', () => {
  it('has the variety asked for', () => {
    expect(SHAPES.length).toBeGreaterThanOrEqual(8);
    expect(PALETTES.length).toBeGreaterThanOrEqual(6);
    expect(BORDERS.length).toBeGreaterThanOrEqual(4);
    expect(FONTS.length).toBeGreaterThanOrEqual(4);
  });
  it('is deterministic', () => {
    expect(makeSign({ seed: 7, text: 'Rue de la Long Lunch' })).toEqual(makeSign({ seed: 7, text: 'Rue de la Long Lunch' }));
    expect(makeSign({ seed: 7, text: 'a' })).not.toEqual(makeSign({ seed: 8, text: 'a' }));
  });
  it('honours a theme and a box', () => {
    const f = makeSign({ seed: 1, text: 'Open', theme: { shape: 'neon', palette: 'plum', border: 'thin', font: 'mono' }, width: 2, height: 1 });
    expect([f.shape, f.palette.name, f.border, f.font, f.width, f.height]).toEqual(['neon', 'plum', 'thin', 'mono', 2, 1]);
    expect(f.glyphs.every((g) => g.glow)).toBe(true);
  });
  it('a theme part does not change the other parts', () => {
    const a = makeSign({ seed: 5, text: 'x' }), b = makeSign({ seed: 5, text: 'x', theme: { shape: 'banner' } });
    expect([b.palette.name, b.border, b.font]).toEqual([a.palette.name, a.border, a.font]);
  });
  it('keeps every glyph run inside the box', () => {
    for (let s = 0; s < 200; s++) {
      const f = makeSign({ seed: s, text: 'Notice: the bell will ring at ten. Ten is negotiable.', width: 1.2, height: 1.6 });
      for (const g of f.glyphs) {
        expect(g.y - g.size / 2).toBeGreaterThanOrEqual(-1e-6);
        expect(g.y + g.size / 2).toBeLessThanOrEqual(f.height + 1e-6);
        expect(g.maxWidth).toBeLessThanOrEqual(f.width);
      }
    }
  });
  it('a town of 100 signs has no repeat within 5 neighbours', () => {
    const texts = Array.from({ length: 100 }, (_, i) => `Shop ${i}`);
    for (const seed of [1, 2, 99]) {
      const faces = makeSignSet(seed, texts);
      expect(faces).toHaveLength(100);
      const key = (f: (typeof faces)[number]) => `${f.shape}|${f.palette.name}|${f.border}`;
      faces.forEach((f, i) => { for (let j = Math.max(0, i - 5); j < i; j++) expect(key(faces[j])).not.toBe(key(f)); });
    }
    expect(makeSignSet(3, texts)).toEqual(makeSignSet(3, texts));
  });
});
