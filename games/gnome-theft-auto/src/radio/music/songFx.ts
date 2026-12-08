// Per-song effect inserts (SongSpec.fx): tape, chorus, phaser, tremolo, sweep, ping-pong, bass drive, crush, drum
// room, width and a lead doubler. build.ts puts each insert between a voice (or bus) and the rest of the Subsoil mix:
//   chord voice -> chord.input .. chord.output -> the chord route (high-pass, bus lowpass, reverb/echo sends)
//   lead voice  -> lead.input  .. lead.output  -> the lead route (and leadSend, when set, gets lead.output too)
//   bass voice  -> bass.input  .. bass.output  -> the bass gain
//   drum gain   -> drums.input .. drums.output -> the drum compressor
//   mix         -> master.input .. master.output -> the master lowpass
// An insert with nothing to do is a single unity Gain (input === output), so a song with no fx sounds as before.
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';
import type { SongFx } from './spec';

export interface Insert {
  readonly input: ToneNS.InputNode;
  readonly output: ToneNS.ToneAudioNode;
}

export interface SongInserts {
  readonly chord: Insert;
  readonly lead: Insert;
  readonly bass: Insert;
  readonly drums: Insert;
  readonly master: Insert;
  /** A send target fed from lead.output (the ping-pong delay), or null. Its return goes to master.input itself. */
  readonly leadSend: ToneNS.InputNode | null;
}

/** A pass-through insert: one unity gain. */
export function thru(T: Tone, keep: Keep): Insert {
  const g = keep(new T.Gain(1));
  return { input: g, output: g };
}

/** Builds the inserts for one song. `bpm` is the song's tempo (for synced rates); never throws. */
export function makeSongInserts(T: Tone, keep: Keep, fx: SongFx | undefined, bpm: number): SongInserts {
  void fx; void bpm; // stub: filled in by the song-fx issue
  return { chord: thru(T, keep), lead: thru(T, keep), bass: thru(T, keep), drums: thru(T, keep), master: thru(T, keep), leadSend: null };
}
