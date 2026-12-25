// W5-6: the last two kinds with a hips pop (pot-rod, snail-coach) now pass their bar at the pace of the climb; every kind is under 0.1 m a frame.
import { describe, expect, it } from 'vitest';
import { ANGLES, clipRun } from '../vehicle/mountClipProbe';
import { groundKinds } from '../vehicle/vehicleBody';
import { popRun } from './hipPopProbe';
import type { VehicleKind } from '../types';

const POP_LIMIT = 0.1;

describe('no kind pops its hips in one frame', () => {
  for (const kind of groundKinds()) {
    it(`${kind}: under ${POP_LIMIT} m a frame, in from every side and out`, () => {
      let worst = popRun(kind, 0, 'exit').maxStep;
      for (let a = 0; a < ANGLES; a++) worst = Math.max(worst, popRun(kind, a, 'enter').maxStep);
      expect(worst).toBeLessThan(POP_LIMIT);
    }, 60000);
  }
});

describe('the seated pose is unchanged by the bar fix', () => {
  for (const kind of ['pot-rod', 'snail-coach'] as VehicleKind[]) {
    it(`${kind}: enters and ends exactly on the seat, upright`, () => {
      for (let a = 0; a < ANGLES; a++) {
        const r = clipRun(kind, a, 'enter');
        expect(r.ended, `${kind} angle ${a}`).toBe(true);
        const s = r.seatedEnd!;
        expect(Math.hypot(s.dx, s.dy, s.dz), `${kind} angle ${a}`).toBeLessThan(0.01);
        expect(s.posture).toBe('upright');
      }
    }, 60000);
  }
});
