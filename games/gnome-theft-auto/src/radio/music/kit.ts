// The radio's drum kits and texture beds (vinyl, tape, air), split out of build.ts. Every drum voice goes out through
// an isolator (createIsolator in @lawn/music) so a hit does not make the audio library walk the whole mix.
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';
import { createFx, createIsolator } from '@lawn/music';
import type { DrumKit, Texture } from './spec';

type Fx = ReturnType<typeof createFx>;

export interface Drums {
  kick(time: number, vel: number): void;
  snare(time: number, vel: number): void;
  hat(time: number, vel: number): void;
  open(time: number, vel: number): void;
}

/** A monophonic voice must not start a note before the last one started: nudge a late start forward. */
export const monoClock = (): ((t: number) => number) => {
  let last = -1;
  return (t) => (last = t > last ? t : last + 0.001);
};

/**
 * The drum kit: one set of voices per kit, all into the drum bus. Each voice keeps its own monophonic clock, and goes
 * out through `cut` (an isolator, see createSongChannel).
 */
export function makeDrums(
  T: Tone, keep: Keep, kit: Exclude<DrumKit, 'none'>, drums: ToneNS.Gain, fx: Fx,
  cut: (src: ToneNS.ToneAudioNode) => ToneNS.ToneAudioNode,
): Drums {
  const kickM = monoClock();
  const snareM = monoClock();
  const snareBodyM = monoClock();
  const hatM = monoClock();
  const openM = monoClock();
  const membrane = (octaves: number, decay: number, vol: number, pitchDecay: number): ToneNS.MembraneSynth => {
    const m = keep(new T.MembraneSynth({ pitchDecay, octaves, envelope: { attack: 0.001, decay, sustain: 0, release: 0.05 } }));
    m.volume.value = vol;
    return m;
  };
  const noise = (type: 'white' | 'pink', decay: number, attack: number, vol: number, dest: ToneNS.InputNode): ToneNS.NoiseSynth => {
    const n = keep(new T.NoiseSynth({ noise: { type }, envelope: { attack, decay, sustain: 0, release: 0.02 } }));
    n.volume.value = vol;
    cut(n).connect(dest);
    return n;
  };

  // kick
  let kick: ToneNS.MembraneSynth;
  switch (kit) {
    case 'break':
      kick = membrane(5, 0.3, -4, 0.05);
      cut(kick).connect(keep(new T.Distortion(0.15)).connect(drums));
      break;
    case 'rock':
      kick = membrane(5, 0.35, -4, 0.05);
      cut(kick).connect(drums);
      break;
    case 'brush':
      kick = membrane(3, 0.25, -16, 0.05);
      cut(kick).connect(drums);
      break;
    case 'soft':
      kick = membrane(2, 0.2, -18, 0.05);
      cut(kick).connect(drums);
      break;
  }

  // snare: a noise snare (with a body under it on the funk and rock kits), a brushed snare or a rim
  let snareNoise: ToneNS.NoiseSynth;
  let snareBody: ToneNS.MembraneSynth | null = null;
  switch (kit) {
    case 'break':
    case 'rock': {
      const bp = keep(new T.Filter({ frequency: 1500, type: 'bandpass' })).fan(drums, fx.snareSend);
      snareNoise = noise('white', 0.16, 0.001, -6, bp);
      snareBody = membrane(2, 0.09, -12, 0.012);
      cut(snareBody).connect(drums);
      break;
    }
    case 'brush':
      snareNoise = noise('pink', 0.22, 0.012, -20, keep(new T.Filter({ frequency: 2500, type: 'bandpass' })).connect(drums));
      break;
    case 'soft':
      snareNoise = noise('white', 0.02, 0.001, -20, keep(new T.Filter({ frequency: 3000, type: 'bandpass', Q: 4 })).connect(drums));
      break;
  }

  // hat
  let hat: ToneNS.NoiseSynth;
  switch (kit) {
    case 'break':
    case 'rock':
      hat = noise('white', 0.03, 0.001, -11, keep(new T.Filter(8000, 'highpass')).connect(drums));
      break;
    case 'brush':
      hat = noise('pink', 0.12, 0.001, -24, keep(new T.Filter(5000, 'highpass')).connect(drums));
      break;
    case 'soft':
      hat = noise('white', 0.05, 0.001, -24, keep(new T.Filter({ frequency: 7500, type: 'bandpass' })).connect(drums));
      break;
  }

  // open hat (the ride on the brush kit, a crash-like wash on rock, a shaker on soft)
  let openPlay: (t: number, v: number) => void;
  switch (kit) {
    case 'break': {
      const hp = keep(new T.Filter(7000, 'highpass')).fan(drums, keep(new T.Gain(0.15)).connect(fx.delay));
      const n = noise('white', 0.18, 0.001, -12, hp);
      openPlay = (t, v) => n.triggerAttackRelease(0.12, openM(t), v);
      break;
    }
    case 'rock': {
      const n = noise('white', 0.5, 0.001, -12, keep(new T.Filter(5000, 'highpass')).connect(drums));
      openPlay = (t, v) => n.triggerAttackRelease(0.12, openM(t), v);
      break;
    }
    case 'brush': {
      const ride = keep(new T.MetalSynth({
        envelope: { attack: 0.001, decay: 0.6, release: 0.2 }, harmonicity: 5.1, modulationIndex: 16, resonance: 5000, octaves: 1.2,
      }));
      ride.volume.value = -32;
      cut(ride).connect(drums);
      openPlay = (t, v) => ride.triggerAttackRelease(300, 0.3, openM(t), v);
      break;
    }
    case 'soft': {
      const n = noise('white', 0.12, 0.001, -24, keep(new T.Filter({ frequency: 7500, type: 'bandpass' })).connect(drums));
      openPlay = (t, v) => n.triggerAttackRelease(0.12, openM(t), v);
      break;
    }
  }

  return {
    kick: (t, v) => kick.triggerAttackRelease('C1', 0.3, kickM(t), v),
    snare: (t, v) => {
      snareNoise.triggerAttackRelease(0.16, snareM(t), v);
      snareBody?.triggerAttackRelease('E3', 0.1, snareBodyM(t), v);
    },
    hat: (t, v) => hat.triggerAttackRelease(0.03, hatM(t), v),
    open: (t, v) => openPlay(t, v),
  };
}

/** The bed under everything: vinyl crackle, tape hiss or moving air. */
export function makeTexture(T: Tone, keep: Keep, kind: Texture, dest: ToneNS.Gain): void {
  switch (kind) {
    case 'vinyl': {
      const hp = keep(new T.Filter(900, 'highpass')).connect(dest);
      const hiss = keep(new T.Noise('brown')).connect(hp);
      hiss.volume.value = -30;
      hiss.start();
      const crackle = keep(new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.006, sustain: 0, release: 0.01 } }));
      crackle.connect(createIsolator(T, keep).connect(dest));
      crackle.volume.value = -26;
      keep(new T.Loop((time) => {
        if (Math.random() < 0.12) crackle.triggerAttackRelease(0.006, time, 0.6);
      }, '16n')).start(0);
      return;
    }
    case 'tape': {
      const hp = keep(new T.Filter(3000, 'highpass')).connect(dest);
      const hiss = keep(new T.Noise('pink')).connect(hp);
      hiss.volume.value = -34;
      hiss.start();
      return;
    }
    case 'air': {
      const sweep = keep(new T.AutoFilter({ frequency: 0.05, baseFrequency: 400, octaves: 3 })).connect(dest);
      sweep.start();
      const air = keep(new T.Noise('pink')).connect(sweep);
      air.volume.value = -30;
      air.start();
      return;
    }
    case 'none':
      return;
  }
}
