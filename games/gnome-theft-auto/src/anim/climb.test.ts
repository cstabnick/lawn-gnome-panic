// Getting in is a real climb (W4-13): a hand on the handhold, a foot on a step, the hips rising over it, one limb at a time, at the
// pace of a body, with the contact points carried by the vehicle. The probe (climbProbe.ts) runs the whole mount sequence.
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { beginMount, seatWorld, stepMount } from '../vehicle/mount';
import { DT, PROBE_KINDS, probeEnter, probeVehicle } from './climbProbe';
import { BODY, PACE, gripSeconds, planClimb, routeOf, sampleClimb, stepHeightsOf } from './procedural/climb';

describe('the climb into a seat', () => {
  for (const kind of PROBE_KINDS) {
    const r = probeEnter(kind);
    const climbing = r.frames.filter((f) => f.climbing);

    it(`${kind}: a real climb at the pace of a body`, () => {
      // The whole climb (a hand grips, the feet go up the steps, the hips rise into the seat) takes a body's time, not a clock's.
      expect(r.climbSeconds).toBeGreaterThanOrEqual(1.0);
      // (A crawl, W5-4, is at crawl pace, 0.4 m/s: the seconds spent crawling are on top of the climb's own.) A rim the hips must rise to makes the plan wait for them (W5-5): up to 0.25 s on top.
      expect(r.climbSeconds).toBeLessThanOrEqual(2.7 + 0.25 + climbing.filter((f) => f.crawl).length * DT);
      // A seat about 0.9 m up takes 1.5 to 2.5 s.
      if (VEHICLES[kind].seat[1] > 0.85) expect(r.climbSeconds).toBeGreaterThanOrEqual(1.5);
      // The hips rise at about 0.5 to 0.7 m/s while they rise.
      expect(r.riseRate).toBeGreaterThanOrEqual(0.5);
      expect(r.riseRate).toBeLessThanOrEqual(0.8); // the plan's 0.65 m/s plus the ramped lift of a rim ahead (W5-5) can overlap
      // Reaching and gripping takes 0.4 to 0.6 s a hand (the first hand in the reach phase, the next in the climb's grip stage).
      expect(r.reachSeconds).toBeGreaterThanOrEqual(0.4);
      expect(r.reachSeconds).toBeLessThanOrEqual(0.6 + 0.45); // closed vehicles also open the door before the climb
      expect(r.gripSeconds).toBeGreaterThanOrEqual(0.4);
      expect(r.gripSeconds).toBeLessThanOrEqual(0.62);
    });

    it(`${kind}: hips rise from the ground to the seat and never sink`, () => {
      const first = climbing[0], last = climbing[climbing.length - 1];
      expect(first.hipsY).toBeCloseTo(BODY.hip, 1);
      expect(last.hipsY).toBeCloseTo(VEHICLES[kind].seat[1] + BODY.hip, 1);
      // Never sink, unless the body solver has the body off the plan (a crawl, a duck, a lift over a sill, W5-4): those frames
      // are waived, every other frame must still rise.
      let top = 0;
      for (const f of climbing) {
        if (!f.bent) expect(f.hipsY).toBeGreaterThanOrEqual(top - 0.01);
        if (!f.bent) top = Math.max(top, f.hipsY);
      }
    });

    it(`${kind}: the planted foot stays on its step, the gripping hand on the handhold`, () => {
      const feet = climbing.map((f) => f.footErr).filter((e): e is number => e !== null);
      const hands = climbing.map((f) => f.handErr).filter((e): e is number => e !== null);
      expect(feet.length).toBeGreaterThan(20);
      expect(hands.length).toBeGreaterThan(20);
      expect(Math.max(...feet)).toBeLessThanOrEqual(0.12);
      expect(Math.max(...hands)).toBeLessThanOrEqual(0.12);
    });

    it(`${kind}: no clipping: the arms stay out of the torso and the feet out of the body at every frame`, () => {
      const pens = climbing.map((f) => f.armPen);
      expect(Math.max(...pens)).toBeLessThanOrEqual(0);
      expect(Math.max(...climbing.map((f) => f.footPen))).toBeLessThanOrEqual(0);
    });

    it(`${kind}: one limb at a time: grip, then a foot onto each step, then the rise`, () => {
      const order: string[] = [];
      for (const f of climbing) if (order[order.length - 1] !== f.stage) order.push(f.stage);
      const steps = stepHeightsOf(VEHICLES[kind], VEHICLES[kind].seat[1]).length;
      const want = ['grip'];
      for (let i = 0; i < steps; i++) want.push('foot', 'rise');
      want.push('final');
      expect(order).toEqual(want);
    });
  }

  it('a van has a second step, a hatchback and a golf cart one', () => {
    expect(stepHeightsOf(VEHICLES['hoa-van'], VEHICLES['hoa-van'].seat[1])).toHaveLength(2);
    expect(stepHeightsOf(VEHICLES['euro-hatch'], VEHICLES['euro-hatch'].seat[1])).toHaveLength(1);
    expect(stepHeightsOf(VEHICLES['golf-cart'], VEHICLES['golf-cart'].seat[1])).toHaveLength(1);
  });

  it('a reach further away takes longer to grip, between 0.4 and 0.6 s', () => {
    expect(gripSeconds(0)).toBeCloseTo(0.4);
    expect(gripSeconds(10)).toBeCloseTo(0.6);
    expect(gripSeconds(0.45)).toBeGreaterThan(gripSeconds(0.2));
  });

  it('the plan is the same every time it is sampled (pure), and ends in the seat', () => {
    const spec = VEHICLES['hoa-van'];
    const route = routeOf(spec, [0, 0.94, 0.63], { x: 1.74, y: 0, z: 1.26 }, 1.04);
    const plan = planClimb(route);
    expect(sampleClimb(plan, 1.1)).toEqual(sampleClimb(plan, 1.1));
    const end = sampleClimb(plan, plan.total);
    expect(end.hips.y).toBeCloseTo(0.94 + BODY.hip, 5);
    expect(end.hips.u).toBeCloseTo(route.seat.u, 5);
    expect(plan.riseMetres / plan.riseSeconds).toBeGreaterThanOrEqual(0.5);
    expect(plan.riseMetres / plan.riseSeconds).toBeLessThanOrEqual(0.7);
    expect(PACE.rise).toBeLessThanOrEqual(0.7);
  });

  it('a moving, turning vehicle carries the gnome and its holds along, and it still ends in the seat', () => {
    const v = probeVehicle('euro-hatch', 4);
    const seq = beginMount('enter', v, { x: 3, y: 0, z: 0.3 });
    let seated = false;
    let worstFoot = 0;
    for (let i = 0; i < 20 / DT && !seq.done; i++) {
      // The car rolls forward at 4 m/s and swings 0.15 rad/s (the entry signals R2-T3 describes).
      v.x += Math.sin(v.yaw) * 4 * DT;
      v.z += Math.cos(v.yaw) * 4 * DT;
      v.yaw += 0.15 * DT;
      const f = stepMount(seq, DT);
      if (f.pose.climbSample) {
        const s = seatWorld(v, 0);
        // While the climb runs the hips are between the ground and the seat, never left behind the car.
        const d = Math.hypot(f.pose.x - s.x, f.pose.z - s.z);
        worstFoot = Math.max(worstFoot, d);
      }
      if (f.event === 'seated') {
        seated = true;
        const s = seatWorld(v, 0);
        expect(Math.hypot(f.pose.x - s.x, f.pose.z - s.z)).toBeLessThan(0.01);
      }
    }
    expect(seated).toBe(true);
    expect(worstFoot).toBeLessThan(2.5); // never far from the seat: it follows the car
  });

  it('the same climb on a moving car keeps the gnome-frame targets of a still one (the holds move with the car)', () => {
    const run = (speed: number) => {
      const v = probeVehicle('euro-hatch', speed);
      const seq = beginMount('enter', v, { x: 3, y: 0, z: 0.3 });
      const leads: number[][] = [];
      for (let i = 0; i < 20 / DT && !seq.done; i++) {
        v.x += Math.sin(v.yaw) * speed * DT;
        v.z += Math.cos(v.yaw) * speed * DT;
        const f = stepMount(seq, DT);
        const l = f.pose.signals.limbs;
        if (f.pose.climbSample && l && f.pose.climbSample.stage === 'rise') leads.push([l.lead.x, l.lead.y, l.lead.z]);
      }
      return leads;
    };
    const still = run(0), moving = run(5);
    expect(still.length).toBeGreaterThan(5);
    // The planted foot is at the same place relative to the gnome whether or not the car rolls.
    const mid = (a: number[][]) => a[Math.floor(a.length / 2)];
    for (let k = 0; k < 3; k++) expect(Math.abs(mid(still)[k] - mid(moving)[k])).toBeLessThan(0.15);
  });
});
