// UI sounds (D40): the Gnomlet's clay tok and tap tick, the call ring, Gnomey Bird. Short, dry, quiet, "a little too earnest".
import type { Recipe, RecipeTable, SoundInfo, UiSoundId } from '../ids';
import { burst, tone } from '../synth';

function pitch(info: SoundInfo, f: number, spread = 0.04): number {
  return f * (1 + (info.rand * 2 - 1) * spread);
}

/** A soft clay knock: a short sine drop. */
function tok(c: AudioContext, out: AudioNode, t: number, info: SoundInfo, f: number, peak: number): void {
  tone(c, out, 'sine', t, 0.07, pitch(info, f), pitch(info, f * 0.6), peak, 0.004);
}

const tabletOpen: Recipe = (c, out, t, info) => {
  tok(c, out, t, info, 330, 0.1);
  tone(c, out, 'sine', t + 0.05, 0.08, pitch(info, 520), pitch(info, 780), 0.04, 0.01);
  return 0.15;
};

const tabletClose: Recipe = (c, out, t, info) => {
  tok(c, out, t, info, 250, 0.09);
  return 0.09;
};

const tap: Recipe = (c, out, t, info) => {
  burst(c, out, t, 0.015, 'highpass', pitch(info, 3000), pitch(info, 3000), 0.04);
  tone(c, out, 'sine', t, 0.02, pitch(info, 900), pitch(info, 700), 0.02, 0.002);
  return 0.04;
};

const ring: Recipe = (c, out, t, info) => {
  // Two "burr-burr" pulses (a 90 Hz-ish buzz with a 28 Hz flutter) through a band-pass radio filter. 0.5 s.
  const radio = c.createBiquadFilter();
  radio.type = 'bandpass';
  radio.frequency.value = 1400;
  radio.Q.value = 1.2;
  radio.connect(out);
  for (const at of [0, 0.27]) {
    tone(c, radio, 'sawtooth', t + at, 0.22, pitch(info, 440), pitch(info, 420), 0.07, 0.01);
    tone(c, radio, 'square', t + at, 0.22, pitch(info, 466), pitch(info, 446), 0.03, 0.01);
    burst(c, radio, t + at, 0.22, 'bandpass', 1400, 1400, 0.03, 2, 0.01);
  }
  return 0.52;
};

const birdFlap: Recipe = (c, out, t, info) => {
  burst(c, out, t, 0.09, 'bandpass', pitch(info, 500, 0.1), pitch(info, 1100, 0.1), 0.06, 1, 0.03);
  return 0.1;
};

const birdPoint: Recipe = (c, out, t, info) => {
  tone(c, out, 'triangle', t, 0.07, pitch(info, 880), pitch(info, 880), 0.08, 0.004);
  tone(c, out, 'triangle', t + 0.07, 0.11, pitch(info, 1320), pitch(info, 1320), 0.08, 0.004);
  return 0.19;
};

const birdCrash: Recipe = (c, out, t, info) => {
  tone(c, out, 'sine', t, 0.18, pitch(info, 260), pitch(info, 90), 0.14, 0.003);
  burst(c, out, t, 0.03, 'lowpass', 1200, 600, 0.08);
  return 0.2;
};

export const UI_RECIPES: RecipeTable<UiSoundId> = {
  'ui-tablet-open': tabletOpen,
  'ui-tablet-close': tabletClose,
  'ui-tap': tap,
  'ui-ring': ring,
  'ui-bird-flap': birdFlap,
  'ui-bird-point': birdPoint,
  'ui-bird-crash': birdCrash,
};
