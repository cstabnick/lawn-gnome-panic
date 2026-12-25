// Wiring snapshot (docs/roadmaps/gta-refactor-review.md, epic 1C): the ordered list of `.update(` call targets inside
// app.ts's frameBody. Update order is load-bearing; the app.ts split (epic 4) changes this list on purpose, one wave at a
// time, and the snapshot diff makes an accidental reorder visible in review. Update with `npx vitest run -u src/appWiring.test.ts`.
// Epic 4 wave C: a frame line `modules.run(...); // wiring: app/modules/x.ts` runs GameModules registered in that file, in
// registration order; their `.update(` calls are read from the file and spliced in at that line, so the list stays the
// full frame order.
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
    const targets: string[] = [];
    for (const line of body.split('\n')) {
      const m = /^\s*(?:void\s+)?([A-Za-z_$][\w$.]*)\.update\(/.exec(line);
      if (m) targets.push(m[1]);
      const wired = /\/\/ wiring: (\S+\.ts)/.exec(line);
      if (wired) {
        const src = fs.readFileSync(new URL(`./${wired[1]}`, import.meta.url), 'utf8');
        // The frame's rule: a call statement at the start of a line, or an adapter's arrow body (`update: (f) => x.update(`).
        for (const u of src.matchAll(/(?:^\s*(?:void\s+)?|=>\s*)([A-Za-z_$][\w$.]*)\.update\(/gm)) targets.push(u[1]);
      }
    }
    expect(targets.length).toBeGreaterThan(30);
    expect(targets).toMatchSnapshot();
  });
});
