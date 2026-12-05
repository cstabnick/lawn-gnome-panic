import { FONT_STACKS, PALETTES, SHAPE_ASPECT } from './data';
import { BORDERS, FONTS, SHAPES } from './types';
import type { Decor, GlyphRun, Outline, SignBorder, SignFace, SignFont, SignPalette, SignRequest, SignShape, SignTheme } from './types';

export * from './types';
export { PALETTES, FONT_STACKS, SHAPE_ASPECT } from './data';

/** Small deterministic generator (mulberry32): seed in, numbers in [0, 1) out. */
function rng(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

const OUTLINE: Readonly<Record<SignShape, Outline>> = {
  board: 'rect', plaque: 'round', banner: 'swallow', hanging: 'rect', neon: 'round', enamel: 'round', awning: 'scallop', poletop: 'oval',
};

/** Line-break `text` into lines of at most `maxChars` characters, on spaces where possible. */
function wrap(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${word}` : word;
      if (t.length > maxChars && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/** Build one sign face. Same request, same face. Pure data: no canvas, no three.js. */
export function makeSign(req: SignRequest): SignFace {
  const r = rng(req.seed);
  const theme: SignTheme = req.theme ?? {};
  // Always draw in the same order so a theme part never shifts the others.
  const rShape = pick(r, SHAPES), rPalette = pick(r, PALETTES), rBorder = pick(r, BORDERS), rFont = pick(r, FONTS);
  const shape: SignShape = theme.shape ?? rShape;
  const palette: SignPalette = PALETTES.find((p) => p.name === theme.palette) ?? rPalette;
  const border: SignBorder = theme.border ?? rBorder;
  const font: SignFont = theme.font ?? rFont;
  const width = req.width ?? 1;
  const height = req.height ?? width * SHAPE_ASPECT[shape];
  const stack = FONT_STACKS[font];
  const neon = shape === 'neon';

  // Neon tubes glow on a near-black board; everything else uses the palette as given.
  const bg = neon ? '#101018' : palette.bg;
  const ink = neon ? palette.accent : palette.ink;
  const short = Math.min(width, height);
  const bw = border === 'none' ? 0 : short * (border === 'thick' ? 0.07 : border === 'double' ? 0.06 : 0.035);

  const decor: Decor[] = [];
  let bottom = 0; // box height eaten at the bottom by the outline (swallowtail, pole stub)
  if (shape === 'awning') decor.push({ kind: 'stripes', colour: palette.accent, count: 6 + Math.floor(r() * 5) * 2, y0: 0, y1: height });
  // A plain band behind the text, or the stripes swallow it.
  if (shape === 'awning') decor.push({ kind: 'rect', x: width * 0.06, y: height * 0.2, w: width * 0.88, h: height * 0.6, colour: palette.bg });
  if (shape === 'hanging') {
    decor.push({ kind: 'hanger', x: width * 0.18, y0: -height * 0.3, y1: 0, colour: palette.border });
    decor.push({ kind: 'hanger', x: width * 0.82, y0: -height * 0.3, y1: 0, colour: palette.border });
  }
  if (shape === 'banner') bottom = height * 0.12;
  if (border === 'rivets' || shape === 'enamel') {
    const rr = short * 0.035, m = short * 0.09;
    for (const [x, y] of [[m, m], [width - m, m], [m, height - m], [width - m, height - m]]) decor.push({ kind: 'rivet', x, y, r: rr, colour: palette.border });
  }
  if (shape === 'plaque') decor.push({ kind: 'rect', x: width * 0.08, y: height * 0.08, w: width * 0.84, h: height * 0.84, colour: palette.accent + '33' });

  // Text: shrink the size until the wrapped block fits the inner box.
  const pad = short * (shape === 'poletop' ? 0.2 : 0.12) + bw;
  const iw = width - pad * 2, ih = height - pad * 2 - bottom;
  const text = req.text.trim() || ' ';
  let size = ih * 0.6, lines: string[] = [text];
  for (; size > 1e-4; size *= 0.92) {
    lines = wrap(text, Math.max(1, Math.floor(iw / (size * stack.advance))));
    if (lines.length * size * 1.15 <= ih && lines.every((l) => l.length * size * stack.advance <= iw * 1.001)) break;
  }
  const block = lines.length * size * 1.15;
  const y0 = pad + (ih - block) / 2;
  const glyphs: GlyphRun[] = lines.map((l, i) => ({
    text: l, x: width / 2, y: y0 + size * 1.15 * (i + 0.5), size, maxWidth: iw,
    family: stack.family, weight: stack.weight, italic: stack.italic, colour: ink, glow: neon,
  }));

  return {
    seed: req.seed, shape, border, font, palette: { ...palette, bg, ink }, width, height,
    outline: OUTLINE[shape], borderWidth: bw, decor, glyphs,
  };
}

const comboKey = (f: SignFace): string => `${f.shape}|${f.palette.name}|${f.border}`;

/**
 * Faces for a whole town's signs, in order. A sign never repeats the shape + palette + border of any of the `memory`
 * (default 5) signs before it. Same seed and texts, same signs. `sizes[i]` fixes sign i's box.
 */
export function makeSignSet(
  seed: number,
  texts: readonly string[],
  opts: { memory?: number; theme?: SignTheme | ((i: number) => SignTheme); sizes?: readonly ({ width: number; height: number } | undefined)[] } = {},
): SignFace[] {
  const memory = opts.memory ?? 5;
  const out: SignFace[] = [];
  texts.forEach((text, i) => {
    const recent = new Set(out.slice(-memory).map(comboKey));
    let face!: SignFace;
    for (let attempt = 0; attempt < 64; attempt++) {
      face = makeSign({ seed: seed * 1009 + i * 31 + attempt * 7919, text, theme: typeof opts.theme === 'function' ? opts.theme(i) : opts.theme, ...opts.sizes?.[i] });
      if (!recent.has(comboKey(face))) break;
    }
    out.push(face);
  });
  return out;
}
