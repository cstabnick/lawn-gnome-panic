// Reads a SongSpec into a TrackProfile (tempo, meter, Camelot key, energy in and out, intro length) and plans the
// transition between two songs. Pure: no Tone, no DOM, no timers (profile.test.ts).
import type { SongSpec } from '../music/spec';
import { compose, titleSeed } from '../music/compose';
import type { PlanOpts, TrackProfile, Transition } from './types';

const MAJOR_MODES = new Set(['ionian', 'lydian', 'mixolydian']);
const profileCache = new Map<string, TrackProfile>();

/** Camelot number (1..12) of a key: C major = 8B, G major = 9B, A minor = 8A, E minor = 9A. */
function camelotNum(pc: number): number {
  return ((((pc * 7) % 12) + 7) % 12) + 1;
}

export function profileSong(spec: SongSpec): TrackProfile {
  const cached = profileCache.get(spec.title);
  if (cached) return cached;
  const bars = spec.form.length * 4;
  const barSeconds = (60 / spec.bpm) * spec.meter;
  const major = MAJOR_MODES.has(spec.mode);
  // Minor-ish modes are named by their relative major: the tonic plus a minor third.
  const pc = major ? spec.tonic % 12 : (spec.tonic + 3) % 12;
  const energy = compose(spec, titleSeed(spec.title)).energy;
  const firstLoud = energy.findIndex((e) => e >= 0.45);
  const profile: TrackProfile = {
    title: spec.title,
    bpm: spec.bpm,
    meter: spec.meter,
    key: { num: camelotNum(pc), letter: major ? 'B' : 'A' },
    energyIn: spec.form[0]?.e ?? 0.3,
    energyOut: spec.form[spec.form.length - 1]?.e ?? 0.3,
    drums: spec.kit !== 'none',
    introBars: firstLoud === -1 ? bars : firstLoud,
    bars,
    barSeconds,
  };
  profileCache.set(spec.title, profile);
  return profile;
}

/** Steps between two keys on the Camelot wheel (0 = same key, 1 = a neighbour or the relative major/minor). */
export function keyDistance(a: TrackProfile['key'], b: TrackProfile['key']): number {
  const n = Math.abs(a.num - b.num);
  const d = Math.min(n, 12 - n);
  return a.letter === b.letter ? d : d + 1;
}

const range = (rng: () => number, lo: number, hi: number): number => lo + (hi - lo) * rng();

function echo(rng: () => number, lo: number, hi: number, accent: Transition['accent']): Transition {
  return { kind: 'echoOut', bars: 2, align: 'bar', throw: range(rng, lo, hi), accent };
}

export function planTransition(a: TrackProfile, b: TrackProfile, rng: () => number, opts: PlanOpts = {}): Transition {
  // 1. After a talk break: hand over quickly.
  if (opts.afterTalk) {
    return { kind: 'dropIn', bars: 1, align: 'bar', throw: 0, accent: b.drums && b.energyIn >= 0.45 ? 'crash' : 'none' };
  }
  const bothDrums = a.drums && b.drums;
  // 2. Different meters: an echo throw hides the change (or a crossfade where a drumless song makes it easy).
  if (a.meter !== b.meter) {
    if (bothDrums || rng() < 0.6) return echo(rng, 0.5, 0.7, 'none');
    return { kind: 'crossfade', bars: 4, align: 'bar', throw: 0, accent: 'none' };
  }
  const r = Math.abs(a.bpm - b.bpm) / a.bpm;
  const k = keyDistance(a.key, b.key);
  // 3. Same tempo and close key, both with drums: lock the tempo, or swap filters.
  if (bothDrums && r <= 0.06 && k <= 1) {
    if (rng() < 0.7) {
      return { kind: 'beatmatch', bars: 8, align: 'phrase', throw: 0, accent: rng() < 0.3 ? 'sweep' : 'none' };
    }
    return { kind: 'filterSwap', bars: 4, align: 'phrase', throw: 0.3, accent: 'none' };
  }
  // 4. Close tempo and key, both with drums: filter swap.
  if (bothDrums && r <= 0.08 && k <= 2) {
    return { kind: 'filterSwap', bars: 4, align: 'phrase', throw: range(rng, 0.35, 0.55), accent: 'none' };
  }
  // 5. High energy into a drum song: a hard cut on the phrase line.
  if (a.energyOut >= 0.6 && b.energyIn >= 0.45 && b.drums) {
    return { kind: 'cut', bars: 0, align: 'phrase', throw: 0, accent: rng() < 0.5 ? 'crash' : 'riser' };
  }
  // 6. A drumless song and similar tempo: a soft crossfade.
  if ((!a.drums || !b.drums) && r <= 0.12) {
    return { kind: 'crossfade', bars: a.drums || b.drums ? 2 : 4, align: 'bar', throw: 0, accent: 'none' };
  }
  // 7. Anything else: an echo throw.
  return echo(rng, 0.45, 0.65, b.drums ? 'crash' : 'none');
}

/**
 * Seconds before the outgoing segment ends at which player.ts should call deck.queue, so the blend finishes about when
 * the broadcast moves on: the blend length plus the worst-case wait for the alignment line, at the outgoing tempo.
 */
export function leadSeconds(a: TrackProfile, t: Transition): number {
  return (t.bars + (t.align === 'phrase' ? 4 : 1)) * a.barSeconds;
}
