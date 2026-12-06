// W5-4: the gnome no longer phases through a vehicle's body getting in or out. Over every ground vehicle kind and 8 approach
// angles: the body (hips, chest, head spheres) never passes into a body box past the skin; the walk round never enters a box;
// a low canopy makes the gnome crawl at crawl pace and sit back up; and the seated hand-over is unchanged.
// Baseline and after tables: docs/roadmaps/gta-world-fill/wave5/w5-4/.
import { describe, expect, it } from 'vitest';
import type { Box } from '@lawn/procedural';
import { beginMount, seatWorld, stepMount, toLocal } from './mount';
import { ANGLES, clipRun, clipVehicle, DT } from './mountClipProbe';
import { CRAWL_SPEED, walkRoute, WALK_CLEAR } from './mountBody';
import { bodyBoxes, groundKinds } from './vehicleBody';

const KINDS = groundKinds();

describe('the body never passes into the vehicle body', () => {
  for (const kind of KINDS) {
    it(`${kind}: no penetration frames from ${ANGLES} angles, in or out, and it still ends seated or stood`, () => {
      for (let a = 0; a < ANGLES; a++) {
        const r = clipRun(kind, a, 'enter');
        expect(r.penFrames, `${kind} enter from angle ${a}: worst ${r.worst.toFixed(3)} m`).toBe(0);
        expect(r.walkPenFrames).toBe(0);
        expect(r.ended).toBe(true);
        expect(r.frames).toBeGreaterThan(30);
      }
      const out = clipRun(kind, 0, 'exit');
      expect(out.penFrames, `${kind} exit: worst ${out.worst.toFixed(3)} m`).toBe(0);
      expect(out.ended).toBe(true);
    });
  }
});

describe('the walk round', () => {
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: [x0, y0, z0], max: [x1, y1, z1] });

  it('goes round a body that is in the way, never nearer than the clearance, and ends at the goal', () => {
    const boxes = [box(-1, 0, -2, 1, 0.8, 2)];
    const path = walkRoute(boxes, { x: 0, z: 5 }, { x: 0, z: -5 });
    expect(path.length).toBeGreaterThan(1);
    expect(path[path.length - 1]).toEqual({ x: 0, z: -5 });
    let at = { x: 0, z: 5 };
    for (const p of path) {
      for (let k = 0; k <= 40; k++) {
        const x = at.x + ((p.x - at.x) * k) / 40, z = at.z + ((p.z - at.z) * k) / 40;
        const inside = x > -1 - WALK_CLEAR + 0.12 && x < 1 + WALK_CLEAR - 0.12 && z > -2 - WALK_CLEAR + 0.12 && z < 2 + WALK_CLEAR - 0.12;
        expect(inside, `(${x.toFixed(2)}, ${z.toFixed(2)})`).toBe(false);
      }
      at = p;
    }
  });

  it('is a straight line when nothing is in the way, and ignores a roof far above the head', () => {
    expect(walkRoute([box(-1, 0, -2, 1, 0.8, 2)], { x: 5, z: 0 }, { x: 5, z: 5 })).toEqual([{ x: 5, z: 5 }]);
    expect(walkRoute([box(-1, 1.8, -2, 1, 2.6, 2)], { x: 0, z: 5 }, { x: 0, z: -5 })).toEqual([{ x: 0, z: -5 }]);
  });

  it('a gnome that starts on the far side of a car reaches the door without a single frame inside its body', () => {
    // The hatchback from straight ahead of its nose to a door on its side: the old straight line cut the bonnet corner.
    const v = clipVehicle('euro-hatch', 0.4, 3, -2);
    const boxes = bodyBoxes(v.spec);
    const seq = beginMount('enter', v, { x: v.x + Math.sin(0.4) * 6, y: 0, z: v.z + Math.cos(0.4) * 6 });
    for (let i = 0; i < 600 && seq.phases[seq.index] === 'walk'; i++) {
      const f = stepMount(seq, DT);
      const l = toLocal(v, f.pose.x, f.pose.z);
      for (const b of boxes) {
        if (b.min[1] > 1 || b.max[1] < 0.1) continue;
        expect(l.x > b.min[0] && l.x < b.max[0] && l.z > b.min[2] && l.z < b.max[2], `frame ${i}`).toBe(false);
      }
    }
    expect(seq.phases[seq.index]).not.toBe('walk');
  });
});

describe('a low canopy makes the gnome crawl, then sit back up', () => {
  const crawlers = KINDS.filter((k) => clipRun(k, 0, 'enter').crawlFrames > 0);

  it('at least one vehicle kind has a roof low enough that the gnome has to crawl', () => {
    expect(crawlers.length).toBeGreaterThan(0);
  });

  for (const kind of crawlers) {
    it(`${kind}: crawls at about ${CRAWL_SPEED} m/s, ends upright, seated, and never inside the body`, () => {
      for (let a = 0; a < ANGLES; a++) {
        const r = clipRun(kind, a, 'enter');
        expect(r.crawlFrames).toBeGreaterThan(0);
        expect(r.crawlSpeed).toBeLessThanOrEqual(CRAWL_SPEED * 1.35);
        expect(r.lastPosture, 'no longer crawling when the hips reach the seat').not.toBe('crawl');
        expect(r.seatedEnd?.posture, 'sat up for the hand-over').toBe('upright');
        expect(r.penFrames).toBe(0);
        expect(r.ended).toBe(true);
      }
    });
  }
});

describe('the seated hand-over is unchanged', () => {
  for (const kind of KINDS) {
    it(`${kind}: ends exactly on the seat, upright, with no body offset left`, () => {
      for (const a of [0, 3, 5]) {
        const r = clipRun(kind, a, 'enter');
        expect(r.seatedEnd, `${kind} angle ${a}`).not.toBeNull();
        const s = r.seatedEnd!;
        expect(Math.hypot(s.dx, s.dy, s.dz)).toBeLessThan(1e-6);
        expect(s.posture).toBe('upright');
      }
    });
  }

  it('the pose on the seated event is the seat itself, and settles only after the climb', () => {
    const v = clipVehicle('hoa-van');
    const seq = beginMount('enter', v, { x: v.x + 5, y: 0, z: v.z });
    let seated = 0;
    for (let i = 0; i < 2000 && !seq.done; i++) {
      const f = stepMount(seq, DT);
      if (f.event === 'seated') {
        seated++;
        const s = seatWorld(v, 0);
        expect(f.pose.x).toBeCloseTo(s.x, 9);
        expect(f.pose.z).toBeCloseTo(s.z, 9);
        expect(f.pose.y).toBeCloseTo(s.y, 9);
        expect(f.pose.seated).toBe(true);
        expect(f.pose.yaw).toBeCloseTo(v.yaw, 9);
      }
    }
    expect(seated).toBe(1);
  });
});
