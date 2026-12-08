// The auto-DJ deck: plays Turfton FM songs back to back on the one Tone transport, with the transitions profile.ts
// plans (cut, crossfade, beatmatch, filterSwap, echoOut, dropIn). Each song is its own channel from build.ts
// (createSongChannel), scheduled in transport ticks so a tempo glide carries both songs together, and disposed once
// it is out. The blends follow the Subsoil set's craft (packages/music/src/themes/undergroundSet.ts): highs and drums
// first, the bass swap in one bar at the midpoint, the leaving song's mids and highs last, an echo send up as a layer goes.
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';
import { createSongChannel } from '../music/build';
import type { SongChannel } from '../music/build';
import type { SongSpec } from '../music/spec';
import type { Deck, DeckOpts, Transition } from './types';

/**
 * The first bar (`align: 'bar'`) or 4-bar phrase (`'phrase'`) line of a song at or after `nowTick`, in transport
 * ticks. `originTick` is where the song's bar 0 sits; the line is measured from it, never from the transport's meter.
 */
export function nextAlignTick(originTick: number, barTicks: number, nowTick: number, align: 'bar' | 'phrase'): number {
  const unit = align === 'phrase' ? barTicks * 4 : barTicks;
  const n = Math.max(0, Math.ceil((nowTick - originTick) / unit));
  return Math.round(originTick + n * unit);
}

/** Seconds a run of ticks lasts while the tempo glides linearly from bpmA to bpmB (equal bpm: a steady tempo). */
export function ticksToSeconds(ticks: number, ppq: number, bpmA: number, bpmB: number = bpmA): number {
  return (ticks * 60) / (ppq * ((bpmA + bpmB) / 2));
}

/** How far ahead of now a blend may start: time to build the incoming channel and for Tone's look-ahead. */
const LEAD_SECONDS = 0.35;
/** How long an outgoing channel lives after its last tick (reverb and echo tails ring out). */
const TAIL_SECONDS = 6;

const OVERLAPPING = new Set<string>(['crossfade', 'beatmatch', 'filterSwap']);

const curve = (fn: (x: number) => number): number[] => Array.from({ length: 33 }, (_, i) => fn(i / 32));

export function buildRadioDeck(T: Tone, keep: Keep, out: ToneNS.Volume, first: SongSpec, opts: DeckOpts = {}): Deck {
  const transport = T.getTransport();
  const PPQ = transport.PPQ;
  let curSpec = first;
  let cur: SongChannel | null = null;
  let mixing = false;
  let disposed = false;
  const live = new Set<SongChannel>();
  const eventIds: number[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const nodes: { dispose(): unknown }[] = [];
  const own = <V extends { dispose(): unknown }>(x: V): V => { nodes.push(x); return x; };

  transport.bpm.value = first.bpm;

  // ----- the deck's throw bus: echo into reverb, both high-passed, shared by every outgoing song
  let throwIn: ToneNS.Gain | null = null;
  let throwDelay: ToneNS.FeedbackDelay | null = null;
  try {
    const barSec0 = (60 / first.bpm) * (first.meter === 3 ? 3 : 4);
    const outHp = own(new T.Filter(250, 'highpass')).connect(out);
    const rev = own(new T.Reverb({ decay: 4, preDelay: 0.02, wet: 1 })).connect(outHp);
    throwDelay = own(new T.FeedbackDelay({ delayTime: barSec0 * 0.375, feedback: 0.55, wet: 1 })).connect(rev);
    const inHp = own(new T.Filter(250, 'highpass')).connect(throwDelay);
    throwIn = own(new T.Gain(1)).connect(inHp);
  } catch (err) {
    console.warn('[radio] could not build the throw bus', err);
  }

  /** Disposes a channel after its tail, unless the deck is disposed first. */
  const later = (seconds: number, fn: () => void): void => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (disposed) return;
      try { fn(); } catch { /* ignore */ }
    }, Math.max(0, seconds) * 1000);
    timers.add(id);
  };
  const release = (ch: SongChannel, seconds: number): void => {
    later(seconds, () => { live.delete(ch); ch.dispose(); });
  };

  try {
    const offset = opts.offsetSeconds ?? 0;
    const barSeconds = (15 / first.bpm) * (first.meter === 3 ? 12 : 16);
    cur = createSongChannel(T, out, first, { intro: offset < barSeconds, startSeconds: offset });
    live.add(cur);
    cur.start(0, 0);
  } catch (err) {
    console.warn('[radio] could not build song', first.title, err);
  }

  keep({
    dispose() {
      disposed = true;
      for (const id of eventIds) { try { transport.clear(id); } catch { /* ignore */ } }
      for (const id of timers) clearTimeout(id);
      timers.clear();
      for (const ch of live) { try { ch.dispose(); } catch { /* ignore */ } }
      live.clear();
      for (const n of nodes) { try { n.dispose(); } catch { /* ignore */ } }
    },
  });

  /** A short white-noise crash at `time`. */
  const crashAt = (time: number): void => {
    try {
      const hp = new T.Filter(3500, 'highpass').connect(out);
      const n = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 0.3 } }).connect(hp);
      n.volume.value = -14;
      n.triggerAttackRelease(1.2, time, 0.7);
      later(Math.max(0, time - T.now()) + 3, () => { n.dispose(); hp.dispose(); });
    } catch { /* ignore */ }
  };
  /** A noise riser from `time` for `seconds`: a bandpass sweep 500 -> 5000 Hz. */
  const riserAt = (time: number, seconds: number): void => {
    try {
      const bp = new T.Filter({ frequency: 500, type: 'bandpass', Q: 1.2 }).connect(out);
      const g = new T.Gain(0).connect(bp);
      const n = new T.Noise('white').connect(g);
      n.volume.value = -10;
      bp.frequency.setValueAtTime(500, time);
      bp.frequency.exponentialRampToValueAtTime(5000, time + seconds);
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(0.5, time + seconds);
      g.gain.setValueAtTime(0, time + seconds + 0.02);
      n.start(time).stop(time + seconds + 0.05);
      later(Math.max(0, time - T.now()) + seconds + 2, () => { n.dispose(); g.dispose(); bp.dispose(); });
    } catch { /* ignore */ }
  };

  /** The hard fallback (and the cut): outgoing off at the line, incoming on at full level. */
  const hardCut = (outCh: SongChannel, inCh: SongChannel, startTick: number, time: number, next: SongSpec): void => {
    try { outCh.stop(startTick); } catch { /* ignore */ }
    outCh.fader.gain.cancelScheduledValues(time);
    outCh.fader.gain.setValueAtTime(0, time);
    inCh.fader.gain.cancelScheduledValues(time);
    inCh.fader.gain.setValueAtTime(1, time);
    inCh.bassKill.gain.setValueAtTime(1, time);
    inCh.hp.frequency.setValueAtTime(10, time);
    inCh.lp.frequency.setValueAtTime(20000, time);
    transport.bpm.setValueAtTime(next.bpm, time);
  };

  return {
    get current() { return curSpec; },
    get mixing() { return mixing; },
    queue(next: SongSpec, tr: Transition): number {
      if (mixing || disposed || !cur) return -1;
      const outCh = cur;
      let inCh: SongChannel | null = null;
      try {
        const bpmNow = transport.bpm.value;
        const earliest = transport.ticks + Math.round((LEAD_SECONDS * PPQ * bpmNow) / 60);
        const startTick = nextAlignTick(outCh.originTick, outCh.barTicks, earliest, tr.align);
        const kind = tr.kind;
        const barSecOut = ticksToSeconds(outCh.barTicks, PPQ, bpmNow);
        const bars = Math.max(1, Math.round(tr.bars));
        const blendTicks = kind === 'dropIn' ? outCh.barTicks : bars * outCh.barTicks;
        const overlapping = OVERLAPPING.has(kind) || kind === 'dropIn';
        const endTick = overlapping ? startTick + blendTicks : startTick;

        const incoming = createSongChannel(T, out, next, { intro: false });
        inCh = incoming;
        live.add(incoming);
        incoming.fader.gain.value = 0;
        if (kind === 'beatmatch') incoming.hp.frequency.value = 400;
        if (kind === 'beatmatch' || kind === 'filterSwap') incoming.bassKill.gain.value = 0;
        if (kind === 'filterSwap') incoming.lp.frequency.value = 300;
        if (throwIn && (kind === 'echoOut' || kind === 'filterSwap')) {
          outCh.connectThrow(throwIn);
          if (throwDelay) throwDelay.delayTime.value = barSecOut * 0.375;
        }
        incoming.start(startTick, 0);
        mixing = true;

        // The echo throw opens a bar before the line; a riser builds over that bar.
        const preTick = Math.max(startTick - outCh.barTicks, transport.ticks + 1);
        if ((kind === 'echoOut' && throwIn) || tr.accent === 'riser') {
          eventIds.push(transport.scheduleOnce((t) => {
            try {
              const span = ticksToSeconds(startTick - preTick, PPQ, transport.bpm.value);
              if (kind === 'echoOut' && throwIn) {
                outCh.throwSend.gain.setValueAtTime(0, t);
                outCh.throwSend.gain.linearRampToValueAtTime(tr.throw, t + span);
              }
              if (tr.accent === 'riser') riserAt(t, span);
            } catch { /* ignore */ }
          }, `${preTick}i`));
        }

        eventIds.push(transport.scheduleOnce((time) => {
          if (disposed) return;
          const bpm0 = transport.bpm.value;
          const D = overlapping ? ticksToSeconds(blendTicks, PPQ, bpm0, next.bpm) : 0;
          try {
            if (overlapping) transport.bpm.rampTo(next.bpm, D, time);
            else transport.bpm.setValueAtTime(next.bpm, time);
            const bs = barSecOut;
            const mid = time + D / 2;
            const swap = (): void => {
              // the basses trade places inside one bar at the midpoint
              const a = Math.max(time, mid - bs / 8);
              const b = a + bs / 4;
              incoming.bassKill.gain.setValueAtTime(0, a);
              incoming.bassKill.gain.linearRampToValueAtTime(1, b);
              outCh.bassKill.gain.setValueAtTime(1, a);
              outCh.bassKill.gain.linearRampToValueAtTime(0, b);
            };
            switch (kind) {
              case 'cut':
                hardCut(outCh, incoming, startTick, time, next);
                break;
              case 'crossfade':
                incoming.fader.gain.setValueCurveAtTime(curve((x) => Math.sin(x * Math.PI / 2)), time, D);
                outCh.fader.gain.setValueCurveAtTime(curve((x) => Math.cos(x * Math.PI / 2)), time, D);
                outCh.stop(endTick);
                break;
              case 'beatmatch':
                incoming.hp.frequency.setValueAtTime(400, time);
                incoming.hp.frequency.exponentialRampToValueAtTime(10, time + D * 0.6);
                incoming.fader.gain.setValueAtTime(0, time);
                incoming.fader.gain.linearRampToValueAtTime(1, time + D * 0.4);
                swap();
                outCh.lp.frequency.setValueAtTime(20000, time + D * 0.6);
                outCh.lp.frequency.exponentialRampToValueAtTime(800, time + D);
                outCh.fader.gain.setValueAtTime(1, time + D * 0.9);
                outCh.fader.gain.linearRampToValueAtTime(0, time + D);
                outCh.stop(endTick);
                break;
              case 'filterSwap':
                incoming.fader.gain.setValueAtTime(1, time);
                incoming.lp.frequency.setValueAtTime(300, time);
                incoming.lp.frequency.exponentialRampToValueAtTime(20000, time + D);
                outCh.hp.frequency.setValueAtTime(10, time);
                outCh.hp.frequency.exponentialRampToValueAtTime(1200, time + D);
                swap();
                outCh.throwSend.gain.setValueAtTime(0, Math.max(time, time + D - bs));
                outCh.throwSend.gain.linearRampToValueAtTime(tr.throw, time + D);
                outCh.stop(endTick);
                break;
              case 'echoOut':
                incoming.fader.gain.setValueAtTime(1, time);
                outCh.fader.gain.setValueAtTime(0, time);
                outCh.stop(startTick);
                break;
              case 'dropIn':
                incoming.fader.gain.setValueAtTime(1, time);
                outCh.fader.gain.setValueAtTime(1, time);
                outCh.fader.gain.linearRampToValueAtTime(0, time + D);
                outCh.stop(endTick);
                break;
            }
            if (tr.accent === 'crash') crashAt(time);
          } catch (err) {
            console.warn('[radio] transition failed, cutting', err);
            try { hardCut(outCh, incoming, startTick, time, next); } catch { /* ignore */ }
          }
          curSpec = next;
          cur = incoming;
          try { opts.onSwitch?.(next, tr.kind); } catch { /* ignore */ }
          release(outCh, Math.max(0, time - T.now()) + D + TAIL_SECONDS);
          later(Math.max(0, time - T.now()) + D + TAIL_SECONDS, () => { mixing = false; });
        }, `${startTick}i`));

        return ((startTick - transport.ticks) / PPQ) * (60 / bpmNow);
      } catch (err) {
        console.warn('[radio] could not queue', next.title, err);
        mixing = false;
        if (inCh) { live.delete(inCh); try { inCh.dispose(); } catch { /* ignore */ } }
        return -1;
      }
    },
  };
}
