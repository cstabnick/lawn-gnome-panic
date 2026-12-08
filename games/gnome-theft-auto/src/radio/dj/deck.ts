// The auto-DJ deck: plays Turfton FM songs back to back on the one Tone transport, with the transitions profile.ts
// plans (cut, crossfade, beatmatch, filterSwap, echoOut, dropIn). Each song is its own channel from build.ts
// (createSongChannel), scheduled in transport ticks so a tempo glide carries both songs together, and disposed once
// it is out.
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';
import { buildRadioSong } from '../music/build';
import type { SongSpec } from '../music/spec';
import type { Deck, DeckOpts, Transition } from './types';

export function buildRadioDeck(T: Tone, keep: Keep, out: ToneNS.Volume, first: SongSpec, opts: DeckOpts = {}): Deck {
  // stub: plays the first song only, as before
  buildRadioSong(T, keep, out, first, { offsetSeconds: opts.offsetSeconds });
  return {
    get current() { return first; },
    get mixing() { return false; },
    queue(next: SongSpec, tr: Transition) { void next; void tr; return -1; },
  };
}
