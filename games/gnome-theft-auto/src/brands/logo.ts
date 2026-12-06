// W4-17: a brand's logo as a pure @lawn/signs face (no three.js, no DOM). Same brand, same face.
import { BORDERS, FONTS, PALETTES, SHAPES, makeSign } from '@lawn/signs';
import type { Decor, SignBorder, SignFace, SignFont, SignShape, SignTheme } from '@lawn/signs';
import type { Brand } from './types';

export interface BrandLogoOpts { width?: number; height?: number; text?: string }

/** Map the brand's loose theme strings to a SignTheme; unknown values are ignored (the seed decides). */
function toTheme(t: Brand['theme']): SignTheme {
  const theme: SignTheme = {};
  if (!t) return theme;
  if (t.shape && (SHAPES as readonly string[]).includes(t.shape)) theme.shape = t.shape as SignShape;
  if (t.palette && PALETTES.some((p) => p.name === t.palette)) theme.palette = t.palette;
  if (t.border && (BORDERS as readonly string[]).includes(t.border)) theme.border = t.border as SignBorder;
  if (t.font && (FONTS as readonly string[]).includes(t.font)) theme.font = t.font as SignFont;
  return theme;
}

/** The brand's logo: its name (and tagline on a second line) on a sign face wearing the brand palette. */
export function brandLogo(brand: Brand, opts: BrandLogoOpts = {}): SignFace {
  const text = opts.text ?? (brand.tagline ? `${brand.name}\n${brand.tagline}` : brand.name);
  const face = makeSign({ seed: brand.seed, text, theme: toTheme(brand.theme), width: opts.width, height: opts.height });
  const { primary, secondary, ink } = brand.palette;
  // Recolour by role: whatever the sign drew in its bg/ink/accent/border colour takes the brand's.
  const old = face.palette;
  const neon = face.shape === 'neon';
  const map = new Map<string, string>([[old.border, ink], [old.accent, ink], [old.ink, secondary], [old.bg, primary]]);
  const re = (c: string): string => {
    const base = c.length === 9 ? c.slice(0, 7) : c; // keep an alpha suffix such as '#rrggbb33'
    const hit = map.get(base);
    return hit ? (c.length === 9 ? hit + c.slice(7) : hit) : c;
  };
  const decor = face.decor.map((d): Decor => ({ ...d, colour: re(d.colour) }));
  return {
    ...face,
    palette: { ...old, bg: neon ? old.bg : primary, ink: secondary, accent: ink, border: ink },
    decor,
    glyphs: face.glyphs.map((g) => ({ ...g, colour: secondary })),
  };
}
