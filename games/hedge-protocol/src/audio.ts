// Procedural audio for Metal Gnome: synthesized music loops, one-shot sound effects, and the mutter voices.
// Everything is original and built from WebAudio oscillators and filtered noise. No audio files.
import { createVolumeStore } from '@arcade/volume';
import { createMutter } from '@lawn/mutter';
import type { VoiceSpec } from '@lawn/mutter';
import type { MusicName, SfxName } from './types';

export const volumeStore = createVolumeStore();

export interface Audio {
  /** Call from a user gesture. */
  unlock(): void;
  /** Crossfades to a music loop; null = silence. Same name again = no change. */
  music(name: MusicName | null): void;
  sfx(name: SfxName): void;
  /** Speaks a line; returns its duration in seconds. phone = radio filter. */
  say(text: string, voice: VoiceSpec, opts?: { phone?: boolean }): number;
  stopVoice(): void;
}

const FADE = 0.6;
const LOOKAHEAD = 0.1;
const TICK_MS = 25;

/** Context handed to every synth call: the AudioContext, the node to play into, and the start time. */
interface Ctx {
  ac: AudioContext;
  out: AudioNode;
  t: number;
}

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

// ---------------------------------------------------------------------------------------------------------------------
// Building blocks

interface ToneOpts {
  /** Start offset in seconds from the context time. */
  at?: number;
  /** Pitch glide target (exponential) over the tone. */
  to?: number;
  /** Slow swell in, hold, slow release: for pads. */
  pad?: boolean;
}

function tone(c: Ctx, type: OscillatorType, f: number, dur: number, vol: number, o: ToneOpts = {}): void {
  const s = c.t + (o.at ?? 0);
  const osc = c.ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f, s);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, s + dur);
  const g = c.ac.createGain();
  g.gain.setValueAtTime(0.0001, s);
  if (o.pad) {
    g.gain.exponentialRampToValueAtTime(vol, s + 0.6);
    g.gain.setValueAtTime(vol, s + dur - 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  } else {
    g.gain.exponentialRampToValueAtTime(vol, s + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  }
  osc.connect(g).connect(c.out);
  osc.start(s);
  osc.stop(s + dur + 0.05);
}

const noiseCache = new WeakMap<AudioContext, AudioBuffer>();

function noiseBuffer(ac: AudioContext): AudioBuffer {
  let buf = noiseCache.get(ac);
  if (!buf) {
    buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ac, buf);
  }
  return buf;
}

/** Filtered noise burst. Filter sweeps f0 -> f1 across the burst. */
function noise(
  c: Ctx,
  dur: number,
  vol: number,
  type: BiquadFilterType,
  f0: number,
  f1: number = f0,
  q = 1,
  at = 0,
): void {
  const s = c.t + at;
  const src = c.ac.createBufferSource();
  src.buffer = noiseBuffer(c.ac);
  const bq = c.ac.createBiquadFilter();
  bq.type = type;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(Math.max(20, f0), s);
  if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + dur);
  const g = c.ac.createGain();
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(vol, s + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  src.connect(bq).connect(g).connect(c.out);
  src.start(s, Math.random() * 0.5);
  src.stop(s + dur + 0.05);
}

function snare(c: Ctx, vol: number): void {
  noise(c, 0.14, vol, 'highpass', 1500);
  tone(c, 'triangle', 190, 0.1, vol * 0.8, { to: 120 });
}

function hat(c: Ctx, vol: number): void {
  noise(c, 0.03, vol, 'highpass', 7000);
}

function kick(c: Ctx, vol: number): void {
  tone(c, 'sine', 120, 0.2, vol, { to: 40 });
}

function driveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount);
  }
  return curve;
}

// ---------------------------------------------------------------------------------------------------------------------
// Music loops. Each step is a 16th note. `i` is the step inside the loop, `bar` the loop repeat count,
// `sd` the length of one step in seconds.

interface Loop {
  bpm: number;
  steps: number;
  /** Optional: build a shared node (e.g. a distortion stage) that the steps play into. */
  init?: (ac: AudioContext, bus: AudioNode) => AudioNode;
  step: (c: Ctx, i: number, bar: number, sd: number) => void;
}

/** Minor-key bass figure used by 'sneak' and 'evasion' (midi notes, 0 = rest). */
const PULSE_BASS = [33, 0, 33, 0, 33, 0, 36, 0, 33, 0, 33, 0, 31, 0, 28, 0];
const PULSE_MOTIF: Record<number, number> = { 4: 76, 7: 72, 12: 79, 14: 74 };

const LOOPS: Record<MusicName, Loop> = {
  sneak: {
    bpm: 96,
    steps: 16,
    step(c, i) {
      const b = PULSE_BASS[i];
      if (b) tone(c, 'triangle', hz(b), 0.16, 0.3);
      if (i % 2 === 1) hat(c, 0.05);
      const m = PULSE_MOTIF[i];
      if (m) tone(c, 'sine', hz(m), 0.3, 0.1);
    },
  },

  alert: {
    bpm: 150,
    steps: 16,
    step(c, i) {
      if (i % 2 === 0) tone(c, 'sawtooth', hz(i % 4 === 0 ? 45 : 33), 0.1, 0.12);
      if (i % 2 === 1) hat(c, 0.04);
      if (i === 4 || i === 12) snare(c, 0.14);
      if (i === 0 || i === 10) {
        for (const m of [57, 60, 64]) tone(c, 'sawtooth', hz(m), 0.1, 0.05);
      }
    },
  },

  evasion: {
    bpm: 120,
    steps: 16,
    step(c, i, _bar, sd) {
      const b = PULSE_BASS[i];
      if (b) tone(c, 'triangle', hz(b), 0.14, 0.3);
      if (i === 0) {
        for (const m of [57, 63, 66]) tone(c, 'triangle', hz(m), 16 * sd, 0.035, { pad: true });
      }
    },
  },

  boss: {
    bpm: 140,
    steps: 16,
    init(ac, bus) {
      const shaper = ac.createWaveShaper();
      shaper.curve = driveCurve(12);
      shaper.oversample = '2x';
      shaper.connect(bus);
      return shaper;
    },
    step(c, i) {
      const RIFF = [26, 0, 0, 26, 0, 29, 0, 26, 0, 0, 26, 0, 31, 0, 29, 0];
      const n = RIFF[i];
      if (n) tone(c, 'sawtooth', hz(n), 0.12, 0.16);
      if (i % 4 === 0) kick(c, 0.45);
      if (i === 6 || i === 14) noise(c, 0.08, 0.1, 'bandpass', 3000, 3000, 8);
    },
  },

  cutscene: {
    bpm: 70,
    steps: 16,
    step(c, i, _bar, sd) {
      if (i === 0) {
        tone(c, 'sine', hz(33), 16 * sd, 0.1, { pad: true });
        for (const m of [57, 60, 64]) tone(c, 'triangle', hz(m), 8 * sd, 0.04, { pad: true });
      }
      if (i === 8) {
        for (const m of [53, 57, 60]) tone(c, 'triangle', hz(m), 8 * sd, 0.04, { pad: true });
      }
    },
  },

  tension: {
    bpm: 60,
    steps: 8,
    step(c, i, _bar, sd) {
      if (i === 0 || i === 2) tone(c, 'sine', 60, 0.25, 0.35, { to: 40 });
      if (i === 0) tone(c, 'sine', 1500, 8 * sd, 0.02, { pad: true, to: 1700 });
    },
  },

  title: {
    bpm: 72,
    steps: 16,
    step(c, i, bar, sd) {
      if (i === 0) {
        const chord = bar % 2 ? [50, 53, 57] : [46, 50, 53];
        for (const m of chord) tone(c, 'triangle', hz(m), 16 * sd, 0.05, { pad: true });
      }
      // Military snare roll: every fourth bar, building through the second half.
      if (bar % 4 === 3 && i >= 8) noise(c, 0.05, 0.03 + (i - 8) * 0.012, 'highpass', 1800, 1800, 1.5);
    },
  },

  ending: {
    bpm: 84,
    steps: 16,
    step(c, i, bar, sd) {
      if (i === 0) {
        const chord = bar % 2 ? [43, 47, 50] : [48, 52, 55];
        for (const m of chord) tone(c, 'triangle', hz(m), 16 * sd, 0.05, { pad: true });
      }
      const MELODY: Record<number, number> = { 0: 72, 4: 76, 6: 79, 8: 77, 12: 76, 14: 74 };
      const m = MELODY[i];
      if (m) tone(c, 'sine', hz(m), 0.4, 0.12);
    },
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// Sound effects

const SFX: Record<SfxName, (c: Ctx) => void> = {
  suspicious(c) {
    tone(c, 'triangle', 660, 0.12, 0.2);
    tone(c, 'triangle', 880, 0.14, 0.2, { at: 0.12 });
  },
  alert(c) {
    for (const f of [220, 277, 330]) tone(c, 'sawtooth', f, 0.25, 0.18);
    noise(c, 0.05, 0.25, 'highpass', 4000);
  },
  bonk(c) {
    tone(c, 'sine', 300, 0.12, 0.5, { to: 120 });
    noise(c, 0.01, 0.25, 'highpass', 2000);
  },
  pickup(c) {
    [659, 784, 988, 1319].forEach((f, i) => tone(c, 'triangle', f, 0.12, 0.18, { at: i * 0.05 }));
  },
  door(c) {
    noise(c, 0.45, 0.12, 'lowpass', 900, 300, 1);
    tone(c, 'sine', 110, 0.15, 0.35, { at: 0.4, to: 60 });
  },
  locked(c) {
    tone(c, 'square', 90, 0.12, 0.12, { to: 80 });
    tone(c, 'square', 90, 0.12, 0.12, { at: 0.18, to: 80 });
  },
  throw(c) {
    noise(c, 0.35, 0.25, 'bandpass', 400, 2400, 2);
  },
  land(c) {
    noise(c, 0.04, 0.3, 'bandpass', 3000, 1500, 4);
    tone(c, 'triangle', 900, 0.05, 0.12, { to: 400 });
  },
  hurt(c) {
    noise(c, 0.08, 0.35, 'highpass', 3000, 6000, 1);
    tone(c, 'square', 520, 0.07, 0.15, { to: 300 });
  },
  radio(c) {
    noise(c, 0.3, 0.12, 'bandpass', 2000, 2000, 0.7);
    tone(c, 'sine', 1000, 0.08, 0.14, { at: 0.32 });
    tone(c, 'sine', 1000, 0.08, 0.14, { at: 0.44 });
  },
  radioEnd(c) {
    tone(c, 'sine', 880, 0.1, 0.14);
    noise(c, 0.4, 0.08, 'bandpass', 2000, 2000, 0.7, 0.1);
  },
  stomp(c) {
    tone(c, 'sine', 90, 0.6, 0.6, { to: 30 });
    noise(c, 0.3, 0.2, 'lowpass', 300, 80, 1);
  },
  sweep(c) {
    noise(c, 0.5, 0.2, 'bandpass', 800, 2500, 3);
    tone(c, 'sawtooth', 180, 0.5, 0.05, { to: 360 });
  },
  charge(c) {
    tone(c, 'sawtooth', 80, 0.9, 0.12, { to: 320 });
  },
  vent(c) {
    noise(c, 0.9, 0.18, 'highpass', 3000, 5000, 0.5);
  },
  bossHit(c) {
    tone(c, 'sine', 740, 0.6, 0.2);
    tone(c, 'sine', 1110, 0.5, 0.12);
    tone(c, 'sine', 1733, 0.4, 0.08);
  },
  unmask(c) {
    noise(c, 0.12, 0.3, 'highpass', 1500, 5000, 1);
    tone(c, 'sine', 220, 0.35, 0.22, { at: 0.12, to: 520 });
  },
  splash(c) {
    noise(c, 0.5, 0.35, 'lowpass', 2000, 400, 1);
  },
  step(c) {
    tone(c, 'triangle', 1800, 0.02, 0.06);
  },
  rev(c) {
    // Two-stroke engine: a sawtooth whose level pulses with a fast LFO.
    const { ac, out, t } = c;
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(70, t);
    osc.frequency.linearRampToValueAtTime(140, t + 0.4);
    osc.frequency.linearRampToValueAtTime(90, t + 0.7);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 28;
    const lfoDepth = ac.createGain();
    lfoDepth.gain.value = 0.2;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.linearRampToValueAtTime(0, t + 0.8);
    lfo.connect(lfoDepth).connect(g.gain);
    osc.connect(g).connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.85);
    lfo.stop(t + 0.85);
  },
  fail(c) {
    tone(c, 'triangle', 330, 0.25, 0.2);
    tone(c, 'triangle', 247, 0.3, 0.2, { at: 0.22 });
    tone(c, 'triangle', 165, 0.45, 0.2, { at: 0.5 });
  },
  clear(c) {
    [523, 659, 784, 1047].forEach((f, i) => tone(c, 'triangle', f, 0.18, 0.18, { at: i * 0.1 }));
    for (const f of [523, 659, 784]) tone(c, 'triangle', f, 0.6, 0.08, { at: 0.42 });
  },
  select(c) {
    tone(c, 'square', 1000, 0.05, 0.08);
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// The engine

/** One music loop currently playing. */
interface Run {
  ac: AudioContext;
  loop: Loop;
  bus: GainNode;
  out: AudioNode;
  next: number;
  n: number;
  timer: ReturnType<typeof setInterval> | null;
}

class HedgeAudio implements Audio {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private readonly mutter = createMutter({ gain: () => volumeStore.effective('sounds') });
  /** The music the caller asked for; kept so a request made before unlock starts once unlock happens. */
  private wanted: MusicName | null = null;
  private run: Run | null = null;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ac) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      this.ac = ac;
      this.master = ac.createGain();
      this.master.connect(ac.destination);
      this.musicBus = ac.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus = ac.createGain();
      this.sfxBus.connect(this.master);
      this.applyVolume();
      volumeStore.subscribe(() => this.applyVolume());
    }
    if (this.ac.state === 'suspended') void this.ac.resume();
    this.mutter.unlock();
    if (!this.run) this.applyMusic();
  }

  music(name: MusicName | null): void {
    if (name === this.wanted) return;
    this.wanted = name;
    this.applyMusic();
  }

  sfx(name: SfxName): void {
    const ac = this.ac;
    const out = this.sfxBus;
    if (!ac || !out) return;
    SFX[name]({ ac, out, t: ac.currentTime + 0.01 });
  }

  say(text: string, voice: VoiceSpec, opts?: { phone?: boolean }): number {
    return this.mutter.say(text, voice, { phone: opts?.phone });
  }

  stopVoice(): void {
    this.mutter.stop();
  }

  private applyVolume(): void {
    if (this.musicBus) this.musicBus.gain.value = 0.3 * volumeStore.effective('music');
    if (this.sfxBus) this.sfxBus.gain.value = volumeStore.effective('sounds');
  }

  /** Fades out the playing loop (if any) and starts the wanted one, crossfading between them. */
  private applyMusic(): void {
    const ac = this.ac;
    const musicBus = this.musicBus;
    if (!ac || !musicBus) return;
    if (this.run) this.fadeOut(this.run);
    this.run = null;
    if (!this.wanted) return;

    const loop = LOOPS[this.wanted];
    const now = ac.currentTime;
    const bus = ac.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + FADE);
    bus.connect(musicBus);
    const out = loop.init ? loop.init(ac, bus) : bus;
    const run: Run = { ac, loop, bus, out, next: now + 0.05, n: 0, timer: null };
    run.timer = setInterval(() => this.pump(run), TICK_MS);
    this.pump(run);
    this.run = run;
  }

  /** Schedules steps up to LOOKAHEAD seconds ahead of the context clock. */
  private pump(run: Run): void {
    const ac = run.ac;
    while (run.next < ac.currentTime + LOOKAHEAD) {
      const sd = 60 / run.loop.bpm / 4;
      const i = run.n % run.loop.steps;
      const bar = Math.floor(run.n / run.loop.steps);
      run.loop.step({ ac, out: run.out, t: run.next }, i, bar, sd);
      run.next += sd;
      run.n++;
    }
  }

  private fadeOut(run: Run): void {
    if (run.timer !== null) clearInterval(run.timer);
    run.timer = null;
    const now = run.ac.currentTime;
    run.bus.gain.cancelScheduledValues(now);
    run.bus.gain.setValueAtTime(run.bus.gain.value, now);
    run.bus.gain.linearRampToValueAtTime(0, now + FADE);
    setTimeout(() => run.bus.disconnect(), (FADE + 0.3) * 1000);
  }
}

export function createAudio(): Audio {
  return new HedgeAudio();
}
