// The trailer's music (Gnome Theft Auto radio songs, played through @lawn/music) and synthesised sound effects
// (Web Audio, no files). Every call is cheap and never throws: the trailer must not break on a missing sound.
import { playSong, stopSong, setMuted, setMuteKey, setMusicVolume } from '@lawn/music';
import type { MusicCue, Score, SfxName } from './config';
import { RADIO_SONGS } from '../../gnome-theft-auto/src/radio/music/songs/index';
import { buildRadioSong } from '../../gnome-theft-auto/src/radio/music/build';
import type { SongSpec } from '../../gnome-theft-auto/src/radio/music/spec';

const MUTE_KEY = 'gnome-cinema-muted';
const MUSIC_VOLUME = 0.9;
const SFX_GAIN = 0.6;

/** The song a cue names (by title) on its station, else the station's first song. Pure. */
export function findSong(cue: MusicCue): { spec: SongSpec; index: number } {
  const songs = RADIO_SONGS[cue.station];
  const found = songs.findIndex((s) => s.title === cue.title);
  const index = found >= 0 ? found : 0;
  return { spec: songs[index], index };
}

// ---------------------------------------------------------------- sound effects

interface Audio {
  c: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let sfxMuted = readMutedFlag();

function readMutedFlag(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/** The shared sound-effect context, created on first use. Null if Web Audio is unavailable. */
function audio(): Audio | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const c = new AC();
      const out = c.createGain();
      out.gain.value = sfxMuted ? 0 : SFX_GAIN;
      out.connect(c.destination);
      const len = Math.floor(c.sampleRate * 1.5);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      ctx = c;
      master = out;
      noiseBuf = buf;
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return { c: ctx, out: master!, noise: noiseBuf! };
  } catch {
    return null;
  }
}

/** A noise source playing from t for dur seconds. */
function noise(a: Audio, t: number, dur: number): AudioBufferSourceNode {
  const s = a.c.createBufferSource();
  s.buffer = a.noise;
  s.start(t);
  s.stop(t + dur);
  return s;
}

/** A gain that jumps to 0, ramps to peak in `attack` seconds, then decays to silence by `end`. */
function env(a: Audio, t: number, peak: number, attack: number, end: number): GainNode {
  const g = a.c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + end);
  return g;
}

function filter(a: Audio, type: BiquadFilterType, freq: number, q = 1): BiquadFilterNode {
  const f = a.c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function osc(a: Audio, type: OscillatorType, freq: number, t: number, dur: number): OscillatorNode {
  const o = a.c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.start(t);
  o.stop(t + dur);
  return o;
}

const SFX: Record<SfxName, (a: Audio, t: number) => void> = {
  boom(a, t) {
    const lp = filter(a, 'lowpass', 1800);
    lp.frequency.setValueAtTime(1800, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 1.4);
    noise(a, t, 1.5).connect(lp).connect(env(a, t, 1, 0.005, 1.4)).connect(a.out);
    const thump = osc(a, 'sine', 60, t, 0.5);
    thump.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    thump.connect(env(a, t, 0.9, 0.005, 0.5)).connect(a.out);
  },
  shot(a, t) {
    noise(a, t, 0.12).connect(filter(a, 'bandpass', 1500)).connect(env(a, t, 1, 0.002, 0.12)).connect(a.out);
    osc(a, 'square', 180, t, 0.05).connect(env(a, t, 0.4, 0.001, 0.05)).connect(a.out);
  },
  hit(a, t) {
    for (const freq of [1900, 2600]) {
      const o = a.c.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      o.connect(env(a, t, 0.3, 0.002, 0.15)).connect(a.out);
      o.start(t);
      o.stop(t + 0.15);
    }
  },
  whoosh(a, t) {
    const bp = filter(a, 'bandpass', 300);
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.linearRampToValueAtTime(2500, t + 0.4);
    bp.frequency.linearRampToValueAtTime(400, t + 0.8);
    const g = a.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.7, t + 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.8);
    noise(a, t, 0.8).connect(bp).connect(g).connect(a.out);
  },
  chute(a, t) {
    noise(a, t, 0.25).connect(filter(a, 'lowpass', 600)).connect(env(a, t, 0.8, 0.01, 0.25)).connect(a.out);
    osc(a, 'sine', 110, t, 0.2).connect(env(a, t, 0.4, 0.01, 0.2)).connect(a.out);
  },
  screech(a, t) {
    const saw = osc(a, 'sawtooth', 900, t, 0.9);
    const lfo = osc(a, 'sine', 30, t, 0.9);
    const depth = a.c.createGain();
    depth.gain.value = 60;
    lfo.connect(depth).connect(saw.frequency);
    saw.connect(filter(a, 'bandpass', 1200)).connect(env(a, t, 0.4, 0.02, 0.9)).connect(a.out);
  },
};

// ---------------------------------------------------------------- the score

export function createScore(): Score {
  setMuteKey(MUTE_KEY);
  setMusicVolume(MUSIC_VOLUME);
  let muted = readMutedFlag();
  sfxMuted = muted;

  return {
    play(cue) {
      try {
        const { spec } = findSong(cue);
        const offsetSeconds = cue.offset ?? 0;
        playSong((T, keep, out) => buildRadioSong(T, keep, out, spec, { offsetSeconds }), { offsetSeconds });
      } catch {
        // Music must never break the trailer.
      }
    },
    sfx(name) {
      try {
        const a = audio();
        if (!a) return;
        SFX[name](a, a.c.currentTime);
      } catch {
        // A missing sound is not worth a broken trailer.
      }
    },
    stop() {
      try {
        stopSong();
      } catch {
        // ignore
      }
    },
    setMuted(m) {
      muted = m;
      sfxMuted = m;
      try {
        setMuted(m);
      } catch {
        // ignore
      }
      try {
        if (master) master.gain.value = m ? 0 : SFX_GAIN;
      } catch {
        // ignore
      }
    },
    get muted() {
      return muted;
    },
  };
}
