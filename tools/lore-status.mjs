// Status audit helper for tools/lore.mjs: is a lore entry plainly used by a game's source?
// "Plainly" = its name, id (hyphens as spaces) or an alias appears in the game's non-test source:
// 2+ words: word-boundary, case-insensitive; one word: word-boundary, capitalised as written, 5+ letters.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const cache = new Map();

// One-word names that are also plain English: a hit in the source proves nothing, so they never count alone.
const COMMON = new Set(['Bridges', 'River', 'Roost', 'Chute', 'Overlook', 'Librarian', 'Crease', 'Wickets', 'Saltwater', 'Updraft', 'Under-Deck']);

function walk(dir, out) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'node_modules') walk(p, out); }
    else if (/\.ts$/.test(n) && !/\.test\.ts$/.test(n)) out.push(p);
  }
  return out;
}

/** All of a game's non-test source as one string, read once per run. */
export function gameSource(root, game) {
  if (cache.has(game)) return cache.get(game);
  const dir = join(root, 'games', game, 'src');
  const text = existsSync(dir) ? walk(dir, []).map((f) => readFileSync(f, 'utf8')).join('\n') : '';
  cache.set(game, text);
  return text;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The names an entry may be found under. */
export function namesOf(e) {
  const out = new Set();
  for (const n of [e.name, ...(e.aliases || []), String(e.id || '').replace(/-/g, ' ')]) {
    if (!n) continue;
    const t = String(n).replace(/^The\s+/i, '').trim();
    if (t) out.add(t);
  }
  return [...out];
}

/** The first name that appears in the text, or ''. */
export function matchName(e, text) {
  for (const n of namesOf(e)) {
    const words = n.split(/\s+/).length;
    if (words >= 2) {
      // ids spell names without apostrophes ("hunters camps"): let the apostrophe and an s go missing too.
      if (new RegExp(`(?<![A-Za-z])${esc(n).replace(/\\?'/g, "'?")}(?![A-Za-z])`, 'i').test(text)) return n;
    } else if (n.length >= 5 && !COMMON.has(n) && /^[A-Z]/.test(n) && new RegExp(`(?<![A-Za-z])${esc(n)}(?![A-Za-z])`).test(text)) return n;
  }
  return '';
}
