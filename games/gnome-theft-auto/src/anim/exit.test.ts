// Getting out is the climb run backwards (W4-13): a hand on the handhold, the hips off the seat along the same path, a foot on each
// step, then the ground at the door, at the pace of a body. The probe (exitProbe.ts) runs the whole mount sequence.
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { DT, PROBE_KINDS } from './climbProbe';
import { probeExit } from './exitProbe';
import { BODY } from './procedural/climb';

const LIMB_STAGES = ['grip', 'foot', 'rise', 'final'];

describe('the exit from a seat', () => {
  for (const kind of PROBE_KINDS) {
    const r = probeExit(kind);
    const climbing = r.frames.filter((f) => LIMB_STAGES.includes(f.stage));
    const climbSeconds = climbing.length * DT;

    it(`${kind}: a real climb down at the pace of a body`, () => {
      expect(climbing.length).toBeGreaterThan(30);
      expect(climbSeconds).toBeGreaterThanOrEqual(1.0);
      expect(climbSeconds).toBeLessThanOrEqual(2.7 + 0.25 + climbing.filter((f) => f.crawl).length * DT); // a crawl is at crawl pace (W5-4); the plan waits for the hips to rise to a rim (W5-5), up to 0.25 s
      // A seat about 0.9 m up takes 1.5 to 2.5 s.
      if (VEHICLES[kind].seat[1] > 0.85) expect(climbSeconds).toBeGreaterThanOrEqual(1.5);
      // The whole exit (the door swinging open and shut included) is a body's time too, not the old lerp's.
      expect(r.exitSeconds).toBeGreaterThanOrEqual(1.5);
      expect(r.exitSeconds).toBeLessThanOrEqual(3.6);
    });

    it(`${kind}: hips leave the seat and come down to the ground, never rising again`, () => {
      expect(climbing[0].hipsY).toBeCloseTo(VEHICLES[kind].seat[1] + BODY.hip, 1);
      let low = Infinity;
      for (const f of climbing) {
        // Waived only while the body solver has the body off the plan (a crawl, a duck, a lift over a sill: W5-4).
        if (!f.bent) expect(f.hipsY).toBeLessThanOrEqual(low + 0.01);
        if (!f.bent) low = Math.min(low, f.hipsY);
      }
      expect(low).toBeCloseTo(BODY.hip, 1);
    });

    it(`${kind}: a hand on the handhold and a foot on the step, no limb in the body`, () => {
      const feet = climbing.map((f) => f.footErr).filter((e): e is number => e !== null);
      const hands = climbing.map((f) => f.handErr).filter((e): e is number => e !== null);
      expect(feet.length).toBeGreaterThan(10);
      expect(hands.length).toBeGreaterThan(10);
      expect(Math.max(...feet)).toBeLessThanOrEqual(0.12);
      expect(Math.max(...hands)).toBeLessThanOrEqual(0.12);
      expect(Math.max(...climbing.map((f) => f.armPen))).toBeLessThanOrEqual(0);
      expect(Math.max(...climbing.map((f) => f.footPen))).toBeLessThanOrEqual(0);
    });

    it(`${kind}: ends standing at the door`, () => {
      expect(r.endHipsY).toBeCloseTo(BODY.hip, 1);
      expect(r.endDoorDist).toBeLessThan(0.05);
      expect(r.frames[r.frames.length - 1].seated).toBe(false);
    });
  }
});
