// Size budget ratchet (docs/roadmaps/gta-refactor-review.md, epic 1B): files cannot grow back.
import { describe, expect, it } from 'vitest';
import { SIZE_ALLOWLIST } from './sizeBudget.allowlist';

const CEILING = 600;
const SLACK = 20;
/** Files directly in src/ (not tests). main, app, config, types, hud, player, net and remotes are what is left after epic 2. */
const ROOT_FILE_CAP = 8;
/** Generated and content files: exempt from the ceiling. */
const EXEMPT = [/^pardonlin\/fill\.data\.ts$/, /^pardonlin\/talk\//, /^cutscene\/scenes\//, /^quests\/story\//, /^quests\/stages\/story\//];

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
interface Fs {
  readdirSync(p: URL): string[];
  statSync(p: URL): { isDirectory(): boolean };
  readFileSync(p: URL, enc: 'utf8'): string;
}

function scan(fs: Fs, dir: URL, prefix = '', out: Record<string, number> = {}): Record<string, number> {
  for (const name of fs.readdirSync(dir)) {
    const p = new URL(name, dir);
    if (fs.statSync(p).isDirectory()) { if (name !== 'node_modules') scan(fs, new URL(`${name}/`, dir), `${prefix}${name}/`, out); continue; }
    if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out[prefix + name] = fs.readFileSync(p, 'utf8').split('\n').length;
  }
  return out;
}

describe('size budget', () => {
  it('no file grows past the ceiling, and listed files do not grow', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const sizes = scan(fs, new URL('./', import.meta.url));
    const problems: string[] = [];
    for (const [file, lines] of Object.entries(sizes)) {
      if (EXEMPT.some((r) => r.test(file))) continue;
      const listed = SIZE_ALLOWLIST[file];
      if (listed === undefined) {
        if (lines > CEILING) problems.push(`${file}: ${lines} lines, over ${CEILING} (split it; do not add it to the allowlist)`);
      } else if (lines > listed + SLACK) {
        problems.push(`${file}: ${lines} lines, allowlist says ${listed}`);
      } else if (lines < listed - SLACK) {
        problems.push(`${file}: now ${lines} lines, lower its allowlist number from ${listed}${lines <= CEILING ? ' (or delete the row)' : ''}`);
      }
    }
    for (const file of Object.keys(SIZE_ALLOWLIST)) if (!(file in sizes)) problems.push(`${file}: in the allowlist but gone; delete the row`);
    expect(problems).toEqual([]);
  });

  it('src/ root keeps no more files than today', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const root = Object.keys(scan(fs, new URL('./', import.meta.url))).filter((f) => !f.includes('/'));
    expect(root.length, root.join(', ')).toBeLessThanOrEqual(ROOT_FILE_CAP + 2); // + sizeBudget.allowlist.ts and slack for main/app
  });
});
