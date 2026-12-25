// W5-4 baseline/after probe: for every ground vehicle kind, 8 approach angles (enter) and one exit, counts the frames whose
// body (hips, chest, head spheres) is inside a vehicle box and the worst depth. `PROBE_OUT=<file.md> npx vitest run src/mount.clip.probe.test.ts` writes the table.
import { describe, expect, it } from 'vitest';
import { groundKinds } from './vehicleBody';
import { ANGLES, clipRun, type ClipResult } from './mountClipProbe';

const NODE_FS = 'node:fs';
type Fs = { mkdirSync(p: string, o: { recursive: true }): void; writeFileSync(p: string, d: string): void };
declare const process: { env: Record<string, string | undefined> };

describe('clip probe', () => {
  it('measures the body against the vehicle boxes for every kind', async () => {
    const rows: string[] = [];
    let total = 0, touch = 0, frames = 0, crawl = 0, walk = 0, ended = 0, runs = 0;
    for (const kind of groundKinds()) {
      const enters: ClipResult[] = [];
      for (let a = 0; a < ANGLES; a++) enters.push(clipRun(kind, a, 'enter'));
      const exit = clipRun(kind, 0, 'exit');
      const all = [...enters, exit];
      const sum = (f: (r: ClipResult) => number): number => all.reduce((n, r) => n + f(r), 0);
      const max = (f: (r: ClipResult) => number): number => all.reduce((n, r) => Math.max(n, f(r)), 0);
      total += sum((r) => r.penFrames); touch += sum((r) => r.touchFrames); frames += sum((r) => r.frames); crawl += sum((r) => r.crawlFrames); walk += sum((r) => r.walkPenFrames);
      runs += all.length; ended += all.filter((r) => r.ended).length;
      rows.push(`| ${kind} | ${sum((r) => r.frames)} | ${sum((r) => r.penFrames)} | ${enters.filter((r) => r.penFrames > 0).length}/${ANGLES} | ${sum((r) => r.walkPenFrames)} | ${exit.penFrames} | ${max((r) => r.worst).toFixed(3)} | ${sum((r) => r.touchFrames)} | ${max((r) => r.worstTouch).toFixed(3)} | ${sum((r) => r.crawlFrames)} | ${max((r) => r.maxJump).toFixed(3)} |`);
    }
    expect(frames).toBeGreaterThan(1000);
    const out = process.env.PROBE_OUT;
    if (out) {
      const head = [
        `# ${process.env.PROBE_TITLE ?? 'W5-4 clip probe'}`,
        '',
        'Per ground vehicle kind: the entry from 8 approach angles (45 degrees apart, from the vehicle radius + 2.5 m out, vehicle yawed 0.4 rad) and one exit from the driver seat.',
        'Every frame the gnome is not seated, its three body spheres (hips r 0.16, chest 0.18, head 0.17, upright unless the pose says crouch or crawl) are tested against the W5-3 body boxes',
        '(`collideBoxes`, the sphere shrunk by the 0.05 m skin so brushing a surface is not contact; the head is left out over the seat of a closed cabin, as the seated model does).',
        '"Pen frames" are frames with a contact past the skin, "touch frames" any contact at all (raw radii). "Walk pen" are pen frames before the reach. "Worst" is the deepest contact past the skin (m), "worst touch" the deepest raw contact.',
        '"Crawl frames" are frames in the crawl posture; "max jump" is the largest hips move between two frames (m).',
        '',
        '| kind | frames | pen frames | angles hit | walk pen | exit pen | worst m | touch frames | worst touch m | crawl frames | max jump m |',
        '|---|---|---|---|---|---|---|---|---|---|---|',
      ];
      const foot = ['', `**Totals:** ${runs} runs, ${frames} frames, ${total} pen frames (past the skin), ${touch} touch frames (any contact), ${walk} walk pen frames, ${crawl} crawl frames, ${ended}/${runs} runs ended seated or stood.`];
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
      fs.writeFileSync(out, head.concat(rows, foot).join('\n') + '\n');
    }
  }, 240000);
});
