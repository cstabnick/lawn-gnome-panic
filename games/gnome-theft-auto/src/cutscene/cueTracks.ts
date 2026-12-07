// Cue music track tables: the TrackSpec shape and every music track's notes, chords and drum patterns. Moved verbatim
// out of cueAudio.ts; cueAudio.ts plays them (scheduleStep, Layer).

import type { MusicTrack } from './script';

export interface TrackSpec {
  /** MIDI notes per chord. */
  chords: number[][];
  /** MIDI bass note per chord. */
  roots: number[];
  /** Seconds per grid step. */
  stepS: number;
  /** Grid steps per chord. */
  steps: number;
  /** Per step of a chord: semitones above the chord's bass note, null = rest. */
  bass: (number | null)[];
  /** Per step: semitones above the chord's root plus an octave, null = silent. Absent = no arpeggio. */
  arp?: (number | null)[];
  /** Odd steps late by this fraction of stepS (a swung feel). */
  swing?: number;
  level: number;
  pad: OscillatorType;
  cut: number;
  bassWave: OscillatorType;
  /** A tune over the chords: per chord, per step, a MIDI note or null. Played on leadWave (default 'triangle'). */
  lead?: (number | null)[][];
  leadWave?: OscillatorType;
  /** Lead note level (default 0.3). */
  leadPeak?: number;
  /** Drums per step of a chord: k kick, s snare, h hat, K kick + hat, S snare + hat, anything else rests. */
  drums?: string;
}

// ---- The story themes: one tune, Turfton's, and a theme per place / villain -------------------------------------------

const _ = null;
/** The Turfton main theme's chords (Dm7, Gm7, Bbmaj7, A7) and tune, one bar of sixteenths per chord. */
const TURFTON_CHORDS = [[57, 60, 62, 65], [55, 58, 62, 65], [57, 58, 62, 65], [55, 57, 61, 64]];
const TURFTON_ROOTS = [38, 43, 46, 45];
const TURFTON_TUNE: (number | null)[][] = [
  [74, _, _, 72, _, 74, _, _, 77, _, 76, _, 74, _, _, _],
  [70, _, _, 70, _, 72, _, 74, _, _, 72, _, 70, _, _, _],
  [69, _, _, 70, _, 72, _, _, 74, _, _, 72, _, 70, _, _],
  [69, _, _, _, 73, _, _, _, 76, _, _, _, 73, _, _, _],
];
const TURFTON_BASS = [0, _, _, 0, _, _, 12, _, 0, _, 10, _, 7, _, 5, _];

const STORY_TRACKS: Record<'turfton' | 'turfton-dusk' | 'finale' | 'villain' | 'fescue' | 'frost' | 'sandpit', TrackSpec> = {
  turfton: {
    chords: TURFTON_CHORDS, roots: TURFTON_ROOTS,
    stepS: 0.163, steps: 16, swing: 0.14,
    bass: TURFTON_BASS,
    lead: TURFTON_TUNE, leadWave: 'triangle',
    drums: 'K.h.S.hKK.hKS.h.',
    level: 0.15, pad: 'triangle', cut: 1300, bassWave: 'triangle',
  },
  'turfton-dusk': {
    chords: TURFTON_CHORDS, roots: TURFTON_ROOTS,
    stepS: 0.21, steps: 16,
    bass: [0, _, _, _, _, _, _, _, 7, _, _, _, _, _, _, _],
    lead: TURFTON_TUNE, leadWave: 'sine', leadPeak: 0.26,
    drums: '..h...h...h...h.',
    level: 0.13, pad: 'triangle', cut: 950, bassWave: 'sine',
  },
  finale: {
    chords: TURFTON_CHORDS, roots: TURFTON_ROOTS,
    stepS: 0.125, steps: 16,
    bass: [0, _, 0, _, 12, _, 0, _, 0, _, 10, _, 12, _, 7, _],
    lead: TURFTON_TUNE, leadWave: 'square', leadPeak: 0.16,
    drums: 'K.hhS.hhK.hKS.hS',
    level: 0.16, pad: 'sawtooth', cut: 1600, bassWave: 'sawtooth',
  },
  villain: {
    // Vesper: a slow minor organ under a chromatic drip, a heartbeat kick.
    chords: [[60, 63, 67], [56, 60, 63], [56, 60, 65], [55, 59, 62]],
    roots: [36, 32, 29, 31],
    stepS: 0.24, steps: 8,
    bass: [0, _, _, _, 0, _, _, _],
    lead: [
      [79, _, 78, _, 77, _, 76, _],
      [75, _, 74, _, 75, _, _, _],
      [72, _, 71, _, 72, _, 77, _],
      [74, _, _, _, 71, _, _, _],
    ],
    leadWave: 'square', leadPeak: 0.14,
    drums: 'k..k....',
    level: 0.14, pad: 'sawtooth', cut: 850, bassWave: 'sawtooth',
  },
  fescue: {
    // Mossy Wood folk: G major pentatonic on a soft flute, no drums.
    chords: [[55, 59, 62], [52, 55, 59], [52, 55, 60], [50, 54, 57]],
    roots: [43, 40, 36, 38],
    stepS: 0.27, steps: 8,
    bass: [0, _, _, _, 7, _, _, _],
    lead: [
      [74, _, 76, 79, _, 76, 74, _],
      [71, _, 74, _, 76, _, _, _],
      [72, _, 71, 72, 74, _, _, _],
      [69, _, 71, _, 74, _, _, _],
    ],
    leadWave: 'sine', leadPeak: 0.32,
    level: 0.13, pad: 'triangle', cut: 1000, bassWave: 'sine',
  },
  frost: {
    // Frostbite Fells: high bells over cold open chords.
    chords: [[64, 66, 71], [60, 64, 71], [57, 64, 67], [59, 64, 66]],
    roots: [40, 36, 33, 35],
    stepS: 0.3, steps: 8,
    bass: [0, _, _, _, _, _, _, _],
    lead: [
      [88, _, _, 83, _, _, 86, _],
      [84, _, _, 83, _, _, 79, _],
      [81, _, _, 83, _, _, 84, _],
      [83, _, _, _, 78, _, _, _],
    ],
    leadWave: 'sine', leadPeak: 0.2,
    level: 0.12, pad: 'sine', cut: 1400, bassWave: 'sine',
  },
  sandpit: {
    // Fort Sandpit: a snare march and a bugle.
    chords: [[58, 62, 65], [58, 63, 67], [57, 60, 65], [58, 62, 65]],
    roots: [34, 39, 41, 34],
    stepS: 0.14, steps: 16,
    bass: [0, _, _, _, 7, _, _, _, 0, _, _, _, 7, _, 5, _],
    lead: [
      [70, _, _, 74, 77, _, _, _, 77, _, 74, _, 70, _, _, _],
      [70, _, 75, _, 79, _, _, _, 79, _, 75, _, 70, _, _, _],
      [72, _, _, 77, 81, _, _, _, 79, _, 77, _, 72, _, _, _],
      [74, _, 72, _, 70, _, _, _, 65, _, _, _, 70, _, _, _],
    ],
    leadWave: 'square', leadPeak: 0.15,
    drums: 'K.ssS.ssK.ssSsSs',
    level: 0.15, pad: 'triangle', cut: 1500, bassWave: 'triangle',
  },
};

export const TRACKS: Record<MusicTrack, TrackSpec> = {
  tension: {
    chords: [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]],
    roots: [33, 29, 26, 28],
    stepS: 0.2, steps: 8,
    bass: Array(8).fill(0),
    level: 0.14, pad: 'sawtooth', cut: 1200, bassWave: 'sawtooth',
  },
  warm: {
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    roots: [36, 33, 29, 31],
    stepS: 0.5, steps: 4,
    bass: [0, null, 0, null],
    level: 0.13, pad: 'triangle', cut: 1200, bassWave: 'triangle',
  },
  heist: {
    chords: [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]],
    roots: [38, 34, 31, 33],
    stepS: 0.25, steps: 8,
    bass: [0, 2, 3, 5, 7, 5, 3, 2],
    arp: [0, null, 3, null, 7, null, 3, null],
    swing: 0.3,
    level: 0.15, pad: 'triangle', cut: 1200, bassWave: 'triangle',
  },
  sad: {
    chords: [[53, 57, 60], [50, 53, 57], [53, 57, 60], [50, 53, 57]],
    roots: [41, 38, 41, 38],
    stepS: 0.65, steps: 4,
    bass: [0, null, null, null],
    level: 0.13, pad: 'triangle', cut: 900, bassWave: 'sine',
  },
  triumph: {
    chords: [[60, 64, 67], [53, 57, 60], [55, 59, 62], [60, 64, 67]],
    roots: [36, 29, 31, 36],
    stepS: 0.25, steps: 8,
    bass: [0, null, null, null, null, null, null, null],
    arp: [0, 4, 7, 12, 7, 4, 7, 12],
    level: 0.16, pad: 'sawtooth', cut: 1400, bassWave: 'triangle',
  },
  mystery: {
    chords: [[52, 55, 59], [48, 52, 55], [52, 55, 59], [47, 50, 54]],
    roots: [40, 36, 40, 35],
    stepS: 0.5, steps: 4,
    bass: [0, null, null, null],
    arp: [6, null, null, null],
    level: 0.12, pad: 'triangle', cut: 1000, bassWave: 'sine',
  },
  chase: {
    chords: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]],
    roots: [40, 36, 43, 38],
    stepS: 0.0625, steps: 16,
    bass: Array(16).fill(0),
    level: 0.16, pad: 'sawtooth', cut: 1500, bassWave: 'sawtooth',
  },
  ...STORY_TRACKS,
};
