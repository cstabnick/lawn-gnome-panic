// Reads a SongSpec into a TrackProfile (tempo, meter, Camelot key, energy in and out, intro length) and plans the
// transition between two songs. Pure: no Tone, no DOM, no timers (profile.test.ts).
import type { SongSpec } from '../music/spec';
import type { PlanOpts, TrackProfile, Transition } from './types';

export function profileSong(spec: SongSpec): TrackProfile {
  const barSeconds = (60 / spec.bpm) * spec.meter;
  return {
    title: spec.title, bpm: spec.bpm, meter: spec.meter, key: { num: 1, letter: 'B' },
    energyIn: spec.form[0]?.e ?? 0.3, energyOut: spec.form[spec.form.length - 1]?.e ?? 0.3,
    drums: spec.kit !== 'none', introBars: 4, bars: spec.form.length * 4, barSeconds,
  };
}

/** Steps between two keys on the Camelot wheel (0 = same key, 1 = a neighbour or the relative major/minor). */
export function keyDistance(a: TrackProfile['key'], b: TrackProfile['key']): number {
  void a; void b;
  return 0;
}

export function planTransition(a: TrackProfile, b: TrackProfile, rng: () => number, opts: PlanOpts = {}): Transition {
  void a; void b; void rng; void opts;
  return { kind: 'echoOut', bars: 2, align: 'bar', throw: 0.5, accent: 'none' };
}

/**
 * Seconds before the outgoing segment ends at which player.ts should call deck.queue, so the blend finishes about when
 * the broadcast moves on: the blend length plus the worst-case wait for the alignment line, at the outgoing tempo.
 */
export function leadSeconds(a: TrackProfile, t: Transition): number {
  return (t.bars + (t.align === 'phrase' ? 4 : 1)) * a.barSeconds;
}
