// Fencelands radio: forked from games/dayg/src/audio/radio.ts. Web Audio static and tones on the shared context, plus
// broadcasts that may carry a rumour about a site. Stations run only once the context is unlocked and running.
import { getAudioContext } from '@lawn/music';
import type { SiteId } from '../game/types';

export interface RadioBroadcast { text: string; rumour?: { site: SiteId; quality: number } }
export interface RadioStation { id: number; name: string; tagline: string; broadcasts: readonly RadioBroadcast[] }

export const RADIO_STATIONS: readonly RadioStation[] = [
  { id: 0, name: 'Off', tagline: 'Silence.', broadcasts: [] },
  {
    id: 1,
    name: 'Fence Watch Wireless',
    tagline: 'Gate reports and hat advisories',
    broadcasts: [
      { text: '"Fence Watch, on the hour. The gate hinges are singing again; somebody tell the gate."', rumour: { site: 'fence-gate', quality: 0.8 } },
      { text: '"Citronella is not a plan, friends, it is a smell. Carry it anyway, and keep your hat on."' },
      { text: '"A lamp was seen burning in the Glasshouse. Whoever lit it is either brave or has not read the notices."', rumour: { site: 'glasshouse', quality: 0.6 } },
      { text: '"Reminder: the Hatless walk toward warmth and noise. Be cold and be dull. Not hard for most of you."' },
    ],
  },
  {
    id: 2,
    name: 'Sourgrass Sessions',
    tagline: 'Slow tunes for long fences',
    broadcasts: [
      { text: '♪ Playing: "Lullaby for a Leaning Gatepost" ♪' },
      { text: '"Sourgrass Sessions. A caller says the Kiln is warm again. Warm is good. Warm is also what they follow."', rumour: { site: 'kiln', quality: 0.5 } },
      { text: '♪ Playing: "Dew on the Tin Roof" ♪' },
      { text: '"Word from a gnome with a wheelbarrow: the water butt behind the old yard is still sweet. He did not say how he knows."', rumour: { site: 'water-butt', quality: 0.7 } },
    ],
  },
  {
    id: 3,
    name: 'The Mast, Live',
    tagline: 'Pirate chatter from the tall bit',
    broadcasts: [
      { text: '"This is the Mast, live and slightly leaning. If you can hear this, the Mast is still up. Congratulations to us."', rumour: { site: 'mast', quality: 0.9 } },
      { text: '"Tip of the night: the shed by the lane has tools in it and a lock that is mostly decorative."', rumour: { site: 'shed', quality: 0.4 } },
      { text: '♪ Playing: "Trowel and Bass" ♪' },
      { text: '"Do not go looking for the Grey Garden. If you go anyway, take a friend who runs slower than you."', rumour: { site: 'grey-garden', quality: 0.3 } },
    ],
  },
  {
    id: 4,
    name: 'Quiet Channel 9',
    tagline: 'Numbers, wind and chimes',
    broadcasts: [
      { text: '"...seven... four... the Kiln... stay low..."', rumour: { site: 'kiln', quality: 0.35 } },
      { text: '♪ A soft chime sounds through the static ♪' },
      { text: '"...glass... east of the lane... nine, two, nine..."', rumour: { site: 'glasshouse', quality: 0.45 } },
      { text: '"...the gate is open... the gate is open... the gate is..."', rumour: { site: 'fence-gate', quality: 0.55 } },
    ],
  },
];

export interface RadioAudio {
  setStation(id: number): RadioStation;
  current(): RadioStation;
  tick(dt: number): void;
  dispose(): void;
}

export function createRadioAudio(onBroadcast?: (b: RadioBroadcast) => void): RadioAudio {
  let stationIdx = 0;
  let noteTimer = 0;
  let broadcastTimer = 6;
  let step = 0;
  let broadcastIdx = 0;
  let masterGain: GainNode | null = null;
  let seed = 12345;
  const rand = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const nextGap = (): number => 25 + rand() * 15;

  function ensureGain(): { ctx: AudioContext; out: GainNode } | null {
    const ctx = getAudioContext() as unknown as AudioContext | null;
    if (!ctx || ctx.state !== 'running') return null;
    if (!masterGain) {
      masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(ctx.destination);
    }
    return { ctx, out: masterGain };
  }

  function playTone(freq: number, dur: number, type: OscillatorType, vol: number): void {
    const g = ensureGain();
    if (!g) return;
    const { ctx, out } = g;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.03);
  }

  function playStaticSweep(): void {
    const g = ensureGain();
    if (!g) return;
    const { ctx, out } = g;
    const dur = 0.16;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (rand() * 2 - 1) * 0.45;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2800, ctx.currentTime + dur);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start();
    src.stop(ctx.currentTime + dur + 0.02);
  }

  const MELODY_2 = [261.6, 329.6, 392.0, 329.6, 293.7, 349.2, 440.0, 392.0];
  const BASS_3 = [110, 110, 146.8, 130.8, 110, 164.8, 146.8, 98];

  return {
    setStation(id) {
      const idx = RADIO_STATIONS.findIndex((s) => s.id === id);
      stationIdx = idx < 0 ? 0 : idx;
      noteTimer = 0;
      broadcastTimer = 3;
      if (stationIdx !== 0) playStaticSweep();
      return RADIO_STATIONS[stationIdx];
    },
    current: () => RADIO_STATIONS[stationIdx],
    tick(dt) {
      const g = ensureGain();
      if (g) g.out.gain.setTargetAtTime(stationIdx === 0 ? 0 : 0.14, g.ctx.currentTime, 0.15);
      if (stationIdx === 0 || !g) return;

      noteTimer -= dt;
      if (noteTimer <= 0) {
        step++;
        if (stationIdx === 1) { noteTimer = 1.6; playTone(step % 2 === 0 ? 660 : 440, 0.18, 'sine', 0.25); }
        else if (stationIdx === 2) { noteTimer = 0.55; playTone(MELODY_2[step % MELODY_2.length], 0.48, 'triangle', 0.35); }
        else if (stationIdx === 3) { noteTimer = 0.32; playTone(BASS_3[step % BASS_3.length], 0.25, 'sawtooth', 0.22); }
        else { noteTimer = 2.2; playTone(523.25 * (step % 3 === 0 ? 1.5 : 1), 0.9, 'sine', 0.18); }
      }

      broadcastTimer -= dt;
      if (broadcastTimer <= 0) {
        broadcastTimer = nextGap();
        const lines = RADIO_STATIONS[stationIdx].broadcasts;
        if (lines.length > 0) {
          onBroadcast?.(lines[broadcastIdx % lines.length]);
          broadcastIdx++;
        }
      }
    },
    dispose() {
      if (masterGain) { try { masterGain.disconnect(); } catch { /* already gone */ } masterGain = null; }
      stationIdx = 0;
    },
  };
}
