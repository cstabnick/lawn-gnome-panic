// W5-5 probe: writes the per-kind hip height step table. `PROBE_OUT=<file.md> npx vitest run src/anim/hipPop.probe.test.ts`
import { describe, expect, it } from 'vitest';
import { groundKinds } from '../vehicle/vehicleBody';
import { ANGLES } from '../vehicle/mountClipProbe';
import { popRun, type PopResult } from './hipPopProbe';

const NODE_FS = 'node:fs';
type Fs = { mkdirSync(p: string, o: { recursive: true }): void; writeFileSync(p: string, d: string): void };
declare const process: { env: Record<string, string | undefined> };

describe('hip pop probe', () => {
  it('measures the largest one-frame hips step for every kind', async () => {
    const rows: string[] = [];
    const worstRuns: PopResult[] = [];
    let frames = 0;
    for (const kind of groundKinds()) {
      const runs: PopResult[] = [];
      for (let a = 0; a < ANGLES; a++) runs.push(popRun(kind, a, 'enter'));
      runs.push(popRun(kind, 0, 'exit'));
      const worst = runs.reduce((m, r) => (r.maxStep > m.maxStep ? r : m));
      frames += runs.reduce((n, r) => n + r.hipsY.length, 0);
      rows.push(`| ${kind} | ${worst.maxStep.toFixed(3)} | ${worst.angle} | ${worst.atFrame} | ${Math.max(...runs.map((r) => r.maxRate)).toFixed(2)} | ${runs.reduce((n, r) => n + r.crawlFrames, 0)} |`);
      if (worst.maxStep > 0.1) worstRuns.push(worst);
    }
    expect(frames).toBeGreaterThan(1000);
    const out = process.env.PROBE_OUT;
    if (out) {
      const lines = [
        `# ${process.env.PROBE_TITLE ?? 'W5-5 hip pop'}`,
        '',
        'Per ground kind, 8 approach angles in plus one exit. The hips height is the pose y plus the model hip pivot (0.3 m), every climbing frame.',
        '"Max step" is the largest one-frame change (m) over the runs, with its angle and frame; "max rate" the largest rise over a quarter second (m/s); "crawl frames" the frames in the crawl posture.',
        '',
        '| kind | max step m | angle | frame | max rate m/s | crawl frames |',
        '|---|---|---|---|---|---|',
        ...rows,
        '',
        `Kinds over 0.1 m in one frame: ${worstRuns.map((r) => r.kind).join(', ') || 'none'}.`,
        '',
        ...worstRuns.map((r) => `- ${r.kind} (angle ${r.angle}), hips height around frame ${r.atFrame}: ${r.around.join(', ')}`),
      ];
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
      fs.writeFileSync(out, lines.join('\n') + '\n');
    }
  }, 240000);
});
