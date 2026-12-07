// Wiring snapshot (docs/roadmaps/gta-refactor-review.md, epic 1C): the ordered list of `.update(` call targets inside
// app.ts's frameBody. Update order is load-bearing; the app.ts split (epic 4) changes this list on purpose, one wave at a
// time, and the snapshot diff makes an accidental reorder visible in review. Update with `npx vitest run -u src/appWiring.test.ts`.
import { describe, expect, it } from 'vitest';

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';

describe('app.ts wiring', () => {
  it('calls the per-frame updates in a fixed order', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync(p: URL, enc: 'utf8'): string };
    const text = fs.readFileSync(new URL('./app.ts', import.meta.url), 'utf8');
    const start = text.indexOf('function frameBody');
    expect(start).toBeGreaterThan(0);
    const body = text.slice(start);
    const targets = [...body.matchAll(/^\s*(?:void\s+)?([A-Za-z_$][\w$.]*)\.update\(/gm)].map((m) => m[1]);
    expect(targets.length).toBeGreaterThan(30);
    expect(targets).toMatchSnapshot();
  });
});
