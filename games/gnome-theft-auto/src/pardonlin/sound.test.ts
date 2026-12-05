import { describe, expect, it } from 'vitest';
import { PL_SOUND_IDS } from './sounds.recipes';
import { GAIN, RANGE, SOUND_SPOTS, bellTolls } from './sound';

/** Phase of an in-game hour (06:00 is phase 0). */
const at = (h: number): number => (((h - 6) / 24) % 1 + 1) % 1;

describe('Pardonlin sound spots', () => {
  it('every spot is inside Pardonlin', () => {
    for (const s of SOUND_SPOTS) {
      expect(s.x, s.id).toBeGreaterThanOrEqual(-1800);
      expect(s.x, s.id).toBeLessThanOrEqual(-1398);
      expect(s.z, s.id).toBeGreaterThanOrEqual(-900);
      expect(s.z, s.id).toBeLessThanOrEqual(1100);
    }
  });

  it('every interval is ordered', () => {
    for (const s of SOUND_SPOTS) expect(s.every[0], s.id).toBeLessThanOrEqual(s.every[1]);
  });

  it('every kind has a range and a gain', () => {
    for (const s of SOUND_SPOTS) {
      expect(RANGE[s.kind], s.id).toBeGreaterThan(0);
      expect(GAIN[s.kind], s.id).toBeGreaterThan(0);
    }
  });

  it('the bell is at the church steeple', () => {
    const b = SOUND_SPOTS.find((s) => s.kind === 'bell');
    expect(b && [b.x, b.z]).toEqual([-1537, 335]);
  });

  it('every sound id is prefixed pl-', () => {
    for (const id of PL_SOUND_IDS) expect(id.startsWith('pl-')).toBe(true);
  });
});

describe('bellTolls', () => {
  it('one o clock: one toll and a late one', () => {
    expect(bellTolls(at(12.99), at(13.01))).toEqual({ tolls: 1, late: true });
  });
  it('noon: twelve tolls', () => {
    expect(bellTolls(at(11.99), at(12.01))).toEqual({ tolls: 12, late: true });
  });
  it('half past: one toll, not late', () => {
    expect(bellTolls(at(12.49), at(12.51))).toEqual({ tolls: 1, late: false });
  });
  it('night is quiet', () => {
    expect(bellTolls(at(1.99), at(2.01))).toBeNull();
    expect(bellTolls(at(21.49), at(21.51))).toBeNull();
    expect(bellTolls(at(23.99), at(0.01))).toBeNull();
  });
  it('seven in the morning rings', () => {
    expect(bellTolls(at(6.99), at(7.01))).toEqual({ tolls: 7, late: true });
  });
  it('the phase wrap (06:00, quiet) is handled', () => {
    expect(bellTolls(0.999, 0.001)).toBeNull();
  });
  it('no crossing is null', () => {
    expect(bellTolls(at(12.1), at(12.2))).toBeNull();
  });
  it('a jump of the clock does not ring', () => {
    expect(bellTolls(at(8), at(15))).toBeNull();
  });
});
