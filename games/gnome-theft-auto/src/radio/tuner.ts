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
  if (!Number.isFinite(health)) return 0;
  if (health >= DETUNE_START) return 0;
  if (health <= DETUNE_FULL) return 1;
  const t = (DETUNE_START - health) / (DETUNE_START - DETUNE_FULL);
  return t * t * (3 - 2 * t);
}

export interface Tuner {
  /** Connect the song here (a Volume, so it can stand in for playSong's `out`). */
  readonly input: ToneNS.Volume;
  /** Move to `damage` 0..1 over `rampS` seconds (default 0.5). Never throws. */
  set(damage: number, rampS?: number): void;
}

export function createTuner(T: Tone, keep: Keep, out: ToneNS.Volume): Tuner {
  const input = keep(new T.Volume(0));
  // Pitch: wow and flutter, then a slow drift off the station.
  const vib = keep(new T.Vibrato({ frequency: 0.5, depth: 0.04, wet: 0 }));
  const drift = keep(new T.Vibrato({ frequency: 0.13, depth: 0, wet: 1 }));
  // AM band.
  const hp = keep(new T.Filter({ frequency: 20, type: 'highpass', Q: 0.9 }));
  const lp = keep(new T.Filter({ frequency: 20000, type: 'lowpass', Q: 0.9 }));
  const dist = keep(new T.Distortion(0.25));
  dist.wet.value = 0;
  // Signal dropouts.
  const fade = keep(new T.Gain(1));
  // Noise side chain (summed with the music into `out`).
  const noiseBus = keep(new T.Gain(1)).connect(out);
  const noise = keep(new T.Noise('pink'));
  const bp = keep(new T.Filter({ frequency: 2500, type: 'bandpass', Q: 0.8 }));
  const crackle = keep(new T.Gain(0));
  const hiss = keep(new T.Gain(0));
  const whistle = keep(new T.Oscillator(3000, 'sine'));
  const whistleLfo = keep(new T.LFO({ frequency: 0.07, min: 2700, max: 3300 }));
  const whistleGain = keep(new T.Gain(0));
  try {
    input.chain(vib, drift, hp, lp, dist, fade, out);
    noise.connect(bp);
    bp.connect(crackle);
    bp.connect(hiss);
    crackle.connect(noiseBus);
    hiss.connect(noiseBus);
    whistleLfo.connect(whistle.frequency);
    whistle.connect(whistleGain);
    whistleGain.connect(noiseBus);
  } catch { try { input.connect(out); } catch { /* ignore */ } }

  let damage = 0;
  let active = false;
  let nextFade = 0;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;

  const crackleLoop = keep(new T.Loop((time: number) => {
    try {
      if (Math.random() < 0.15 + 0.5 * damage) {
        const dur = 0.01 + Math.random() * 0.03;
        const g = crackle.gain;
        g.cancelScheduledValues(time);
        g.setValueAtTime((0.2 + Math.random() * 0.8) * damage * 0.12, time);
        g.setValueAtTime(0, time + dur);
      }
    } catch { /* ignore */ }
  }, '32n'));
  const fadeLoop = keep(new T.Loop((time: number) => {
    try {
      const now = T.now();
      if (damage <= 0.5) { nextFade = now + 3 + Math.random() * 5; return; }
      if (now < nextFade) return;
      const dur = 0.2 + Math.random() * 0.6;
      const low = 1 - 0.7 * damage;
      const g = fade.gain;
      g.cancelScheduledValues(time);
      g.setValueAtTime(g.value, time);
      g.linearRampToValueAtTime(low, time + dur * 0.3);
      g.linearRampToValueAtTime(1, time + dur);
      nextFade = now + dur + 3 + Math.random() * 5;
    } catch { /* ignore */ }
  }, '4n'));

  function startSources(): void {
    if (active) return;
    active = true;
    try { noise.start(); whistle.start(); whistleLfo.start(); crackleLoop.start(); fadeLoop.start(); } catch { /* ignore */ }
  }
  function stopSources(): void {
    if (!active) return;
    active = false;
    try { crackleLoop.stop(); fadeLoop.stop(); noise.stop(); whistle.stop(); whistleLfo.stop(); } catch { /* ignore */ }
    try { fade.gain.cancelScheduledValues(0); fade.gain.value = 1; crackle.gain.value = 0; } catch { /* ignore */ }
  }

  return {
    input,
    set(d: number, rampS = 0.5) {
      try {
        const v = Math.min(1, Math.max(0, Number.isFinite(d) ? d : 0));
        if (v === damage) return;
        damage = v;
        if (stopTimer !== undefined) { clearTimeout(stopTimer); stopTimer = undefined; }
        if (v > 0.01) startSources();
        const r = Math.max(0, rampS);
        vib.frequency.rampTo(0.5 + 5 * v, r);
        vib.depth.rampTo(0.04 + 0.35 * v, r);
        vib.wet.rampTo(Math.min(1, v * 2), r);
        drift.depth.rampTo(0.25 * v, r);
        hp.frequency.rampTo(20 + 430 * v, r);
        lp.frequency.rampTo(20000 * (2600 / 20000) ** v, r);
        dist.wet.rampTo(0.35 * v, r);
        hiss.gain.rampTo(v * 0.02, r);
        whistleGain.gain.rampTo(v > 0.55 ? (v - 0.55) * 0.02 : 0, r);
        if (v === 0) stopTimer = setTimeout(() => { stopTimer = undefined; if (damage === 0) stopSources(); }, r * 1000 + 100);
      } catch { /* ignore */ }
    },
  };
}
