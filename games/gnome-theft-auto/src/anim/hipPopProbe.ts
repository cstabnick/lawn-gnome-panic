// W5-5 probe: the per-frame move of the hips (the pose's height plus the model's 0.3 hip pivot) over a whole entry or exit, for
// every ground kind from 8 approach angles. Pure; used by hipPop.probe.test.ts (the table) and crawl.test.ts (the limit).
import { beginMount, stepMount } from '../vehicle/mount';
import { ANGLES, clipVehicle, DT } from '../vehicle/mountClipProbe';
import type { VehicleKind } from '../types';
import { BODY } from './procedural/climb';

export interface PopResult {
  kind: VehicleKind;
  angle: number;
  /** Largest one-frame change of the hips' height (m, up or down) and the frame it happened on. */
  maxStep: number;
  atFrame: number;
  /** Largest rise over a quarter second (m/s), for the pace check; and the hips' height around the worst frame. */
  maxRate: number;
  around: number[];
  crawlFrames: number;
  /** The hips' height of every climbing frame. */
  hipsY: number[];
  postures: string[];
  ended: boolean;
  seatedLast: boolean;
}

export function popRun(kind: VehicleKind, angle: number, mode: 'enter' | 'exit' = 'enter'): PopResult {
  const v = clipVehicle(kind);
  const a = (angle / ANGLES) * Math.PI * 2;
  const r = Math.max(v.spec.radius, v.spec.halfWidth ?? 0) + 2.5;
  const seq = beginMount(mode, v, { x: v.x + Math.sin(a) * r, y: 0, z: v.z + Math.cos(a) * r });
  const out: PopResult = { kind, angle, maxStep: 0, atFrame: 0, maxRate: 0, around: [], crawlFrames: 0, hipsY: [], postures: [], ended: false, seatedLast: false };
  let prev: number | null = null;
  for (let i = 0; i < 40 / DT && !seq.done; i++) {
    const f = stepMount(seq, DT);
    if (f.event === 'seated' || f.event === 'stood') out.ended = true;
    if (f.pose.seated) { out.seatedLast = true; prev = null; continue; }
    out.seatedLast = false;
    if (!f.pose.climbSample && seq.phases[seq.index] !== 'climb') { prev = null; continue; }
    const y = f.pose.y + BODY.hip;
    if (f.pose.posture === 'crawl') out.crawlFrames++;
    out.hipsY.push(y);
    out.postures.push(f.pose.posture ?? 'upright');
    if (prev !== null && Math.abs(y - prev) > out.maxStep) { out.maxStep = Math.abs(y - prev); out.atFrame = out.hipsY.length - 1; }
    prev = y;
  }
  const n = out.hipsY.length, w = 15;
  for (let i = w; i < n; i++) out.maxRate = Math.max(out.maxRate, (out.hipsY[i] - out.hipsY[i - w]) / (w * DT));
  out.around = out.hipsY.slice(Math.max(0, out.atFrame - 4), out.atFrame + 4).map((x) => +x.toFixed(3));
  return out;
}
