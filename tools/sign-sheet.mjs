#!/usr/bin/env node
// Sign sheet: renders every sign shape (8) x 6 seeds from @lawn/signs into one SVG, for eyeballing the generator.
// Usage: node tools/sign-sheet.mjs [out.svg]
//   default out: docs/roadmaps/gta-world-fill/wave4/w4-11/sheet.svg (relative to the repo root)
// The package source is bundled in memory with esbuild, then imported from a data: URL. No canvas, no npm script.

import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = resolve(ROOT, 'packages/signs/src/index.ts');
const DEFAULT_OUT = resolve(ROOT, 'docs/roadmaps/gta-world-fill/wave4/w4-11/sheet.svg');

const S = 200; // px per box unit
const COLS = 6, CELL_W = 280, CELL_H = 200;
const MARGIN_X = 20, MARGIN_TOP = 50; // top margin leaves room for hangers above the box
const TEXTS = [
  'Rue de la Long Lunch', 'Pastry Row', 'Closed for lunch. Open for lunch.',
  'Beret Walk', 'Open', 'Cheese Street', 'Le Snail Bakery', 'Boulangerie Gnome',
];

const bundle = await build({ entryPoints: [ENTRY], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
const code = bundle.outputFiles[0].text;
const signs = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const { SHAPES, makeSignSet } = signs;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const n = (v) => Number(v.toFixed(2));

/** Outline as an SVG path, in px, for a box of w x h px. */
function outlinePath(outline, w, h) {
  switch (outline) {
    case 'rect': return `M0 0H${n(w)}V${n(h)}H0Z`;
    case 'round': {
      const r = n(0.12 * Math.min(w, h));
      return `M${r} 0H${n(w - r)}A${r} ${r} 0 0 1 ${n(w)} ${r}V${n(h - r)}A${r} ${r} 0 0 1 ${n(w - r)} ${n(h)}H${r}A${r} ${r} 0 0 1 0 ${n(h - r)}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
    }
    case 'swallow': return `M0 0H${n(w)}V${n(h)}L${n(w / 2)} ${n(h - 0.12 * h)}L0 ${n(h)}Z`;
    case 'oval': return `M0 ${n(h / 2)}A${n(w / 2)} ${n(h / 2)} 0 1 1 ${n(w)} ${n(h / 2)}A${n(w / 2)} ${n(h / 2)} 0 1 1 0 ${n(h / 2)}Z`;
    case 'scallop': {
      const N = 8, s = w / N;
      let d = `M0 0H${n(w)}V${n(h)}`;
      for (let i = N - 1; i >= 0; i--) d += `A${n(s / 2)} ${n(s / 2)} 0 0 1 ${n(i * s)} ${n(h)}`;
      return d + 'Z';
    }
    default: throw new Error(`unknown outline ${outline}`);
  }
}

/** One SVG cell for a SignFace, drawn at (ox, oy) in the sheet. */
function renderFace(face, id, ox, oy, caption) {
  const w = face.width * S, h = face.height * S;
  const d = outlinePath(face.outline, w, h);
  const bg = face.palette.bg, border = face.palette.border;
  const parts = [];
  parts.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  parts.push(`<path d="${d}" fill="${bg}"/>`);
  if (face.outline === 'scallop') {
    // Bumps hang below the bottom edge: fill them with the background too.
    const N = 8, s = w / N;
    for (let i = 0; i < N; i++) parts.push(`<circle cx="${n(i * s + s / 2)}" cy="${n(h)}" r="${n(s / 2)}" fill="${bg}"/>`);
  }

  const deco = [];
  for (const dc of face.decor) {
    if (dc.kind === 'stripes') {
      const y = dc.y0 * S, bh = (dc.y1 - dc.y0) * S, bw = w / dc.count;
      for (let i = 0; i < dc.count; i += 2) deco.push(`<rect x="${n(i * bw)}" y="${n(y)}" width="${n(bw)}" height="${n(bh)}" fill="${dc.colour}"/>`);
    } else if (dc.kind === 'rivet') {
      deco.push(`<circle cx="${n(dc.x * S)}" cy="${n(dc.y * S)}" r="${n(dc.r * S)}" fill="${dc.colour}"/>`);
    } else if (dc.kind === 'rect') {
      deco.push(`<rect x="${n(dc.x * S)}" y="${n(dc.y * S)}" width="${n(dc.w * S)}" height="${n(dc.h * S)}" fill="${dc.colour}"/>`);
    }
  }
  if (deco.length) parts.push(`<g clip-path="url(#${id})">${deco.join('')}</g>`);
  // Hangers sit above the box, outside the clip.
  for (const dc of face.decor) {
    if (dc.kind === 'hanger') parts.push(`<line x1="${n(dc.x * S)}" y1="${n(dc.y0 * S)}" x2="${n(dc.x * S)}" y2="${n(dc.y1 * S)}" stroke="${dc.colour}" stroke-width="2"/>`);
  }

  const bwp = face.borderWidth * S;
  if (bwp > 0) {
    const dash = face.border === 'dashed' ? ` stroke-dasharray="${n(bwp * 3)} ${n(bwp * 2)}"` : '';
    const base = `stroke="${border}" stroke-width="${n(bwp)}" fill="none" vector-effect="non-scaling-stroke"`;
    parts.push(`<path d="${d}" ${base}${dash}/>`);
    if (face.border === 'double') {
      // Inner ring: the same outline scaled in from each side, thinner line.
      const inset = bwp * 2.5;
      const sx = (w - 2 * inset) / w, sy = (h - 2 * inset) / h;
      parts.push(`<path d="${d}" transform="translate(${n(inset)} ${n(inset)}) scale(${n(sx)} ${n(sy)})" stroke="${border}" stroke-width="${n(bwp * 0.5)}" fill="none" vector-effect="non-scaling-stroke"/>`);
    }
  }

  for (const g of face.glyphs) {
    const family = esc(g.family);
    const style = g.italic ? ' font-style="italic"' : '';
    const filter = g.glow ? ' filter="url(#glow)"' : '';
    parts.push(
      `<text x="${n(g.x * S)}" y="${n(g.y * S)}" font-size="${n(g.size * S)}" text-anchor="middle" dominant-baseline="central" fill="${g.colour}" font-family="${family}" font-weight="${g.weight}"${style}${filter}>${esc(g.text)}</text>`,
    );
  }

  return `<g transform="translate(${ox} ${oy})">${parts.join('')}</g>` +
    `<text x="${ox + w / 2}" y="${oy + h + 18}" font-size="11" text-anchor="middle" fill="#555" font-family="monospace">${esc(caption)}</text>`;
}

const cells = [];
let count = 0;
SHAPES.forEach((shape, row) => {
  const box = shape === 'poletop' ? { width: 0.6, height: 0.6 } : { width: 1.2, height: 0.6 };
  const texts = Array.from({ length: COLS }, (_, c) => TEXTS[(row + c) % TEXTS.length]);
  const sizes = texts.map(() => box);
  const faces = makeSignSet(1 + row, texts, { theme: { shape }, sizes });
  faces.forEach((face, col) => {
    const ox = col * CELL_W + MARGIN_X, oy = row * CELL_H + MARGIN_TOP;
    const caption = `${face.shape}/${face.palette.name}/${face.border}/${face.font}`;
    cells.push(renderFace(face, `clip-${row}-${col}`, ox, oy, caption));
    count++;
  });
});

const width = COLS * CELL_W, height = SHAPES.length * CELL_H;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>
<filter id="glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="${width}" height="${height}" fill="#e8e6e0"/>
${cells.join('\n')}
</svg>
`;

const out = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : DEFAULT_OUT;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg, 'utf8');
console.log(`wrote ${count} signs (${SHAPES.length} shapes x ${COLS} seeds) to ${out}`);
