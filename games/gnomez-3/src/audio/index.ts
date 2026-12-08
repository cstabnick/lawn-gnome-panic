// The GnomeZ 3 audio controller, forked from games/dayg/src/audio/index.ts: one graph on the music engine's shared
// AudioContext (created or resumed only inside a user gesture), the wind bed, a dread drone and heartbeat that follow
// the director's tension, step and event sounds through a voice budget, and radio stations carrying rumours.
// Nothing here touches the AudioContext, window or document at import time.
import { getAudioContext } from '@lawn/music';
import type { SiteId } from '../game/types';
import { bedFor } from './bed';
import { createEngine, type Engine } from './engine';
import { EVENT_SOUNDS, type EventSound } from './eventSfx';
import { renderEvent } from './eventSynth';
import { createMusic, type Music } from './music';
import { createRadioAudio, type RadioAudio } from './radio';
import { clampSettings, loadSettings, type AudioSettings } from './settings';
import { surfaceFor } from './surfaces';
import {
  blip, mix, noise, normalise, renderAttack, renderFinisher, renderHeavyHit, renderHeavySwing, renderHurtHit, renderStep, renderUi, rng,
} from './synth';
import { QUIET_STATE, type AudioEventKind, type AudioState } from './types';
import { createVoiceBudget, type VoiceBudget, type VoiceKind } from './voices';

export type { AudioEventKind, AudioState } from './types';

export interface Audio {
  /** Call inside a user gesture: creates or resumes the shared AudioContext. Also wired to the first pointerup, touchend or keydown. */
  unlock(): void;
  update(state: AudioState, dt: number): void;
  event(kind: AudioEventKind, arg?: number): void;
  /** 0 = off, 1..n = RADIO_STATIONS ids. */
  setRadio(station: number): void;
  running(): boolean;
  dispose(): void;
}

const DB = { ui: -14, sfx: -10 } as const;
const lin = (db: number): number => Math.pow(10, db / 20);
const BED_SECONDS = 4;
const CONTROL_EVERY = 0.25;
const DRONE_MAX = 0.12;
const HEART_MIN_TENSION = 0.4;

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  ui: GainNode;
  sfx: GainNode;
  bedFilter: BiquadFilterNode;
  bedGain: GainNode;
  lfoGain: GainNode;
  droneGain: GainNode;
  sources: AudioScheduledSourceNode[];
}

/** Dread drone gain for a tension 0..1: silent below 0.15, a soft swell above. */
function droneLevel(tension: number): number {
  if (tension < 0.15) return 0;
  const t = Math.min(1, (tension - 0.15) / 0.85);
  return DRONE_MAX * t * t * (3 - 2 * t);
}

/** Seconds between heartbeats: 1.6 at tension 0.4 down to 0.6 at 1. */
function heartInterval(tension: number): number {
  const t = Math.max(0, Math.min(1, (tension - HEART_MIN_TENSION) / (1 - HEART_MIN_TENSION)));
  return 1.6 - 1.0 * t;
}

export function createAudio(opts: { seed?: number; onRumour?: (site: SiteId, quality: number) => void } = {}): Audio {
  let settings: AudioSettings = loadSettings();
  let graph: Graph | null = null;
  let disposed = false;
  const budget: VoiceBudget = createVoiceBudget();
  const buffers = new Map<string, AudioBuffer>();
  const live = new Map<number, AudioBufferSourceNode>();
  let nextId = 1;
  let state: AudioState = QUIET_STATE;
  let acc = 0;
  let clock = 0;
  let heartTimer = 0;
  let radioId = 0;
  let radioApplied = false;
  let engine: Engine | null = null;

  const music: Music = createMusic({ seed: opts.seed ?? 1, now: () => clock });
  music.applySettings(settings);
  const radio: RadioAudio = createRadioAudio((b) => {
    if (b.rumour) opts.onRumour?.(b.rumour.site, b.rumour.quality);
  });

  function applyGains(g: Graph): void {
    const now = g.ctx.currentTime;
    const on = settings.muted ? 0 : 1;
    g.master.gain.setTargetAtTime((settings.master / 100) * on, now, 0.05);
    g.ui.gain.setTargetAtTime(lin(DB.ui) * (settings.ui / 100), now, 0.05);
    g.sfx.gain.setTargetAtTime(lin(DB.sfx) * (settings.sfx / 100), now, 0.05);
  }

  function build(ctx: AudioContext): Graph {
    const master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    const ui = ctx.createGain();
    ui.connect(master);
    const sfx = ctx.createGain();
    sfx.connect(master);
    const sources: AudioScheduledSourceNode[] = [];

    const sr = ctx.sampleRate;
    const noiseBuf = ctx.createBuffer(1, sr * BED_SECONDS, sr);
    const data = noiseBuf.getChannelData(0);
    const rand = rng(7);
    for (let i = 0; i < data.length; i++) data[i] = rand() * 0.5;
    const bedSource = ctx.createBufferSource();
    bedSource.buffer = noiseBuf;
    bedSource.loop = true;
    const bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.Q.value = 0.7;
    bedFilter.frequency.value = 800;
    const bedGain = ctx.createGain();
    bedGain.gain.value = 0;
    bedSource.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(sfx);
    bedSource.start();
    sources.push(bedSource);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0;
    lfo.connect(lfoGain);
    lfoGain.connect(bedFilter.frequency);
    lfo.start();
    sources.push(lfo);

    // The dread drone: one low sine that swells with tension, with a slow wobble in pitch.
    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 52;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    drone.connect(droneGain);
    droneGain.connect(sfx);
    drone.start();
    sources.push(drone);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 0.05;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 7;
    wobble.connect(wobbleGain);
    wobbleGain.connect(drone.frequency);
    wobble.start();
    sources.push(wobble);

    const g: Graph = { ctx, master, ui, sfx, bedFilter, bedGain, lfoGain, droneGain, sources };
    applyGains(g);
    return g;
  }

  function buffer(key: string, render: (sr: number) => Float32Array): AudioBuffer | null {
    if (!graph) return null;
    const cached = buffers.get(key);
    if (cached) return cached;
    const sr = graph.ctx.sampleRate;
    const samples = render(sr);
    const buf = graph.ctx.createBuffer(1, samples.length, sr);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    buffers.set(key, buf);
    return buf;
  }

  function play(buf: AudioBuffer | null, bus: AudioNode, kind: VoiceKind, gain = 1): void {
    if (!graph || !buf || graph.ctx.state !== 'running') return;
    const id = nextId++;
    const r = budget.request(kind, id);
    if (!r.ok) return;
    if (r.stolen !== null) {
      const victim = live.get(r.stolen);
      live.delete(r.stolen);
      try { victim?.stop(); } catch { /* already ended */ }
    }
    const ctx = graph.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (gain !== 1) {
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g);
      g.connect(bus);
    } else {
      src.connect(bus);
    }
    src.onended = () => { budget.release(id); live.delete(id); };
    live.set(id, src);
    src.start();
  }

  function unlock(): void {
    if (disposed) return;
    if (!graph) {
      const ctx = getAudioContext() as unknown as AudioContext | null;
      if (!ctx) return;
      try { graph = build(ctx); } catch { graph = null; return; }
    }
    if (graph.ctx.state !== 'running') void graph.ctx.resume().catch(() => { /* try again on the next gesture */ });
  }

  const gestures = ['pointerup', 'touchend', 'keydown'] as const;
  const listening = typeof window !== 'undefined';
  if (listening) for (const type of gestures) window.addEventListener(type, unlock, { capture: true, passive: true });

  const lastWorld = new Map<EventSound, number>();
  const cooldownOf = new Map<EventSound, number>();
  for (const rule of Object.values(EVENT_SOUNDS)) if (rule) cooldownOf.set(rule.sound, rule.cooldown);
  function worldSound(sound: EventSound): void {
    if (!graph) return;
    const last = lastWorld.get(sound);
    if (last !== undefined && clock - last < (cooldownOf.get(sound) ?? 0)) return;
    lastWorld.set(sound, clock);
    play(buffer(`ev:${sound}`, (sr) => renderEvent(sound, sr)), graph.sfx, 'sfx', 0.8);
  }

  function heartbeat(): void {
    if (!graph) return;
    // lub-dub: two soft low thumps
    const buf = buffer('heart', (sr) => {
      const r = rng(11);
      const thump = (): Float32Array => mix(blip(sr, 0.18, 70, 38, 22), noise(sr, 0.12, 120, 30, r, 0));
      const a = thump();
      const b = thump();
      const out = new Float32Array(Math.floor(sr * 0.5));
      out.set(a.subarray(0, Math.min(a.length, out.length)));
      const off = Math.floor(sr * 0.2);
      for (let i = 0; i < b.length && off + i < out.length; i++) out[off + i] += b[i] * 0.7;
      return normalise(out, 0.9);
    });
    play(buf, graph.sfx, 'sfx', 0.5);
  }

  function applyRadio(): void {
    if (!graph || graph.ctx.state !== 'running') return;
    if (!radioApplied) { radio.setStation(radioId); radioApplied = true; }
  }

  return {
    unlock,
    update(next, dt) {
      if (disposed) return;
      state = next;
      acc += dt;
      clock += dt;
      if (graph?.ctx.state === 'running') {
        applyRadio();
        radio.tick(dt);
        if (state.tension > HEART_MIN_TENSION && !state.menu) {
          heartTimer -= dt;
          if (heartTimer <= 0) { heartbeat(); heartTimer = heartInterval(state.tension); }
        } else heartTimer = 0;
        // The vehicle engine: created on the first driving frame, fed every frame, silent when muted.
        const engineLevel = settings.muted ? 0 : (state.engine ?? 0);
        if (engineLevel > 0 && !engine) engine = createEngine(graph.ctx, graph.sfx);
        engine?.update(engineLevel, dt);
      }
      if (acc < CONTROL_EVERY) return;
      acc = 0;
      music.tick(clock, {
        hatlessNear: state.hatlessNear, calm: state.calm, safe: false, night: state.night,
        traits: state.traits, panelOpen: state.panelOpen, menu: state.menu,
      });
      if (!graph) return;
      const g = graph;
      const p = bedFor(state.biome, state.traits, state.night, state.weather, state.fog);
      const now = g.ctx.currentTime;
      const cutoff = p.cutoff * (1 - 0.25 * state.fog);
      g.bedFilter.frequency.setTargetAtTime(cutoff, now, 1.5);
      g.lfoGain.gain.setTargetAtTime(cutoff * p.gust * 0.5, now, 1.5);
      // The bed thins as dread rises: the quiet before it arrives.
      g.bedGain.gain.setTargetAtTime(p.gain * (1 - 0.35 * state.tension), now, 1.5);
      g.droneGain.gain.setTargetAtTime(state.menu ? 0 : droneLevel(state.tension), now, 1.2);
    },
    event(kind, arg) {
      if (disposed || !graph) return;
      const g = graph;
      switch (kind) {
        case 'step': {
          const surface = surfaceFor(state.traits);
          const loud = arg === undefined ? 0.25 : Math.min(0.4, Math.max(0.08, (arg / 25) * 0.4));
          play(buffer(`step:${surface}`, (sr) => renderStep(surface, sr, 1)), g.sfx, 'step', loud);
          return;
        }
        case 'swing':
        case 'hit': {
          const hit = kind === 'hit';
          play(buffer(`atk:${hit ? 1 : 0}`, (sr) => renderAttack(hit, sr)), g.sfx, 'sfx', 0.7);
          if (hit) music.fight();
          return;
        }
        case 'swing-heavy':
          play(buffer('atk:heavy-swing', (sr) => renderHeavySwing(sr)), g.sfx, 'sfx', 0.8);
          return;
        case 'hit-heavy':
          play(buffer('atk:heavy-hit', (sr) => renderHeavyHit(sr)), g.sfx, 'sfx', 0.8);
          music.fight();
          return;
        case 'finisher':
          play(buffer('atk:finisher', (sr) => renderFinisher(sr)), g.sfx, 'sfx', 0.9);
          music.fight();
          return;
        case 'hurt-hit':
          play(buffer('atk:hurt-hit', (sr) => renderHurtHit(sr)), g.sfx, 'sfx', 0.7);
          music.fight();
          return;
        case 'bite':
        case 'gunshot':
          music.fight();
          break;
        case 'dusk': case 'dawn': case 'infection': case 'achievement':
          music.stinger(kind, arg);
          return;
        case 'death':
          music.stinger('shatter', arg);
          music.fade(4);
          return;
        case 'respawn':
          music.stinger('respawn', arg);
          music.restore();
          return;
        case 'tap':
          play(buffer('ui:tap', (sr) => renderUi('tap', sr)), g.ui, 'ui');
          return;
        default:
      }
      const rule = EVENT_SOUNDS[kind];
      if (rule) worldSound(rule.sound);
    },
    setRadio(station) {
      radioId = station;
      radioApplied = false;
      applyRadio();
    },
    running: () => graph?.ctx.state === 'running',
    dispose() {
      if (disposed) return;
      disposed = true;
      if (listening) for (const type of gestures) window.removeEventListener(type, unlock, { capture: true });
      for (const src of live.values()) { try { src.stop(); } catch { /* ended */ } }
      live.clear();
      engine?.dispose();
      engine = null;
      radio.dispose();
      if (graph) {
        for (const s of graph.sources) { try { s.stop(); } catch { /* ended */ } }
        try { graph.master.disconnect(); } catch { /* gone */ }
        graph = null;
      }
    },
  };
}
