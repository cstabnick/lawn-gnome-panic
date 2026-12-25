import { describe, expect, it } from 'vitest';
import { checkPlaces, MAX_STATE_BYTES, runHeadless } from '@lawn/party/testkit';
import def, { type DashState } from './parcel-dash';
import { LANE_X } from './course';

// A small seeded rng for the step calls (the runner's rng is the same kind of function).
function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seats = [0, 1, 2, 3].map((seat) => ({
  seat: seat as 0 | 1 | 2 | 3, name: `Gnome ${seat}`, look: {} as never, color: 0, cpu: true,
}));

describe('parcel-dash', () => {
  it('4 CPUs finish or time out with valid places and small state', () => {
    for (const seed of [1, 2, 3]) {
      const run = runHeadless(def, seed);
      expect(checkPlaces(run.places)).toBeNull();
      expect(run.maxStateBytes).toBeLessThan(MAX_STATE_BYTES);
      expect(run.seconds).toBeLessThanOrEqual(def.meta.maxSeconds);
    }
  });

  it('a seat with no input stays at the start for 10 s without falling', () => {
    const rng = rngFrom(7);
    let s: DashState = def.init(seats, rng);
    for (let i = 0; i < 600; i++) def.step(s, [null, null, null, null], 1 / 60, rng);
    const d = s.seats[0];
    expect(d.falls).toBe(0);
    expect(d.mode).toBe(0);
    expect(d.z).toBe(0);
    expect(d.x).toBe(LANE_X[0]);
    expect(JSON.stringify(s).length).toBeLessThan(MAX_STATE_BYTES);
  });

  it('a fallen seat gets up at its last waypost, in its lane', () => {
    const rng = rngFrom(9);
    const s: DashState = def.init(seats, rng);
    const d = s.seats[1];
    d.z = -12;
    d.post = -10;
    d.mode = 2;
    d.mt = 0;
    d.falls = 1;
    for (let i = 0; i < 300; i++) def.step(s, [null, null, null, null], 1 / 60, rng);
    expect(d.mode).toBe(0);
    expect(d.z).toBe(-10);
    expect(d.x).toBe(LANE_X[1]);
    expect(d.falls).toBe(1);
  });

  it('finishing seats rank ahead of the rest, by time', () => {
    const s: DashState = {
      t: 40,
      seats: [0, 1, 2, 3].map((i) => ({
        x: LANE_X[i], z: i === 3 ? -20 : -40, f: Math.PI, vx: 0, vz: 0, p: 0, q: 0, pv: 0, qv: 0,
        mode: i === 3 ? 0 : 3, mt: 0, post: 0, fin: i === 3 ? -1 : 30 + i, falls: 0,
      })),
    };
    expect(def.result(s, true)).toEqual([0, 1, 2, 3]);
  });
});
