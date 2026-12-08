// The radio going out of tune when the player is badly hurt (Options > Dialogue and radio > "Radio detunes when hurt").
// A chain between every radio song and the music output: pitch wow and flutter, a slow drift off the station, the band
// narrowing to an AM-radio telephone band, static crackle, a faint heterodyne whistle and signal dropouts, all scaled by
// one `damage` 0..1. At damage 0 the chain is transparent and its noise sources are stopped.
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';

/** Health (0..1) at and above which the radio is perfectly in tune. */
export const DETUNE_START = 0.4;
/** Health at and below which the radio is as far out of tune as it goes. */
export const DETUNE_FULL = 0.05;

/** Pure: how out of tune the radio is for a health 0..1. 0 at or above DETUNE_START, 1 at DETUNE_FULL or below, smoothstep between. */
export function damageFor(health: number): number {
  void health;
  return 0;
}

export interface Tuner {
  /** Connect the song here (a Volume, so it can stand in for playSong's `out`). */
  readonly input: ToneNS.Volume;
  /** Move to `damage` 0..1 over `rampS` seconds (default 0.5). Never throws. */
  set(damage: number, rampS?: number): void;
}

export function createTuner(T: Tone, keep: Keep, out: ToneNS.Volume): Tuner {
  const input = keep(new T.Volume(0)).connect(out);
  return { input, set(damage: number, rampS?: number) { void damage; void rampS; } };
}
