import { describe, expect, it } from 'vitest';
import { insideEuroYard } from './layout';
import { CYCLE_OFFSET, PIGEON_SPOTS, RING_RIDE_R, buildRide, flushTarget, offsetPolyline, ringAngle, ringArc, ringSpokes } from './life';
import { pathPoints } from './layout';
import { ROUNDABOUTS } from '../traffic/roundabouts';

const HATWHEEL = ROUNDABOUTS.find((r) => r.id === 'roundabout/hatwheel')!;
const STREETS = ['pl-rue-haute', 'pl-rue-a', 'pl-rue-b', 'pl-boulevard', 'pl-rue-ouest', 'pl-avenue-ne', 'pl-avenue-se', 'pl-grand-route'].map((id) => pathPoints(id));

describe('Pardonlin cycle routes', () => {
  it('ring arcs are a quarter turn at least and one extra turn per lap', () => {
    const TAU = Math.PI * 2;
    for (let laps = 1; laps <= 3; laps++) {
      for (const [a, b] of [[0, 0.1], [0, 2], [3, -1], [1, 1]]) {
        const arc = ringArc(a, b, laps);
        expect(arc).toBeGreaterThanOrEqual(Math.PI / 2 + TAU * (laps - 1) - 1e-9);
        expect(arc).toBeLessThanOrEqual(TAU * laps + Math.PI / 2 + 1e-9);
      }
    }
    expect(ringArc(0, 1, 9)).toBe(ringArc(0, 1, 3));
  });

  it('offsets a polyline to the right of travel', () => {
    const o = offsetPolyline([{ x: 0, z: 0 }, { x: 0, z: 10 }], 4.3);
    // Travelling +z (south), right is -x (west) with +z down the screen.
    expect(o[0].x).toBeCloseTo(-4.3, 6);
    expect(o[1].x).toBeCloseTo(-4.3, 6);
  });

  it('finds streets running into the Hatwheel', () => {
    const { inbound, outbound } = ringSpokes(STREETS, HATWHEEL);
    expect(inbound.length).toBeGreaterThanOrEqual(2);
    expect(outbound.length).toBe(inbound.length);
    for (const s of inbound) {
      // Ends next to the ring, begins far away on the cycle path.
      const end = s[s.length - 1];
      expect(Math.hypot(end.x - HATWHEEL.x, end.z - HATWHEEL.z)).toBeLessThan(RING_RIDE_R + 8);
      expect(Math.hypot(s[0].x - HATWHEEL.x, s[0].z - HATWHEEL.z)).toBeGreaterThan(40);
    }
  });

  it('rides in on a street, round the ring 1 to 3 times, and out on another', () => {
    const { inbound, outbound } = ringSpokes(STREETS, HATWHEEL);
    for (let laps = 1; laps <= 3; laps++) {
      const ride = buildRide(inbound[0], outbound[outbound.length - 1], HATWHEEL, laps);
      expect(ride.laps).toBe(laps);
      // Starts where the street starts, ends where the outbound street ends.
      expect(ride.pts[0]).toEqual(inbound[0][0]);
      const last = outbound[outbound.length - 1];
      expect(ride.pts[ride.pts.length - 1]).toEqual(last[last.length - 1]);
      // Every ring point is at the ride radius, and the angle swept grows with the laps.
      const ringPts = ride.pts.filter((p) => Math.abs(Math.hypot(p.x - HATWHEEL.x, p.z - HATWHEEL.z) - RING_RIDE_R) < 1e-6);
      expect(ringPts.length).toBeGreaterThan(8 * laps);
      let swept = 0;
      for (let i = 1; i < ringPts.length; i++) {
        let d = ringAngle(HATWHEEL, ringPts[i]) - ringAngle(HATWHEEL, ringPts[i - 1]);
        d = ((d % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        expect(d).toBeGreaterThan(0); // always the one way round
        swept += d;
      }
      expect(swept).toBeGreaterThan(Math.PI * 2 * (laps - 1));
      expect(swept).toBeLessThanOrEqual(Math.PI * 2 * laps + Math.PI / 2 + 1e-6);
    }
    expect(CYCLE_OFFSET).toBeCloseTo(4.3, 6);
  });
});

describe('Pardonlin life', () => {
  it('has five pigeon spots, all inside the euro zone', () => {
    expect(PIGEON_SPOTS).toHaveLength(5);
    for (const s of PIGEON_SPOTS) expect(insideEuroYard(s.x, s.z), `${s.x},${s.z}`).toBe(true);
  });

  it('flushes a pigeon away from the player at the given height', () => {
    const t = flushTarget(10, 0, 0, 0, 12);
    expect(t.y).toBe(12);
    expect(t.x).toBeGreaterThan(10);
    expect(Math.hypot(t.x - 10, t.z)).toBeCloseTo(10, 6);
  });

  it('flushes straight away when the player is on the bird', () => {
    const t = flushTarget(5, 5, 5, 5, 9);
    expect(Math.hypot(t.x - 5, t.z - 5)).toBeCloseTo(10, 6);
    expect(t.y).toBe(9);
  });
});
