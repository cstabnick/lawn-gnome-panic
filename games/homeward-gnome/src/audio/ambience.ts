// Ambient beds: wind, the creek, rain, birds by day, crickets at dusk and night, and a far-off mower, on the amb bus.
// WebAudio synthesis only, no files (docs/roadmaps/homeward-gnome/E1-areas.md S2). Silent until startAudio() has
// created the context; the graph is built lazily on the first frame that has one.
import { CREEK_RISE } from '../config';
import levelJson from '../data/far-beds-1.level.json';
import type { Sim, Terrain } from '../types';
import { audioCtx, bus } from './context';

// Local tuning (not in config).
const CREEK_FULL = 5;          // metres: full creek volume within this distance
const CREEK_FAR = 60;          // metres: silent past this distance
const WIND_GAIN = 0.05;        // wind bed at full strength
const GUST_GAIN = 0.10;        // extra wind at a full gust
const CREEK_GAIN = 0.10;       // creek bed at full volume and no rise
const RAIN_GAIN = 0.09;        // rain bed at full rain
const BIRD_GAP: [number, number] = [2, 6];
const MOWER_GAP: [number, number] = [120, 240];
const MOWER_GAIN = 0.03;
const CRICKET_GAIN = 0.025;
const CRICKET_HZ = 4500;
const TAU = 0.5;               // setTargetAtTime time constant for beds, seconds

type Rows = [number, number, number, number][];
const creekRows = (levelJson as unknown as { data: { creek: Rows } }).data.creek;

interface Graph {
  ctx: AudioContext;
  out: GainNode;
  windG: GainNode;
  creekG: GainNode;
  rainG: GainNode;
  cricketPulse: GainNode;
  cricketLevel: GainNode;
}

function rand(a: number, b: number): number { return a + Math.random() * (b - a); }
function clamp01(x: number): number { return Math.min(1, Math.max(0, x)); }

/** Distance in metres from (x, z) to the polyline of data.creek (x, z points). */
function creekDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < creekRows.length; i++) {
    const [px, pz] = creekRows[i];
    const dx = x - px, dz = z - pz;
    best = Math.min(best, Math.hypot(dx, dz));
    if (i + 1 < creekRows.length) {
      const [qx, qz] = creekRows[i + 1];
      const vx = qx - px, vz = qz - pz;
      const len2 = vx * vx + vz * vz || 1;
      const k = clamp01(((x - px) * vx + (z - pz) * vz) / len2);
      best = Math.min(best, Math.hypot(px + k * vx - x, pz + k * vz - z));
    }
  }
  return best;
}

/** 1 within CREEK_FULL metres, 0 past CREEK_FAR, linear between. */
function creekFalloff(d: number): number {
  if (d <= CREEK_FULL) return 1;
  if (d >= CREEK_FAR) return 0;
  return (CREEK_FAR - d) / (CREEK_FAR - CREEK_FULL);
}

function buildGraph(ctx: AudioContext, out: GainNode): Graph {
  // One looped white-noise buffer feeds the wind, creek and rain beds.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  noise.start();

  const bed = (type: BiquadFilterType, freq: number, q: number): GainNode => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    noise.connect(f);
    f.connect(g);
    g.connect(out);
    return g;
  };
  const windG = bed('bandpass', 500, 0.6);
  const creekG = bed('lowpass', 800, 0.7);
  const rainG = bed('highpass', 3000, 0.5);

  // Crickets: a 4.5 kHz tone gated by scheduled pulse trains, then a level stage.
  const cricketLevel = ctx.createGain();
  cricketLevel.gain.value = 0;
  cricketLevel.connect(out);
  const cricketPulse = ctx.createGain();
  cricketPulse.gain.value = 0;
  cricketPulse.connect(cricketLevel);
  const tone = ctx.createOscillator();
  tone.type = 'sine';
  tone.frequency.value = CRICKET_HZ;
  tone.connect(cricketPulse);
  tone.start();

  return { ctx, out, windG, creekG, rainG, cricketPulse, cricketLevel };
}

/** A short rising-or-falling bird chirp on the amb bus. */
function chirp(g: Graph, when: number): void {
  const { ctx, out } = g;
  const dur = rand(0.06, 0.14);
  const f0 = rand(2000, 3600);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, when);
  osc.frequency.exponentialRampToValueAtTime(f0 * rand(1.2, 1.6), when + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(0.04, when + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(env);
  env.connect(out);
  osc.start(when);
  osc.stop(when + dur + 0.02);
  osc.onended = () => { osc.disconnect(); env.disconnect(); };
}

/** A far-off mower: a low buzz that swells and fades over dur seconds. */
function mower(g: Graph, dur: number): void {
  const { ctx, out } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = rand(60, 90);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, now);
  env.gain.setTargetAtTime(MOWER_GAIN, now, 1.5);
  env.gain.setTargetAtTime(0, now + dur, 0.8);
  osc.connect(lp);
  lp.connect(env);
  env.connect(out);
  osc.start(now);
  osc.stop(now + dur + 5);
  osc.onended = () => { osc.disconnect(); lp.disconnect(); env.disconnect(); };
}

/** One burst of cricket pulses (about 8 pulses over a second). */
function cricketBurst(g: Graph): void {
  const now = g.ctx.currentTime;
  for (let k = 0; k < 8; k++) {
    const on = now + k * 0.12;
    g.cricketPulse.gain.setValueAtTime(1, on);
    g.cricketPulse.gain.setValueAtTime(0, on + 0.06);
  }
}

export function createAmbience(sim: Sim, t: Terrain): { update(dt: number): void } {
  let graph: Graph | null = null;
  let birdT = rand(BIRD_GAP[0], BIRD_GAP[1]);
  let cricketT = 0;
  let mowerT = rand(MOWER_GAP[0], MOWER_GAP[1]) / 2;

  return {
    update(dt: number) {
      const ctx = audioCtx();
      const out = bus('amb');
      if (!ctx || !out) return;
      if (!graph) graph = buildGraph(ctx, out);
      const g = graph;
      const env = sim.env;
      const now = ctx.currentTime;
      const dry = env.rainNow < 0.01;

      // Continuous beds.
      const windStrength = Math.min(1, Math.hypot(env.wind[0], env.wind[1]));
      g.windG.gain.setTargetAtTime(WIND_GAIN * windStrength + GUST_GAIN * env.gust, now, TAU);

      const p = sim.carrier.pos;
      const falloff = creekFalloff(creekDistance(p[0], p[2]));
      const rise = 1 + (2 * env.creekLevel) / CREEK_RISE;
      g.creekG.gain.setTargetAtTime(CREEK_GAIN * falloff * rise, now, TAU);

      g.rainG.gain.setTargetAtTime(RAIN_GAIN * clamp01(env.rainNow), now, TAU);

      // Birds: by day, without rain.
      const birdsOn = (env.phase === 'dawn' || env.phase === 'day') && dry;
      birdT -= dt;
      if (birdT <= 0) {
        if (birdsOn) {
          const n = 1 + Math.floor(Math.random() * 3);
          let at = now + 0.02;
          for (let i = 0; i < n; i++) { chirp(g, at); at += rand(0.25, 0.5); }
          birdT = rand(BIRD_GAP[0], BIRD_GAP[1]);
        } else {
          birdT = 1;
        }
      }

      // Crickets: pulsed trains at dusk and night.
      const cricketsOn = env.phase === 'dusk' || env.phase === 'night';
      g.cricketLevel.gain.setTargetAtTime(cricketsOn ? CRICKET_GAIN * (env.rainNow > 0.5 ? 0.3 : 1) : 0, now, TAU);
      cricketT -= dt;
      if (cricketT <= 0) {
        if (cricketsOn) cricketBurst(g);
        cricketT = 1;
      }

      // Mower drone: by day, now and then, from the town side.
      mowerT -= dt;
      if (mowerT <= 0) {
        if (env.phase === 'day' && dry) {
          mower(g, rand(8, 15));
          mowerT = rand(MOWER_GAP[0], MOWER_GAP[1]);
        } else {
          mowerT = 5;
        }
      }
    },
  };
}
