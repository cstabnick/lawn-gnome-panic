// The auto-DJ's shared shapes. profile.ts reads a SongSpec into a TrackProfile and plans a Transition between two
// songs (pure, tested); deck.ts plays songs back to back on one Tone transport and runs the transitions; player.ts
// decides when to queue the next song from the broadcast clock.
import type { SongSpec } from '../music/spec';

/**
 * How one song hands over to the next.
 * - cut: a hard cut on the outgoing song's bar line, the incoming song starts on its downbeat (high energy into high energy).
 * - crossfade: an equal-power fade over `bars` (ambient, drumless, or soft songs).
 * - beatmatch: both play locked to one tempo that glides from the old to the new bpm over `bars`; the incoming highs and
 *   drums come in first, the basses swap in one bar at the midpoint, the outgoing mids and highs leave last.
 * - filterSwap: the outgoing song is high-passed away while the incoming one opens up through a lowpass; bass swap at
 *   the midpoint.
 * - echoOut: the outgoing song is thrown into a long feedback echo (and reverb) and its dry signal stops on a bar line;
 *   the incoming song starts on the next downbeat under the echo tail. Works between any two songs (different meters, tempos).
 * - dropIn: after the DJ has talked: the incoming song starts on the next bar, the outgoing bed fades out over one bar.
 */
export type TransitionKind = 'cut' | 'crossfade' | 'beatmatch' | 'filterSwap' | 'echoOut' | 'dropIn';

export interface TrackProfile {
  readonly title: string;
  readonly bpm: number;
  readonly meter: 3 | 4;
  /** Camelot wheel key: num 1..12, letter 'A' (minor modes) or 'B' (major modes). */
  readonly key: { readonly num: number; readonly letter: 'A' | 'B' };
  /** The energy (0..1) of the song's first part and of its last part (SongSpec.form[i].e). */
  readonly energyIn: number;
  readonly energyOut: number;
  /** The song has a drum kit (kit !== 'none'). */
  readonly drums: boolean;
  /** Bars at the start before the composed energy first reaches 0.45: an intro to mix over. */
  readonly introBars: number;
  /** Total bars in one loop of the song (form.length * 4). */
  readonly bars: number;
  /** Seconds per bar at the song's own tempo. */
  readonly barSeconds: number;
}

export interface Transition {
  readonly kind: TransitionKind;
  /** Length of the blend in bars (0 for a cut). */
  readonly bars: number;
  /** Where the blend starts: on the next bar line, or the next 4-bar phrase line of the outgoing song. */
  readonly align: 'bar' | 'phrase';
  /** 0..1: how hard the echo/reverb throw is (echoOut, filterSwap); 0 elsewhere. */
  readonly throw: number;
  /** An accent at the switch: a crash on the incoming downbeat, a noise riser into it, or a filtered sweep. */
  readonly accent: 'none' | 'crash' | 'riser' | 'sweep';
}

export interface PlanOpts {
  /** The outgoing song has been playing (muffled) under a talk break: hand over quickly (always dropIn). */
  readonly afterTalk?: boolean;
}

/** One live auto-DJ deck: songs back to back on one Tone transport. */
export interface Deck {
  /** The song on now (the incoming one once its transition has started). */
  readonly current: SongSpec;
  /** True from queue() until the outgoing song is gone. */
  readonly mixing: boolean;
  /**
   * Queue `next` with transition `tr`. The blend starts on the outgoing song's next bar (or phrase, `tr.align`) line.
   * Ignored (returns -1) while already mixing. Returns the seconds from now until the blend starts.
   */
  queue(next: SongSpec, tr: Transition): number;
}

export interface DeckOpts {
  /** Where the broadcast is in the first song, seconds (playSong starts the transport here). */
  readonly offsetSeconds?: number;
  /** Called when a queued transition starts, with the incoming song and the transition kind. */
  readonly onSwitch?: (next: SongSpec, kind: TransitionKind) => void;
}
