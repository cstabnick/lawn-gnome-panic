// Per-song effect inserts (SongSpec.fx): tape, chorus, phaser, tremolo, sweep, ping-pong, bass drive, crush, drum
// room, width and a lead doubler. build.ts puts each insert between a voice (or bus) and the rest of the Subsoil mix:
//   chord voice -> chord.input .. chord.output -> the chord route (high-pass, bus lowpass, reverb/echo sends)
//   lead voice  -> lead.input  .. lead.output  -> the lead route (and leadSend, when set, gets lead.output too)
//   bass voice  -> bass.input  .. bass.output  -> the bass gain
//   drum gain   -> drums.input .. drums.output -> the drum compressor
//   mix         -> master.input .. master.output -> the master lowpass
// An insert with nothing to do is a single unity Gain (input === output), so a song with no fx sounds as before.
//
// Gain staging: every effect that changes the level on its own carries a makeup gain so switching it on stays within
// about 1 dB (tape: peaks given back; tremolo: its average dip; sweep: the closed half; double and drive: the sum is
// scaled down). Synced rates come from the song's bpm in seconds (a quarter is 60 / bpm).
import type * as ToneNS from 'tone';
import type { Keep, Tone } from '@lawn/music';
import type { SongFx } from './spec';

export interface Insert {
  readonly input: ToneNS.InputNode;
  readonly output: ToneNS.ToneAudioNode;
}

export interface SongInserts {
  readonly chord: Insert;
  readonly lead: Insert;
  readonly bass: Insert;
  readonly drums: Insert;
  readonly master: Insert;
  /** A send target fed from lead.output (the ping-pong delay), or null. Its return goes to master.input itself. */
  readonly leadSend: ToneNS.InputNode | null;
}

/** A pass-through insert: one unity gain. */
export function thru(T: Tone, keep: Keep): Insert {
  const g = keep(new T.Gain(1));
  return { input: g, output: g };
}

type Node = ToneNS.ToneAudioNode;

/** Connects nodes in a row behind a unity input gain. */
function series(T: Tone, keep: Keep, nodes: readonly Node[]): Insert {
  const head = keep(new T.Gain(1));
  let prev: Node = head;
  for (const n of nodes) { prev.connect(n); prev = n; }
  return { input: head, output: prev };
}

/** dry * (1 - wet) + wet * (the chain). */
function blend(T: Tone, keep: Keep, wetChain: readonly Node[], wet: number): Insert {
  const input = keep(new T.Gain(1));
  const out = keep(new T.Gain(1));
  const dry = keep(new T.Gain(1 - wet));
  const wetG = keep(new T.Gain(wet));
  input.connect(dry); dry.connect(out);
  let prev: Node = input;
  for (const n of wetChain) { prev.connect(n); prev = n; }
  prev.connect(wetG); wetG.connect(out);
  return { input, output: out };
}

/** Joins inserts end to end. */
function join(parts: readonly Insert[], T: Tone, keep: Keep): Insert {
  if (parts.length === 0) return thru(T, keep);
  for (let i = 0; i + 1 < parts.length; i++) parts[i].output.connect(parts[i + 1].input);
  return { input: parts[0].input, output: parts[parts.length - 1].output };
}

const single = (n: Node): Insert => ({ input: n as unknown as ToneNS.InputNode, output: n });
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Soft tape saturation: tanh with a little asymmetry (even harmonics), small-signal gain exactly 1. */
function tapeShaper(T: Tone, keep: Keep, tape: number): Node {
  const g = 1 + 2 * tape;
  const b = 0.12 * tape;
  const bias = Math.tanh(b);
  const slope = g * (1 - bias * bias);
  const ws = keep(new T.WaveShaper((x: number) => (Math.tanh(g * x + b) - bias) / slope, 4096));
  ws.oversample = '2x';
  return ws;
}

function masterInsert(T: Tone, keep: Keep, fx: SongFx): Insert {
  const parts: Insert[] = [];
  if (fx.tape) {
    const tape = clamp01(fx.tape);
    parts.push(blend(T, keep, [tapeShaper(T, keep, tape)], 0.15 + 0.5 * tape));
    // Tape roll-off: a gentle high shelf, up to -6 dB above 6 kHz; the makeup gain gives back the peaks the saturator took.
    parts.push(single(keep(new T.EQ3({ low: 0, mid: 0, high: -1.5 * tape * 4, highFrequency: 6000 }))));
    parts.push(single(keep(new T.Gain(1 + 0.12 * tape))));
  }
  if (fx.width) {
    const w = clamp01(fx.width);
    // Split at 200 Hz: the lows go mono, everything above gets a mid/side balance. Tone's StereoWidener scales the mid
    // by 2(1 - width), which hollows out the centre (the lead, the kick), so the side is raised and the mid dips a hair.
    const input = keep(new T.Gain(1));
    const out = keep(new T.Gain(1));
    const low = keep(new T.Filter({ type: 'lowpass', frequency: 200, rolloff: -24 }));
    const mono = keep(new T.Mono());
    const inv = keep(new T.Gain(-1));
    const high = keep(new T.Gain(1)); // input minus the lows: an exact complement, so the split sums flat
    const split = keep(new T.MidSideSplit());
    const merge = keep(new T.MidSideMerge());
    const midG = keep(new T.Gain(1 - 0.12 * w));
    const sideG = keep(new T.Gain(1 + 0.9 * w));
    input.connect(low); low.connect(mono); mono.connect(out);
    low.connect(inv); inv.connect(high); input.connect(high);
    high.connect(split);
    split.mid.connect(midG); midG.connect(merge.mid);
    split.side.connect(sideG); sideG.connect(merge.side);
    // The voices are mono, so there is little side to raise: make some. A short delayed copy of the mid goes into the
    // side (L = M + kD, R = M - kD), complementary comb filters that decorrelate the channels and cancel exactly when a
    // phone sums them to mono.
    const decor = keep(new T.Delay(0.011));
    const decorG = keep(new T.Gain(0.35 * w));
    split.mid.connect(decor); decor.connect(decorG); decorG.connect(merge.side);
    merge.connect(out);
    parts.push({ input, output: out });
  }
  return join(parts, T, keep);
}

function chordInsert(T: Tone, keep: Keep, fx: SongFx, bpm: number): Insert {
  const quarter = 60 / bpm;
  const nodes: Node[] = [];
  if (fx.phaser) nodes.push(keep(new T.Phaser({ frequency: 0.25, octaves: 3, baseFrequency: 400, wet: clamp01(fx.phaser) })));
  if (fx.chorus) nodes.push(keep(new T.Chorus({ frequency: 1.5, delayTime: 3.5, depth: 0.6, wet: clamp01(fx.chorus) }).start()));
  if (fx.tremolo) {
    const hz = { '4n': 1, '8n': 2, '8t': 3, '16n': 4 }[fx.tremolo] / quarter;
    nodes.push(keep(new T.Tremolo({ frequency: hz, depth: 0.45 }).start()));
    nodes.push(keep(new T.Gain(1.25))); // a 0.45-deep tremolo averages about -2 dB
  }
  if (fx.sweepBars) {
    const bar = 4 * quarter;
    nodes.push(keep(new T.AutoFilter({ frequency: 1 / (fx.sweepBars * bar), baseFrequency: 300, octaves: 4, wet: 0.6 }).start()));
    nodes.push(keep(new T.Gain(1.15))); // the closed half of the sweep is darker
  }
  return nodes.length ? series(T, keep, nodes) : thru(T, keep);
}

function leadInsert(T: Tone, keep: Keep, fx: SongFx): Insert {
  if (!fx.leadDouble) return thru(T, keep);
  const d = clamp01(fx.leadDouble);
  const norm = Math.sqrt(1 + (0.6 * d) ** 2);
  const input = keep(new T.Gain(1));
  const out = keep(new T.Gain(1));
  // A copy 12-18 ms late, its delay drifting slowly (a chorused double), mixed under the lead at 0.6 * d.
  const dry = keep(new T.Gain(1 / norm));
  const delay = keep(new T.Delay({ maxDelay: 0.05, delayTime: 0.015 }));
  const lfo = keep(new T.LFO({ frequency: 0.35, min: 0.012, max: 0.018 }));
  const hp = keep(new T.Filter({ type: 'highpass', frequency: 200 }));
  const copy = keep(new T.Gain((0.6 * d) / norm));
  lfo.connect(delay.delayTime); lfo.start();
  input.connect(dry); dry.connect(out);
  input.connect(hp); hp.connect(delay); delay.connect(copy); copy.connect(out);
  return { input, output: out };
}

function bassInsert(T: Tone, keep: Keep, fx: SongFx): Insert {
  if (!fx.bassDrive) return thru(T, keep);
  const d = clamp01(fx.bassDrive);
  const input = keep(new T.Gain(1));
  const mix = keep(new T.Gain(1 / (1 + 0.25 * d)));
  const lp = keep(new T.Filter({ type: 'lowpass', frequency: 2500, rolloff: -12 }));
  // The clean bass keeps its fundamental; a driven copy, high-passed so it adds only harmonics, rides under it.
  const hp = keep(new T.Filter({ type: 'highpass', frequency: 150 }));
  const dist = keep(new T.Distortion({ distortion: 0.2 + 0.5 * d, oversample: '2x', wet: 1 }));
  const wetG = keep(new T.Gain(0.6 * d));
  input.connect(mix);
  input.connect(hp); hp.connect(dist); dist.connect(wetG); wetG.connect(mix);
  mix.connect(lp);
  return { input, output: lp };
}

function drumsInsert(T: Tone, keep: Keep, fx: SongFx): Insert {
  const parts: Insert[] = [];
  if (fx.crush) {
    const c = clamp01(fx.crush);
    const crusher = keep(new T.BitCrusher(Math.round(12 - 6 * c)));
    parts.push(blend(T, keep, [crusher], 0.3 + 0.5 * c));
    parts.push(single(keep(new T.Filter({ type: 'lowpass', frequency: 18000 - 11000 * c, rolloff: -12 }))));
  }
  let body = join(parts, T, keep);
  if (fx.drumRoom) {
    const r = clamp01(fx.drumRoom);
    const input = keep(new T.Gain(1));
    const out = keep(new T.Gain(1 / (1 + 0.15 * r)));
    const hp = keep(new T.Filter({ type: 'highpass', frequency: 400 }));
    const verb = keep(new T.Reverb({ decay: 0.6, preDelay: 0.008 }));
    const send = keep(new T.Gain(r * 0.5));
    input.connect(body.input); body.output.connect(out);
    body.output.connect(hp); hp.connect(verb); verb.connect(send); send.connect(out);
    body = { input, output: out };
  }
  return body;
}

/** Builds the inserts for one song. `bpm` is the song's tempo (for synced rates); never throws. */
export function makeSongInserts(T: Tone, keep: Keep, fx: SongFx | undefined, bpm: number): SongInserts {
  const safe = (make: (f: SongFx) => Insert): Insert => {
    if (!fx) return thru(T, keep);
    try { return make(fx); } catch { return thru(T, keep); }
  };
  const master = safe((f) => masterInsert(T, keep, f));
  let leadSend: ToneNS.InputNode | null = null;
  if (fx?.pingPong) {
    try {
      const p = clamp01(fx.pingPong);
      const send = keep(new T.Gain(1));
      const hp = keep(new T.Filter({ type: 'highpass', frequency: 300 }));
      const pp = keep(new T.PingPongDelay({ delayTime: 0.75 * (60 / bpm), feedback: 0.35, wet: 1 }));
      const lp = keep(new T.Filter({ type: 'lowpass', frequency: 3500 }));
      const ret = keep(new T.Gain(p * 0.5));
      send.connect(hp); hp.connect(pp); pp.connect(lp); lp.connect(ret); ret.connect(master.input);
      leadSend = send;
    } catch { leadSend = null; }
  }
  return {
    chord: safe((f) => chordInsert(T, keep, f, bpm)),
    lead: safe((f) => leadInsert(T, keep, f)),
    bass: safe((f) => bassInsert(T, keep, f)),
    drums: safe((f) => drumsInsert(T, keep, f)),
    master,
    leadSend,
  };
}
