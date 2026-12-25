// W5-6 probe: for pot-rod and snail-coach, the per-frame hips height and the box behind the worst one-frame step.
// `PROBE_OUT=<file.md> npx vitest run src/anim/popRest.probe.test.ts`
import { describe, expect, it } from 'vitest';
import { beginMount, stepMount, toLocal } from '../vehicle/mount';
import { ANGLES, clipVehicle, DT } from '../vehicle/mountClipProbe';
import { bodyBoxes } from '../vehicle/vehicleBody';
import { BODY } from './procedural/climb';
import { popRun } from './hipPopProbe';
import type { VehicleKind } from '../types';

const NODE_FS = 'node:fs';
type Fs = { mkdirSync(p: string, o: { recursive: true }): void; writeFileSync(p: string, d: string): void };
declare const process: { env: Record<string, string | undefined> };
const KINDS: VehicleKind[] = ['pot-rod', 'snail-coach'];

describe('pop rest probe', () => {
  it('records the hips height and the box behind the worst step', async () => {
    const lines: string[] = ['# W5-6 pop rest: probe', ''];
    for (const kind of KINDS) {
      let worst = popRun(kind, 0, 'enter');
      let mode: 'enter' | 'exit' = 'enter';
      for (let a = 1; a < ANGLES; a++) { const r = popRun(kind, a, 'enter'); if (r.maxStep > worst.maxStep) worst = r; }
      const ex = popRun(kind, 0, 'exit');
      if (ex.maxStep > worst.maxStep) { worst = ex; mode = 'exit'; }
      const v = clipVehicle(kind);
      const boxes = bodyBoxes(v.spec);
      const a = (worst.angle / ANGLES) * Math.PI * 2;
      const r = Math.max(v.spec.radius, v.spec.halfWidth ?? 0) + 2.5;
      const seq = beginMount(mode, v, { x: v.x + Math.sin(a) * r, y: 0, z: v.z + Math.cos(a) * r });
      const rows: string[] = [];
      let n = 0;
      for (let i = 0; i < 40 / DT && !seq.done; i++) {
        const f = stepMount(seq, DT);
        if (f.pose.seated || (!f.pose.climbSample && seq.phases[seq.index] !== 'climb')) continue;
        if (Math.abs(n - worst.atFrame) <= 6) {
          const l = toLocal(v, f.pose.x, f.pose.z);
          rows.push(`| ${n} | ${l.x.toFixed(2)} | ${(f.pose.y + BODY.hip).toFixed(3)} | ${l.z.toFixed(2)} | ${f.pose.posture ?? 'upright'} |`);
        }
        n++;
      }
      lines.push(`## ${kind}`, '', `Seat ${JSON.stringify(v.spec.seat)}, worst one-frame step ${worst.maxStep.toFixed(3)} m (${mode}) at angle ${worst.angle}, frame ${worst.atFrame}.`, '', 'Body boxes (vehicle-local min / max):', '', ...boxes.map((b) => `- ${JSON.stringify(b.min)} / ${JSON.stringify(b.max)}`), '', '| frame | local x | hips y | local z | posture |', '|---|---|---|---|---|', ...rows, '');
    }
    expect(lines.length).toBeGreaterThan(4);
    const out = process.env.PROBE_OUT;
    if (out) {
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
      fs.writeFileSync(out, lines.join('\n') + '\n');
    } else console.log(lines.join('\n'));
  }, 120000);
});
