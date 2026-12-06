// The exit probe (W4-13): runs the exit sequence for a golf cart, a hatchback and a van and writes the table of what the exit
// does. `PROBE_OUT=<file.md> npx vitest run src/anim/exit.probe.test.ts` writes it; without PROBE_OUT it only runs.
// PROBE_LABEL (optional) is a line put under the title, e.g. which exit the numbers are for.
import { describe, expect, it } from 'vitest';
import { PROBE_KINDS } from './climbProbe';
import { probeExit, type ExitFrame } from './exitProbe';

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
type Fs = { mkdirSync(p: string, o: { recursive: true }): void; writeFileSync(p: string, d: string): void };
declare const process: { env: Record<string, string | undefined> };

const f2 = (n: number): string => n.toFixed(2);
const f3 = (n: number): string => n.toFixed(3);
const nums = (xs: (number | null)[]): number[] => xs.filter((x): x is number => x !== null);
const maxOrNull = (xs: (number | null)[]): number | null => (nums(xs).length ? Math.max(...nums(xs)) : null);

/** One line per 0.25 s of the exit: the first frame at or after each quarter second, counted from the first frame. */
function quarterSecondLines(frames: ExitFrame[]): string[] {
  if (frames.length === 0) return [];
  const t0 = frames[0].t;
  const lines: string[] = [];
  let next = 0;
  for (const f of frames) {
    const rel = f.t - t0;
    if (rel + 1e-9 >= next) {
      lines.push(`t=${f2(rel)}  hipsY=${f3(f.hipsY)}  stage=${f.stage}`);
      next += 0.25;
    }
  }
  return lines;
}

describe('exit probe', () => {
  it('runs the exit for three vehicles and reports it', async () => {
    const rows: string[] = [];
    const detail: string[] = [];
    for (const kind of PROBE_KINDS) {
      const r = probeExit(kind);
      expect(r.frames.length).toBeGreaterThan(10);
      const first = r.frames[0];
      const footMax = maxOrNull(r.frames.map((f) => f.footErr));
      const handMax = maxOrNull(r.frames.map((f) => f.handErr));
      const armPen = Math.max(...r.frames.map((f) => f.armPen));
      const footPen = Math.max(...r.frames.map((f) => f.footPen));
      const none = 'none (no foot or hand placed)';
      rows.push(
        `| ${kind} | ${f2(r.seatHeight)} | ${f2(r.exitSeconds)} | ${f2(first.hipsY)} | ${f2(r.endHipsY)} | ` +
        `${footMax === null ? none : f2(footMax)} | ${handMax === null ? none : f2(handMax)} | ` +
        `${f2(armPen)} | ${f2(footPen)} | ${f2(r.endDoorDist)} |`,
      );
      detail.push(`### ${kind}`, '', '```', ...quarterSecondLines(r.frames), '```', '');
    }
    const out = process.env.PROBE_OUT;
    if (out) {
      const label = process.env.PROBE_LABEL;
      const head = [
        '# W4-13 exit probe',
        '',
        ...(label ? [label, ''] : []),
        'Per vehicle, from the driver\'s seat to the gnome standing at the door (the \'stood\' event). Run on the parked vehicle at the origin.',
        '"seat m" is the seat height above the ground (spec seat y). "exit s" is the time from the first frame to the gnome standing.',
        '"hips y at start" and "hips y at end" are the hips height above the ground (the hip pivot, 0.3 m above the pose origin).',
        '"max foot err" / "max hand err" are the worst distance of a planted foot from its step and a gripping hand from its handhold (m).',
        '"max arm pen" / "max foot pen" are the worst penetration into the torso (m, <= 0 is clear). "end distance" is the horizontal distance from the final pose to the exit point (m).',
        '',
        '| vehicle | seat m | exit s | hips y at start | hips y at end | max foot err | max hand err | max arm pen | max foot pen | end distance m |',
        '|---|---|---|---|---|---|---|---|---|---|',
      ];
      const body = ['', '## Hips and stage, every 0.25 s', '', ...detail];
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
      fs.writeFileSync(out, head.concat(rows, body).join('\n') + '\n');
    }
  });
});
