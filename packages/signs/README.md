# @lawn/signs

Procedural shop and street signs. A seed and some text go in; a sign face comes out: a layout box, a palette, an
outline, a border, decor shapes and the lines of text, all as plain numbers and strings. The package draws nothing, so
the same face can be painted on a 2D canvas, a three.js texture or an SVG (see `tools/sign-sheet.mjs`).

## Contract

- **Input: `SignRequest`** `{ seed, text, theme?, width?, height? }`. `theme` (`SignTheme`) may fix any of `shape`,
  `palette` (a name from `PALETTES`), `border` and `font`; anything left out is chosen from the seed. `width` and
  `height` are the layout box in the caller's units (default: width 1, height from the shape's proportions).
- **Output: `SignFace`** `{ seed, shape, border, font, palette, width, height, outline, borderWidth, decor, glyphs }`.
  - `outline`: `rect`, `round`, `swallow` (V notch at the bottom), `oval` or `scallop`. Paint the background with it.
  - `borderWidth`: line width in box units (0 for `none`).
  - `decor`: `stripes`, `hanger`, `rivet` or `rect`, painted in order after the background.
  - `glyphs`: `GlyphRun[]`, one per wrapped line. `(x, y)` is the line centre; `size` is the font size; `maxWidth` is
    the widest the line may be; `family`, `weight`, `italic`, `colour`, `glow` are ready for the canvas.
- **Determinism:** the same request gives the same face, and `makeSignSet` with the same seed and texts gives the same
  signs.
- **Pure data:** no canvas, no three.js, no game imports. It runs in Node, in a worker or in a test.

## Counts

- 8 shapes: `board`, `plaque`, `banner`, `hanging`, `neon`, `enamel`, `awning`, `poletop`.
- 12 palettes (`PALETTES`), 7 borders (`none`, `thin`, `thick`, `double`, `dashed`, `rivets`, `scallop`), 7 fonts
  (`serif`, `sans`, `slab`, `script`, `condensed`, `mono`, `display`).

## Sets

`makeSignSet(seed, texts, { memory?, theme?, sizes? })` gives one face per text, in order. A sign never repeats the
shape, palette and border of any of the `memory` signs before it (default 5). `sizes[i]` fixes sign i's box. Use it for
a street of signs; use `makeSign` for a single one.

## Example

```ts
import { makeSign } from '@lawn/signs';

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const scale = 200; // canvas pixels per box unit
const face = makeSign({ seed: 42, text: 'Pastry Row', width: 1.2, height: 0.6 });

ctx.save();
ctx.scale(scale, scale);
ctx.fillStyle = face.palette.bg;
ctx.beginPath();
ctx.rect(0, 0, face.width, face.height); // use the outline shape; a rect is enough for a first look
ctx.fill();
ctx.restore();
// Then decor, border and glyph runs: see "What the game must do with the glyph runs".
```

## What the game must do with the glyph runs

The package estimates text widths without a canvas, so the game does the final fitting:

1. Paint the outline (background) and then the decor, in order.
2. For each run, set `ctx.font` to `${italic ? 'italic ' : ''}${weight} ${size * scale}px ${family}`.
3. Measure with `ctx.measureText(text).width`. If it is wider than `maxWidth * scale`, shrink the font size by the ratio
   and set `ctx.font` again.
4. Centre-align at `(x * scale, y * scale)`: `ctx.textAlign = 'center'; ctx.textBaseline = 'middle'`.
5. If `glow` is true, set `ctx.shadowColor = colour` and `ctx.shadowBlur` (about `0.04 * scale`) before filling, then
   reset `shadowBlur` to 0 for the next run.

## Tools

- `node tools/sign-sheet.mjs [out.svg]` renders every shape times 6 seeds into one SVG (default
  `docs/roadmaps/gta-world-fill/wave4/w4-11/sheet.svg`). It bundles this package in memory with esbuild, so it needs
  no build step and no npm script.
