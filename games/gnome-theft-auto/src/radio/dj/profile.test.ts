// The auto-DJ planner: Camelot keys, the key wheel, every transition rule, determinism, and the real songs of each
// station (profile.ts, pure).
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '@lawn/music';
import { RADIO_SONGS } from '../music/songs';
import type { RadioStation, SongSpec } from '../music/spec';
import { keyDistance, leadSeconds, planTransition, profileSong } from './profile';
import type { TrackProfile, Transition, TransitionKind } from './types';

const KINDS: TransitionKind[] = ['cut', 'crossfade', 'beatmatch', 'filterSwap', 'echoOut', 'dropIn'];

/** A hand-made profile: 120 bpm, 4/4, drums, 8B, quiet ends, unless overridden. */
function prof(over: Partial<TrackProfile> = {}): TrackProfile {
  return {
    title: 't', bpm: 120, meter: 4, key: { num: 8, letter: 'B' }, energyIn: 0.3, energyOut: 0.3, drums: true,
    introBars: 4, bars: 32, barSeconds: 2, ...over,
  };
}

const rngSeq = (seed: number, n: number): Transition[] => {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => planTransition(prof(), prof({ title: 'u' }), rng));
};

const samplePlans = (a: TrackProfile, b: TrackProfile, n = 200): Transition[] => {
  const rng = mulberry32(7);
  return Array.from({ length: n }, () => planTransition(a, b, rng));
};

describe('profileSong (Camelot key)', () => {
  const base = RADIO_SONGS.beats[0];
  const keyOf = (tonic: number, mode: SongSpec['mode'], title: string) =>
    profileSong({ ...base, title, tonic, mode }).key;

  it('numbers the keys: C major 8B, G major 9B, A minor 8A, E minor 9A', () => {
    expect(keyOf(48, 'ionian', 'key-c-major')).toEqual({ num: 8, letter: 'B' });
    expect(keyOf(55, 'ionian', 'key-g-major')).toEqual({ num: 9, letter: 'B' });
    expect(keyOf(57, 'aeolian', 'key-a-minor')).toEqual({ num: 8, letter: 'A' });
    expect(keyOf(52, 'aeolian', 'key-e-minor')).toEqual({ num: 9, letter: 'A' });
  });

  it('reads a real song into a sane profile', () => {
    const p = profileSong(base);
    expect(p.bpm).toBe(base.bpm);
    expect(p.bars).toBe(base.form.length * 4);
    expect(p.barSeconds).toBeCloseTo((60 / base.bpm) * base.meter);
    expect(p.introBars).toBeGreaterThanOrEqual(0);
    expect(p.introBars).toBeLessThanOrEqual(p.bars);
    expect(p.drums).toBe(base.kit !== 'none');
    expect(profileSong(base)).toBe(p);
  });
});

describe('keyDistance', () => {
  it('is 0 for the same key, 1 for the relative major/minor, 1 for a neighbour, and grows with the wheel', () => {
    const k = (num: number, letter: 'A' | 'B') => ({ num, letter });
    expect(keyDistance(k(8, 'B'), k(8, 'B'))).toBe(0);
    expect(keyDistance(k(8, 'B'), k(8, 'A'))).toBe(1);
    expect(keyDistance(k(8, 'B'), k(9, 'B'))).toBe(1);
    expect(keyDistance(k(8, 'B'), k(9, 'A'))).toBe(2);
    expect(keyDistance(k(1, 'B'), k(12, 'B'))).toBe(1);
    expect(keyDistance(k(2, 'B'), k(8, 'B'))).toBe(6);
    expect(keyDistance(k(8, 'B'), k(2, 'A'))).toBe(7);
  });
});

describe('planTransition rules', () => {
  it('1: after a talk break, a dropIn (crash only into a loud drum song)', () => {
    const t = planTransition(prof(), prof({ energyIn: 0.5 }), mulberry32(1), { afterTalk: true });
    expect(t).toEqual({ kind: 'dropIn', bars: 1, align: 'bar', throw: 0, accent: 'crash' });
    const quiet = planTransition(prof(), prof({ energyIn: 0.2 }), mulberry32(1), { afterTalk: true });
    expect(quiet).toEqual({ kind: 'dropIn', bars: 1, align: 'bar', throw: 0, accent: 'none' });
    const drumless = planTransition(prof(), prof({ energyIn: 0.9, drums: false }), mulberry32(1), { afterTalk: true });
    expect(drumless.accent).toBe('none');
  });

  it('2: different meters, both drums: always an echoOut with a throw of 0.5..0.7', () => {
    const plans = samplePlans(prof(), prof({ meter: 3 }));
    for (const t of plans) {
      expect(t.kind).toBe('echoOut');
      expect(t.bars).toBe(2);
      expect(t.align).toBe('bar');
      expect(t.throw).toBeGreaterThanOrEqual(0.5);
      expect(t.throw).toBeLessThanOrEqual(0.7);
    }
  });

  it('2: different meters with a drumless song: about 60% echoOut, the rest a 4-bar crossfade', () => {
    const plans = samplePlans(prof(), prof({ meter: 3, drums: false }));
    const kinds = new Set(plans.map((t) => t.kind));
    expect(kinds).toEqual(new Set(['echoOut', 'crossfade']));
    const cf = plans.find((t) => t.kind === 'crossfade');
    expect(cf).toEqual({ kind: 'crossfade', bars: 4, align: 'bar', throw: 0, accent: 'none' });
  });

  it('3: same tempo and close key, both drums: beatmatch (8 bars, phrase) or filterSwap (4 bars, phrase)', () => {
    const plans = samplePlans(prof(), prof({ bpm: 124, key: { num: 9, letter: 'B' } }));
    expect(new Set(plans.map((t) => t.kind))).toEqual(new Set(['beatmatch', 'filterSwap']));
    for (const t of plans) {
      expect(t.align).toBe('phrase');
      if (t.kind === 'beatmatch') {
        expect(t.bars).toBe(8);
        expect(['none', 'sweep']).toContain(t.accent);
      } else {
        expect(t).toEqual({ kind: 'filterSwap', bars: 4, align: 'phrase', throw: 0.3, accent: 'none' });
      }
    }
    expect(new Set(plans.map((t) => t.accent))).toEqual(new Set(['none', 'sweep']));
  });

  it('4: close tempo (<= 8%) and key within 2, both drums: filterSwap with a throw of 0.35..0.55', () => {
    const t = planTransition(prof(), prof({ bpm: 115, key: { num: 10, letter: 'B' } }), mulberry32(3));
    expect(t.kind).toBe('filterSwap');
    expect(t.bars).toBe(4);
    expect(t.align).toBe('phrase');
    expect(t.throw).toBeGreaterThanOrEqual(0.35);
    expect(t.throw).toBeLessThanOrEqual(0.55);
  });

  it('5: loud outgoing into a loud drum song: a phrase-aligned cut, crash or riser', () => {
    const plans = samplePlans(prof({ energyOut: 0.7 }), prof({ bpm: 150, energyIn: 0.5, key: { num: 1, letter: 'A' } }));
    expect(new Set(plans.map((t) => t.kind))).toEqual(new Set(['cut']));
    expect(new Set(plans.map((t) => t.accent))).toEqual(new Set(['crash', 'riser']));
    expect(plans[0]).toMatchObject({ bars: 0, align: 'phrase', throw: 0 });
  });

  it('6: a drumless song at a similar tempo: a soft crossfade (4 bars if both drumless, else 2)', () => {
    const both = planTransition(prof({ drums: false }), prof({ drums: false, bpm: 126 }), mulberry32(4));
    expect(both).toEqual({ kind: 'crossfade', bars: 4, align: 'bar', throw: 0, accent: 'none' });
    const one = planTransition(prof({ drums: false }), prof({ bpm: 126 }), mulberry32(4));
    expect(one).toEqual({ kind: 'crossfade', bars: 2, align: 'bar', throw: 0, accent: 'none' });
  });

  it('7: anything else: an echoOut with a throw of 0.45..0.65 and a crash into a drum song', () => {
    const t = planTransition(prof(), prof({ bpm: 150, key: { num: 1, letter: 'A' } }), mulberry32(5));
    expect(t.kind).toBe('echoOut');
    expect(t.bars).toBe(2);
    expect(t.align).toBe('bar');
    expect(t.throw).toBeGreaterThanOrEqual(0.45);
    expect(t.throw).toBeLessThanOrEqual(0.65);
    expect(t.accent).toBe('crash');
    const drumless = planTransition(prof({ drums: false }), prof({ bpm: 150, drums: false, key: { num: 1, letter: 'A' } }), mulberry32(5));
    expect(drumless.accent).toBe('none');
  });

  it('leadSeconds covers the blend plus the wait for the alignment line', () => {
    const a = prof({ barSeconds: 2 });
    expect(leadSeconds(a, { kind: 'beatmatch', bars: 8, align: 'phrase', throw: 0, accent: 'none' })).toBe(24);
    expect(leadSeconds(a, { kind: 'echoOut', bars: 2, align: 'bar', throw: 0.5, accent: 'none' })).toBe(6);
  });
});

describe('planTransition determinism', () => {
  it('the same rng seed gives the same plan', () => {
    expect(rngSeq(42, 50)).toEqual(rngSeq(42, 50));
  });
});

describe('planTransition on the real songs', () => {
  const STATIONS: RadioStation[] = ['blade', 'fpr', 'beats', 'adagio'];

  for (const station of STATIONS) {
    it(`every pair on ${station} plans a valid transition`, () => {
      const songs = RADIO_SONGS[station].map((s) => profileSong(s));
      const rng = mulberry32(station.length * 1000 + 1);
      const kinds = new Set<TransitionKind>();
      for (let i = 0; i < songs.length; i++) {
        for (let j = 0; j < songs.length; j++) {
          if (i === j) continue;
          const t = planTransition(songs[i], songs[j], rng);
          expect(KINDS).toContain(t.kind);
          expect(Number.isInteger(t.bars)).toBe(true);
          expect(t.bars).toBeGreaterThanOrEqual(0);
          expect(t.throw).toBeGreaterThanOrEqual(0);
          expect(t.throw).toBeLessThanOrEqual(1);
          kinds.add(t.kind);
        }
      }
      if (station === 'beats') expect(kinds.size).toBeGreaterThanOrEqual(3);
    });
  }
});
