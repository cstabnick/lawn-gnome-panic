#!/usr/bin/env node
// Brand sheet: renders every brand in games/gnome-theft-auto/src/brands/table.ts through brandLogo into one SVG,
// labelled with the brand name. Usage: node tools/brand-sheet.mjs [out.svg]
//   default out: docs/roadmaps/gta-world-fill/wave4/w4-17/logos.svg (relative to the repo root)
// The task's "sign-sheet" requirement is met by sharing sign-sheet's SVG painter: sign-sheet.mjs runs on import, so its
// drawing functions (outlinePath, renderFace) are copied here unchanged rather than edited out of that file.
// Sources are bundled in memory with esbuild (no build step). If table.ts is missing, a 3-brand sample is used.

import { build } from 'esbuild';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRANDS_DIR = resolve(ROOT, 'games/gnome-theft-auto/src/brands').replace(/\\/g, '/');
const DEFAULT_OUT = resolve(ROOT, 'docs/roadmaps/gta-world-fill/wave4/w4-17/logos.svg');
const hasTable = existsSync(`${BRANDS_DIR}/table.ts`);

const S = 200; // px per box unit
const COLS = 4, CELL_W = 300, CELL_H = 190;
const MARGIN_X = 20, MARGIN_TOP = 40;
const BOX = { width: 1.2, height: 0.6 };

const SAMPLE = `const BRANDS = [
  { id: 'a', name: 'Sample Cola', kind: 'drink', place: 'any', tagline: 'Fizz', palette: { primary: '#c8102e', secondary: '#fff', ink: '#222' }, seed: 1 },
  { id: 'b', name: 'Sample Fuel', kind: 'fuel', place: 'outer', palette: { primary: '#0a5c36', secondary: '#ffd200', ink: '#111' }, seed: 2 },
  { id: 'c', name: 'Sample Bank', kind: 'bank', place: 'town', tagline: 'Safe', palette: { primary: '#1d3557', secondary: '#f1faee', ink: '#a8dadc' }, seed: 3 },
];`;
const contents = `import { brandLogo } from './logo';\n${hasTable ? "import { BRANDS } from './table';" : SAMPLE}\nexport { BRANDS, brandLogo };`;
const bundle = await build({
  stdin: { contents, resolveDir: BRANDS_DIR, sourcefile: 'entry.ts', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const { BRANDS, brandLogo } = mod;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const n = (v) => Number(v.toFixed(2));

// --- copied from tools/sign-sheet.mjs: SVG painter for a SignFace ---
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

function renderFace(face, id, ox, oy, caption) {
  const w = face.width * S, h = face.height * S;
  const d = outlinePath(face.outline, w, h);
  const bg = face.palette.bg, border = face.palette.border;
  const parts = [];
  parts.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  parts.push(`<path d="${d}" fill="${bg}"/>`);
  if (face.outline === 'scallop') {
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
  for (const dc of face.decor) {
    if (dc.kind === 'hanger') parts.push(`<line x1="${n(dc.x * S)}" y1="${n(dc.y0 * S)}" x2="${n(dc.x * S)}" y2="${n(dc.y1 * S)}" stroke="${dc.colour}" stroke-width="2"/>`);
  }
  const bwp = face.borderWidth * S;
  if (bwp > 0) {
    const dash = face.border === 'dashed' ? ` stroke-dasharray="${n(bwp * 3)} ${n(bwp * 2)}"` : '';
    const base = `stroke="${border}" stroke-width="${n(bwp)}" fill="none" vector-effect="non-scaling-stroke"`;
    parts.push(`<path d="${d}" ${base}${dash}/>`);
    if (face.border === 'double') {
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
// --- end copy ---

const cells = BRANDS.map((brand, i) => {
  const face = brandLogo(brand, BOX);
  const ox = (i % COLS) * CELL_W + MARGIN_X, oy = Math.floor(i / COLS) * CELL_H + MARGIN_TOP;
  return renderFace(face, `clip-${i}`, ox, oy, `${brand.name} (${brand.kind}, ${face.shape})`);
});

const rows = Math.ceil(BRANDS.length / COLS);
const width = COLS * CELL_W, height = rows * CELL_H + MARGIN_TOP;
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
console.log(`wrote ${BRANDS.length} brand logos (${hasTable ? 'table.ts' : '3-brand sample'}) to ${out}`);
