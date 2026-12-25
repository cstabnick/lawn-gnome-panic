// The entry probe (W4-13): runs the enter sequence for a golf cart, a hatchback and a van and writes the table of what the
// climb does. `PROBE_OUT=<file.md> npx vitest run src/anim/climb.probe.test.ts` writes it; without PROBE_OUT it only runs.
import { describe, expect, it } from 'vitest';
import { PROBE_KINDS, probeEnter } from './climbProbe';

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
type Fs = { mkdirSync(p: string, o: { recursive: true }): void; writeFileSync(p: string, d: string): void };
declare const process: { env: Record<string, string | undefined> };

const f2 = (n: number): string => n.toFixed(2);
const maxOf = (xs: (number | null)[]): number => xs.reduce<number>((m, x) => (x === null ? m : Math.max(m, x)), 0);

describe('climb probe', () => {
  it('runs the entry for three vehicles and reports it', async () => {
    const rows: string[] = [];
    for (const kind of PROBE_KINDS) {
      const r = probeEnter(kind);
      expect(r.frames.length).toBeGreaterThan(10);
      const limbs = r.frames.some((f) => f.footErr !== null || f.handErr !== null);
      rows.push(
        `| ${kind} | ${f2(r.seatHeight)} | ${f2(r.reachSeconds)} | ${f2(r.climbSeconds)} | ${f2(r.seatSeconds)} | ${f2(r.riseMetres)} | ${f2(r.riseRate)} | ` +
        (limbs ? `${f2(maxOf(r.frames.map((f) => f.footErr)))} | ${f2(maxOf(r.frames.map((f) => f.handErr)))} | ${f2(maxOf(r.frames.map((f) => f.armPen)))} |` : 'none (no foot or hand placed) | none | n/a |'),
      );
    }
    const out = process.env.PROBE_OUT;
    if (out) {
      const head = [
        '# W4-13 entry probe',
        '',
        'Per vehicle, from the first reach to the hips reaching the seat. Seat height is the spec seat y (m above the ground the gnome stands on).',
        '"Reach" is the reach phase (hand on the handle), "climb" the climb phase, "seat time" reach + door + climb. "Rise" is how far the hips go up in the climb and at what mean vertical speed (m/s).',
        '"Foot err" is the worst distance of a planted foot from its step, "hand err" of a gripping hand from the handhold, "arm pen" the worst arm penetration into the torso (<= 0 is clear).',
        '',
        '| vehicle | seat m | reach s | climb s | seat time s | rise m | rise m/s | foot err m | hand err m | arm pen m |',
        '|---|---|---|---|---|---|---|---|---|---|',
      ];
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
      fs.writeFileSync(out, head.concat(rows).join('\n') + '\n');
    }
  });
});
