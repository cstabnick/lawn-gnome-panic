// Sound effects: footsteps, falls, deliveries and builds on the sfx bus. WebAudio synthesis only, no files
// (docs/roadmaps/homeward-gnome/E1-areas.md S1). Silent until startAudio() has created the context.
import { SPRINKLER } from '../config';
import type { Bus } from '../events';
import { GROUND_NAMES } from '../types';
import type { Sim, Vec3 } from '../types';
import { audioCtx, bus as sfxBus } from './context';

const MAX_VOICES = 12;
const CREAK_GAP: [number, number] = [0.6, 1.2];
const HAMMER_GAP = 0.35;
const TICK_GAP = 0.25;
const TICK_RANGE = 30;   // metres from the sprinkler
const FALLOFF = 40;      // metres: splashes fade to nothing by here

interface Voice { end: number }
type Filt = [BiquadFilterType, number, number];   // type, frequency, Q
interface Whirr { v: Voice; src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode }

function clamp01(x: number): number { return Math.min(1, Math.max(0, x)); }

export function createSfx(bus: Bus, sim: Sim): { update(dt: number): void } {
  let voices: Voice[] = [];
  let noiseBuf: AudioBuffer | null = null;
  let creakT = 0.3;
  let hammering = false;
  let hammerT = 0;
  let tickT = 0;
  let whirr: Whirr | null = null;

  // A voice slot for a sound lasting `dur` seconds, or null when 12 sounds already play.
  function claim(c: AudioContext, dur: number): Voice | null {
    const now = c.currentTime;
    voices = voices.filter((v) => v.end > now);
    if (voices.length >= MAX_VOICES) return null;
    const v = { end: now + dur };
    voices.push(v);
    return v;
  }
  // One shared noise buffer, made on first use.
  function noiseOf(c: AudioContext): AudioBuffer {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  function biquad(c: AudioContext, [type, freq, q]: Filt): BiquadFilterNode {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }
  // A filtered noise burst that decays from `peak` over `dur` seconds.
  function noiseBurst(c: AudioContext, out: AudioNode, at: number, dur: number, flt: Filt, peak: number): void {
    const src = c.createBufferSource();
    src.buffer = noiseOf(c);
    const g = c.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(biquad(c, flt)).connect(g).connect(out);
    src.start(at, Math.random() * 0.8, dur + 0.02);
  }
  // A tone that glides from f0 to f1 over `dur` seconds and decays from `peak`.
  function tone(c: AudioContext, out: AudioNode, at: number, dur: number, type: OscillatorType,
    f0: number, f1: number, peak: number, flt?: Filt): void {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const head: AudioNode = flt ? o.connect(biquad(c, flt)) : o;
    head.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  function footstep(c: AudioContext, out: AudioNode, ground: number, load: number): void {
    const v = claim(c, 0.2);
    if (!v) return;
    const t = c.currentTime;
    const l = clamp01(load);
    const amp = (0.5 + 0.5 * l) * 0.6;   // louder with load
    const k = 1 - 0.15 * l;              // lower with load
    switch (GROUND_NAMES[ground]) {
      case 'grass': noiseBurst(c, out, t, 0.1, ['bandpass', 2500, 1], amp * 0.6); break;
      case 'longgrass': noiseBurst(c, out, t, 0.09, ['bandpass', 1500, 1], amp * 0.6); break;
      case 'soil': noiseBurst(c, out, t, 0.12, ['lowpass', 600, 1], amp * 0.8); break;
      case 'mud':
        noiseBurst(c, out, t, 0.14, ['lowpass', 500, 1], amp * 0.8);
        tone(c, out, t, 0.2, 'sine', 120 * k, 60 * k, amp * 0.7);
        break;
      case 'gravel':
        for (let i = 0; i < 4; i++) noiseBurst(c, out, t + i * 0.03, 0.012, ['bandpass', 3000 * k, 4], amp * 0.5);
        break;
      case 'rock':
      case 'moss':
        noiseBurst(c, out, t, 0.02, ['highpass', 1800 * k, 2], amp * 0.7);
        tone(c, out, t, 0.08, 'sine', 220 * k, 180 * k, amp * 0.5);
        break;
      case 'shallow':
      case 'wade':
      case 'deep':
        noiseBurst(c, out, t, 0.15, ['highpass', 1500, 0.7], amp * 0.6);
        break;
      case 'built': tone(c, out, t, 0.1, 'sine', 180 * k, 160 * k, amp * 0.8); break;
      default: break;
    }
  }

  // One-shot sounds, played when their event fires. Each is silent until audio has started.
  function oneShot(play: (c: AudioContext, out: AudioNode) => void): void {
    const c = audioCtx();
    const out = c ? sfxBus('sfx') : null;
    if (c && out) play(c, out);
  }
  bus.on('footstep', (e) => oneShot((c, out) => footstep(c, out, e.ground, e.load)));
  bus.on('stumbled', () => oneShot((c, out) => {
    // five quick clicks: a wooden rattle
    if (!claim(c, 0.25)) return;
    for (let i = 0; i < 5; i++) noiseBurst(c, out, c.currentTime + i * 0.045, 0.012, ['bandpass', 1400, 8], 0.25);
  }));
  bus.on('fell', () => oneShot((c, out) => {
    if (!claim(c, 0.5)) return;
    const t = c.currentTime;
    tone(c, out, t, 0.35, 'sine', 70, 45, 0.5);
    for (let i = 0; i < 6; i++) {
      noiseBurst(c, out, t + Math.random() * 0.5, 0.01, ['bandpass', 2000 + Math.random() * 2000, 3], 0.15);
    }
  }));
  bus.on('hammer', (e) => {
    hammering = e.on;
    hammerT = 0;
  });
  bus.on('delivered', () => oneShot((c, out) => {
    // C-E-G chime
    if (!claim(c, 0.6)) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => tone(c, out, t + i * 0.12, 0.5, 'triangle', f, f, 0.15));
  }));
  bus.on('zipArrived', () => oneShot((c, out) => {
    // clack
    if (!claim(c, 0.1)) return;
    const t = c.currentTime;
    noiseBurst(c, out, t, 0.04, ['highpass', 2000, 1], 0.4);
    tone(c, out, t, 0.05, 'square', 900, 700, 0.06);
  }));
  bus.on('gustWarn', (e) => oneShot((c, out) => {
    // noise swept 300 -> 1200 Hz over the 1 s before a gust
    if (!claim(c, 1)) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseOf(c);
    const f = biquad(c, ['bandpass', 300, 1]);
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(1200, t + 1);
    const g = c.createGain();
    const peak = 0.1 + 0.2 * clamp01(e.strength);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + 1);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.8, 1.05);
  }));
  bus.on('splash', (e) => oneShot((c, out) => {
    if (!claim(c, 0.15)) return;
    const dist = Math.hypot(e.x - sim.carrier.pos[0], e.z - sim.carrier.pos[2]);
    const amp = 0.4 * clamp01(e.size) * clamp01(1 - dist / FALLOFF);
    if (amp > 0) noiseBurst(c, out, c.currentTime, 0.15, ['highpass', 1500, 0.7], amp);
  }));
  bus.on('tipped', (e) => {
    if (e.by !== 'me') return;
    oneShot((c, out) => {
      // two-note pip
      if (!claim(c, 0.2)) return;
      const t = c.currentTime;
      tone(c, out, t, 0.08, 'sine', 880, 880, 0.15);
      tone(c, out, t + 0.08, 0.1, 'sine', 1320, 1320, 0.15);
    });
  });
  bus.on('pickedUp', () => oneShot((c, out) => {
    // soft thud
    if (!claim(c, 0.12)) return;
    const t = c.currentTime;
    tone(c, out, t, 0.12, 'sine', 140, 80, 0.25);
    noiseBurst(c, out, t, 0.05, ['lowpass', 400, 1], 0.1);
  }));

  return {
    update(dt: number) {
      const c = audioCtx();
      const out = c ? sfxBus('sfx') : null;
      if (!c || !out) return;
      const t = c.currentTime;
      const { carrier } = sim;
      const pos: Vec3 = carrier.pos;

      // Creak: the hod groans while the balance is not steady.
      if (carrier.zone === 'steady') {
        creakT = 0.3;
      } else {
        creakT -= dt;
        if (creakT <= 0 && claim(c, 0.25)) {
          const peak = carrier.zone === 'wobble' ? 0.04 : 0.08;
          tone(c, out, t, 0.25, 'sawtooth', 90, 140, peak, ['bandpass', 400, 3]);
          creakT = CREAK_GAP[0] + Math.random() * (CREAK_GAP[1] - CREAK_GAP[0]);
        }
      }

      // Hammer: a knock every 0.35 s while a build runs.
      if (hammering) {
        hammerT -= dt;
        if (hammerT <= 0 && claim(c, 0.08)) {
          tone(c, out, t, 0.06, 'sine', 260, 200, 0.2);
          noiseBurst(c, out, t, 0.02, ['highpass', 2000, 1], 0.08);
          hammerT = HAMMER_GAP;
        }
      }

      // Zip whirr: a filtered noise loop, pitched by speed, while riding the zip.
      const zip = carrier.mode === 'zip';
      if (zip && !whirr) {
        const v = claim(c, 1e6);
        if (v) {
          const src = c.createBufferSource();
          src.buffer = noiseOf(c);
          src.loop = true;
          const filter = biquad(c, ['bandpass', 600, 2]);
          const gain = c.createGain();
          gain.gain.setValueAtTime(0.0001, t);
          src.connect(filter).connect(gain).connect(out);
          src.start(t, Math.random() * 0.8);
          whirr = { v, src, filter, gain };
        }
      }
      if (whirr) {
        if (zip) {
          const [vx, vy, vz] = carrier.vel;
          const speed = Math.hypot(vx, vy, vz);
          whirr.filter.frequency.setTargetAtTime(300 + speed * 250, t, 0.05);
          whirr.gain.gain.setTargetAtTime(0.12, t, 0.05);
        } else {
          whirr.gain.gain.setTargetAtTime(0, t, 0.03);
          whirr.src.stop(t + 0.3);
          whirr.v.end = t;
          whirr = null;
        }
      }

      // Sprinkler tick: while it sprays (its on-time), within range, one tick every 0.25 s by distance.
      const ph = sim.t - Math.floor(sim.t / SPRINKLER.period) * SPRINKLER.period;
      const d = Math.hypot(pos[0] - SPRINKLER.x, pos[2] - SPRINKLER.z);
      if (ph < SPRINKLER.on && d < TICK_RANGE) {
        tickT -= dt;
        if (tickT <= 0 && claim(c, 0.03)) {
          noiseBurst(c, out, t, 0.015, ['bandpass', 2500, 6], 0.12 * (1 - d / TICK_RANGE));
          tickT = TICK_GAP;
        }
      } else {
        tickT = 0;
      }
    },
  };
}
