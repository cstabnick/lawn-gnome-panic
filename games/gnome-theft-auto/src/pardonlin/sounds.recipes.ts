// Pardonlin's synthesized sounds (E30): no audio files. Each id is a procedural recipe on the world sound bus
// (sound/bus.ts registerSound), played positionally by sound.ts. Peaks never go above PEAK_MAX.
import { hasSound, registerSound } from '../sound/bus';
import { burst, tone, voiced } from '../sound/synth';
import type { Recipe, SoundInfo } from '../sound/ids';

export const PL_SOUND_IDS = [
  'pl-bell',
  'pl-accordion',
  'pl-cup-clink',
  'pl-coo',
  'pl-boules-clack',
  'pl-shop-bell',
  'pl-murmur',
  'pl-haggle',
  'pl-stall-bell',
  'pl-cello',
  'pl-shears',
  'pl-fountain',
  'pl-watering',
  'pl-radio',
  'pl-rigging',
  'pl-gull',
  'pl-bike-bell',
] as const;

export type PlSoundId = (typeof PL_SOUND_IDS)[number];

const PEAK_MAX = 0.25;

/** Per-play pitch variation of about +-6%. */
function pitch(info: SoundInfo): number {
  return 1 + (info.rand - 0.5) * 0.12;
}

/** Peak: calm 0.75x, strong 1.25x of the base, never above PEAK_MAX. */
function lvl(info: SoundInfo, peak: number): number {
  return Math.min(PEAK_MAX, peak * (0.75 + 0.5 * info.param));
}

const RECIPES: Record<PlSoundId, Recipe> = {
  'pl-bell': (c, out, t, info) => {
    // A deep church bell: inharmonic partials with long decays, and a small strike click.
    const p = pitch(info);
    const base = 196 * p;
    const partials: [number, number, number][] = [
      [0.5, 0.1, 3.6],
      [1, 0.2, 3.8],
      [1.19, 0.07, 2.6],
      [1.5, 0.09, 3.0],
      [2, 0.1, 2.6],
      [2.76, 0.06, 1.8],
      [5.4, 0.03, 1.0],
    ];
    for (const [ratio, peak, dur] of partials) tone(c, out, 'sine', t, dur, base * ratio, base * ratio, lvl(info, peak));
    burst(c, out, t, 0.02, 'highpass', 3000, 3000, lvl(info, 0.05), 1, 0.002);
    return 3.8;
  },

  'pl-accordion': (c, out, t, info) => {
    // A wheezy reed phrase in a minor waltz figure: detuned saw and square notes, with a slow bellows swell.
    const p = pitch(info);
    const notes: [number, number, number][] = [
      [220, 0, 0.45], // A3
      [261.6, 0.4, 0.4], // C4
      [329.6, 0.8, 0.4], // E4
      [440, 1.2, 0.5], // A4
      [392, 1.8, 0.8], // G4
    ];
    for (const [f, at, dur] of notes) {
      const freq = f * p;
      voiced(c, out, 'sawtooth', t + at, dur, freq, freq, lvl(info, 0.06), 5.5, 0.01, 1800, 0.04);
      voiced(c, out, 'square', t + at, dur, freq * 1.005, freq * 1.005, lvl(info, 0.035), 5.5, 0.01, 1400, 0.04);
    }
    // Bellows breath under the phrase.
    burst(c, out, t, 2.6, 'bandpass', 500 * p, 700 * p, lvl(info, 0.03), 0.7, 0.6);
    return 2.6;
  },

  'pl-cup-clink': (c, out, t, info) => {
    // A porcelain tink: a bright sine with a short ring and a sharp tick.
    const p = pitch(info);
    tone(c, out, 'sine', t, 0.25, 2800 * p, 2750 * p, lvl(info, 0.12));
    tone(c, out, 'sine', t + 0.02, 0.18, 3900 * p, 3850 * p, lvl(info, 0.08));
    burst(c, out, t, 0.03, 'highpass', 4000 * p, 4000 * p, lvl(info, 0.05), 1, 0.001);
    return 0.3;
  },

  'pl-coo': (c, out, t, info) => {
    // A pigeon coo: two soft low warbled notes falling in pitch.
    const p = pitch(info);
    voiced(c, out, 'sine', t, 0.7, 320 * p, 260 * p, lvl(info, 0.12), 7, 0.04, 900, 0.1);
    voiced(c, out, 'sine', t + 0.8, 0.6, 300 * p, 240 * p, lvl(info, 0.1), 7, 0.04, 900, 0.1);
    return 1.4;
  },

  'pl-boules-clack': (c, out, t, info) => {
    // A metal knock: a falling triangle tick and a hard click.
    const p = pitch(info);
    tone(c, out, 'triangle', t, 0.08, 1800 * p, 1200 * p, lvl(info, 0.18));
    burst(c, out, t, 0.02, 'highpass', 3000 * p, 3000 * p, lvl(info, 0.12), 1, 0.001);
    return 0.1;
  },

  'pl-shop-bell': (c, out, t, info) => {
    // A little door bell: a ting-a-ling of two bright sines.
    const p = pitch(info);
    tone(c, out, 'sine', t, 0.6, 2100 * p, 2080 * p, lvl(info, 0.12));
    tone(c, out, 'sine', t + 0.12, 0.5, 2800 * p, 2780 * p, lvl(info, 0.1));
    return 0.7;
  },

  'pl-murmur': (c, out, t, info) => {
    // A short burst of café chatter: band-limited noise with syllable-like amplitude bumps.
    const p = pitch(info);
    const syllables = 5;
    for (let k = 0; k < syllables; k++) {
      burst(c, out, t + k * 0.2, 0.16, 'bandpass', 500 * p, 1200 * p, lvl(info, 0.06), 2, 0.03);
    }
    return (syllables - 1) * 0.2 + 0.16;
  },

  'pl-haggle': (c, out, t, info) => {
    // Two voices bargaining: lower and higher syllable bursts that answer each other, getting quicker.
    const p = pitch(info);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const hi = k % 2 === 1;
      burst(c, out, t + k * 0.17, 0.12, 'bandpass', (hi ? 1100 : 600) * p, (hi ? 1500 : 800) * p, lvl(info, 0.06), 2.5, 0.02);
    }
    return n * 0.17;
  },

  'pl-stall-bell': (c, out, t, info) => {
    // A stallholder's hand bell: a handful of bright rapid dings.
    const p = pitch(info);
    for (let k = 0; k < 4; k++) {
      tone(c, out, 'sine', t + k * 0.11, 0.35, 2400 * p, 2380 * p, lvl(info, 0.1));
      tone(c, out, 'sine', t + k * 0.11, 0.25, 3600 * p, 3560 * p, lvl(info, 0.05));
    }
    return 0.8;
  },

  'pl-cello': (c, out, t, info) => {
    // A cello practised badly: the same four notes, one of them sliding wrong somewhere new each time.
    const p = pitch(info);
    const notes = [130.8, 164.8, 196, 164.8];
    const wrong = Math.min(3, Math.floor(info.rand * 4));
    notes.forEach((f, k) => {
      const off = k === wrong ? (info.rand < 0.5 ? 0.9 : 1.1) : 1;
      const f0 = f * p * off;
      voiced(c, out, 'sawtooth', t + k * 0.6, 0.7, f0, k === wrong ? f * p : f0, lvl(info, 0.07), 5, 0.012, 900, 0.08);
    });
    burst(c, out, t, 2.4, 'bandpass', 900 * p, 900 * p, lvl(info, 0.01), 0.8, 0.5);
    return 2.4;
  },

  'pl-shears': (c, out, t, info) => {
    // Snip-snip: two short noise clicks with a tiny metal ring.
    const p = pitch(info);
    for (let k = 0; k < 2; k++) {
      burst(c, out, t + k * 0.16, 0.03, 'highpass', 4500 * p, 4500 * p, lvl(info, 0.14), 1, 0.001);
      tone(c, out, 'triangle', t + k * 0.16, 0.05, 2600 * p, 2200 * p, lvl(info, 0.05));
    }
    return 0.25;
  },

  'pl-fountain': (c, out, t, info) => {
    // A trickle: a soft wash of high noise with a few water drops.
    const p = pitch(info);
    burst(c, out, t, 1.6, 'bandpass', 3200 * p, 2600 * p, lvl(info, 0.035), 0.6, 0.3);
    for (let k = 0; k < 5; k++) {
      const at = k * 0.3 + info.rand * 0.1;
      tone(c, out, 'sine', t + at, 0.07, (1500 + k * 170) * p, (2300 + k * 120) * p, lvl(info, 0.03));
    }
    return 1.6;
  },

  'pl-watering': (c, out, t, info) => {
    // A watering can pour: a longer soft hiss with a gurgle on top.
    const p = pitch(info);
    burst(c, out, t, 2.0, 'bandpass', 2400 * p, 1800 * p, lvl(info, 0.05), 0.7, 0.4);
    voiced(c, out, 'sine', t + 0.2, 1.6, 420 * p, 520 * p, lvl(info, 0.012), 9, 0.3, 800, 0.2);
    return 2.0;
  },

  'pl-radio': (c, out, t, info) => {
    // A tinny allotment radio: four thin square notes through a narrow band, with static.
    const p = pitch(info);
    const notes = [392, 440, 349.2, 392];
    notes.forEach((f, k) => voiced(c, out, 'square', t + k * 0.3, 0.28, f * p, f * p, lvl(info, 0.04), 0, 0, 2200, 0.02));
    burst(c, out, t, 1.2, 'bandpass', 2500 * p, 2500 * p, lvl(info, 0.012), 1.5, 0.1);
    return 1.2;
  },

  'pl-rigging': (c, out, t, info) => {
    // Rigging against a mast: a few hollow metallic clinks at uneven gaps.
    const p = pitch(info);
    const at = [0, 0.33, 0.52, 1.1];
    at.forEach((a, k) => {
      const f = (1500 + (k % 2) * 450) * p;
      tone(c, out, 'sine', t + a, 0.16, f, f * 0.97, lvl(info, 0.07));
      burst(c, out, t + a, 0.015, 'highpass', 4000, 4000, lvl(info, 0.03), 1, 0.001);
    });
    return 1.3;
  },

  'pl-gull': (c, out, t, info) => {
    // A gull: a falling squawk, twice, the second shorter.
    const p = pitch(info);
    voiced(c, out, 'sawtooth', t, 0.4, 1900 * p, 900 * p, lvl(info, 0.05), 25, 0.2, 3000, 0.03);
    voiced(c, out, 'sawtooth', t + 0.5, 0.3, 1700 * p, 800 * p, lvl(info, 0.04), 25, 0.2, 3000, 0.03);
    return 0.8;
  },

  'pl-bike-bell': (c, out, t, info) => {
    // A bicycle bell: ring-ring, two bright metallic pings.
    const p = pitch(info);
    for (let k = 0; k < 2; k++) {
      tone(c, out, 'sine', t + k * 0.17, 0.5, 3000 * p, 2980 * p, lvl(info, 0.1));
      tone(c, out, 'sine', t + k * 0.17, 0.35, 4650 * p, 4620 * p, lvl(info, 0.05));
    }
    return 0.7;
  },
};

let registered = false;

/** Register every Pardonlin sound once (later calls do nothing). Must not touch AudioContext at import time. */
export function registerPardonlinSounds(): void {
  if (registered) return;
  registered = true;
  for (const id of PL_SOUND_IDS) if (!hasSound(id)) registerSound(id, RECIPES[id]);
}
