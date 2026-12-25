// The vehicle engine voice (GnomeZ 3 E12.9): a low synthesised engine that follows a 0..1 level, how fast the vehicle
// goes as a fraction of its top speed. Two oscillators (a sawtooth and a square an octave up) through a lowpass, a slow
// wobble in pitch, and a faint noise layer that rises with speed. Its nodes exist only while the level is above 0, so an
// idle game costs nothing. Nothing here touches the AudioContext at import time.
import { rng } from './synth';

const BASE_HZ = 45;
const TOP_HZ = 160;
const MAX_GAIN = 0.18;
const NOISE_MAX_GAIN = 0.05;
const MIN_LEVEL = 0.02;
const RAMP_S = 0.12;
const FADE_OUT_S = 0.5;
const WOBBLE_HZ = 5.5;
const NOISE_SECONDS = 1;

export interface Engine {
  /** level01: 0 = off, 0.02..1 = how fast the vehicle goes as a fraction of top speed. dt: seconds since the last call. */
  update(level01: number, dt: number): void;
  dispose(): void;
}

interface EngineNodes {
  saw: OscillatorNode;
  square: OscillatorNode;
  wobble: OscillatorNode;
  wobbleGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  noise: AudioBufferSourceNode;
  noiseFilter: BiquadFilterNode;
  noiseGain: GainNode;
  sources: AudioScheduledSourceNode[];
}

export function createEngine(ctx: AudioContext, out: AudioNode): Engine {
  let nodes: EngineNodes | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let fade = 0;

  function noiseBuffer(): AudioBuffer {
    if (noiseBuf) return noiseBuf;
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(1, sr * NOISE_SECONDS, sr);
    const data = buf.getChannelData(0);
    const rand = rng(31);
    for (let i = 0; i < data.length; i++) data[i] = rand() * 0.5;
    noiseBuf = buf;
    return buf;
  }

  function build(): EngineNodes {
    const sources: AudioScheduledSourceNode[] = [];

    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2;
    filter.frequency.value = 300;
    filter.connect(gain);
    gain.connect(out);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = BASE_HZ;
    saw.connect(filter);
    sources.push(saw);

    const square = ctx.createOscillator();
    square.type = 'square';
    square.frequency.value = BASE_HZ * 2;
    const squareGain = ctx.createGain();
    squareGain.gain.value = 0.5;
    square.connect(squareGain);
    squareGain.connect(filter);
    sources.push(square);

    // A slow wobble in pitch, in Hz, on both oscillators.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = WOBBLE_HZ;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 1;
    wobble.connect(wobbleGain);
    wobbleGain.connect(saw.frequency);
    wobbleGain.connect(square.frequency);
    sources.push(wobble);

    // The faint road-and-wind noise that rises with speed.
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer();
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 700;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(out);
    sources.push(noise);

    saw.start();
    square.start();
    wobble.start();
    noise.start();

    return { saw, square, wobble, wobbleGain, filter, gain, noise, noiseFilter, noiseGain, sources };
  }

  function stopNodes(n: EngineNodes): void {
    for (const s of n.sources) { try { s.stop(); } catch { /* already ended */ } }
    for (const node of [n.gain, n.noiseGain, n.filter, n.noiseFilter, n.wobbleGain]) {
      try { node.disconnect(); } catch { /* gone */ }
    }
  }

  return {
    update(level01, dt) {
      const on = Number.isFinite(level01) && level01 > 0;
      if (!on) {
        if (!nodes) return;
        // Fade out, then stop: the nodes only go once the level has been 0 for a short while.
        const now = ctx.currentTime;
        nodes.gain.gain.setTargetAtTime(0, now, RAMP_S);
        nodes.noiseGain.gain.setTargetAtTime(0, now, RAMP_S);
        fade += Math.max(0, dt);
        if (fade >= FADE_OUT_S) {
          stopNodes(nodes);
          nodes = null;
          fade = 0;
        }
        return;
      }

      const lv = Math.min(1, Math.max(MIN_LEVEL, level01));
      const n = nodes ?? (nodes = build());
      fade = 0;
      const now = ctx.currentTime;
      const base = BASE_HZ + (TOP_HZ - BASE_HZ) * lv;
      n.saw.frequency.setTargetAtTime(base, now, RAMP_S);
      n.square.frequency.setTargetAtTime(base * 2, now, RAMP_S);
      n.wobbleGain.gain.setTargetAtTime(1 + 2 * lv, now, RAMP_S);
      n.filter.frequency.setTargetAtTime(250 + 900 * lv, now, RAMP_S);
      n.gain.gain.setTargetAtTime(MAX_GAIN * lv, now, RAMP_S);
      n.noiseFilter.frequency.setTargetAtTime(500 + 1200 * lv, now, RAMP_S);
      n.noiseGain.gain.setTargetAtTime(NOISE_MAX_GAIN * lv, now, RAMP_S);
    },
    dispose() {
      if (nodes) stopNodes(nodes);
      nodes = null;
      noiseBuf = null;
      fade = 0;
    },
  };
}
