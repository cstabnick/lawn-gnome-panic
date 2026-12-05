// Campy Classics: cheesy, over-the-top sound effects synthesized with the Web Audio API.
// No samples, no libraries. Every source node is stopped, so nothing loops forever.

/** Every campy sound, in panel order. */
export const CAMPY_IDS = [
  'sad-trombone',
  'rimshot',
  'slide-whistle-up',
  'slide-whistle-down',
  'boing',
  'kazoo-fanfare',
  'duck-quack',
  'air-horn',
  'wolf-whistle',
  'crickets',
  'dun-dun-dunn',
  'ta-da',
  'cuckoo',
  'squeaky-toy',
  'whoopee',
  'drumroll',
  'applause',
  'record-scratch',
  'wrong-buzzer',
  'ding-ding',
  'harp-gliss',
  'spooky-theremin',
  'banana-slip',
  'gnome-giggle',
] as const;

export type CampyId = (typeof CAMPY_IDS)[number];

interface Graph {
  c: AudioContext;
  out: GainNode;
  buf: AudioBuffer;
}

type Recipe = (c: AudioContext, out: AudioNode, buf: AudioBuffer, t: number) => void;

/** Silence level for exponential ramps (they cannot ramp to or from zero). */
const FLOOR = 0.0001;

let graph: Graph | null = null;

/** Creates the context, master gain, compressor and shared noise on first use; resumes it when suspended. */
function ensure(): Graph {
  if (!graph) {
    const c = new AudioContext();
    const out = c.createGain();
    out.gain.value = 0.8;
    const comp = c.createDynamicsCompressor();
    out.connect(comp);
    comp.connect(c.destination);

    // Two seconds of white noise, shared by every noise-based sound.
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;

    graph = { c, out, buf };
  }
  if (graph.c.state === 'suspended') graph.c.resume().catch(() => {});
  return graph;
}

/** Plays a campy sound once, now. Never throws: a sound that cannot play must not break the panel. */
export function playCampy(id: CampyId): void {
  try {
    const { c, out, buf } = ensure();
    RECIPES[id](c, out, buf, c.currentTime);
  } catch {
    // Audio is unavailable here; stay silent.
  }
}

/** Oscillator that runs from t until stop. Caller connects it. */
function osc(c: AudioContext, type: OscillatorType, f: number, t: number, stop: number): OscillatorNode {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.start(t);
  o.stop(stop);
  return o;
}

/** Looping white noise from the shared buffer, from a random offset, until stop. Caller connects it. */
function hiss(c: AudioContext, buf: AudioBuffer, t: number, stop: number): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.start(t, Math.random() * 1.5);
  s.stop(stop);
  return s;
}

/**
 * Exponential envelope on a gain: starts at `from` at t, then reaches each [dt, level] point
 * (dt in seconds after t). Levels are floored so the ramps stay valid.
 */
function shape(g: GainNode, t: number, pts: Array<[number, number]>, from = FLOOR): GainNode {
  g.gain.setValueAtTime(from, t);
  for (const [dt, level] of pts) g.gain.exponentialRampToValueAtTime(Math.max(level, FLOOR), t + dt);
  return g;
}

/** Pitch automation: the first point (dt 0) is set at once, the rest ramp to their Hz value. */
function pitch(p: AudioParam, t: number, pts: Array<[number, number]>, linear = false): void {
  for (const [dt, hz] of pts) {
    if (dt === 0) p.setValueAtTime(hz, t);
    else if (linear) p.linearRampToValueAtTime(hz, t + dt);
    else p.exponentialRampToValueAtTime(hz, t + dt);
  }
}

/**
 * Sine LFO into an AudioParam (vibrato, tremolo, wobble), from t until stop.
 * Returns its depth gain so the caller can shape the depth over time.
 */
function lfo(c: AudioContext, target: AudioParam, t: number, stop: number, rate: number, depth: number): GainNode {
  const l = c.createOscillator();
  l.frequency.value = rate;
  const d = c.createGain();
  d.gain.value = depth;
  l.connect(d);
  d.connect(target);
  l.start(t);
  l.stop(stop);
  return d;
}

/** Biquad filter wired to dest. Caller connects its sources to the returned node. */
function filt(c: AudioContext, type: BiquadFilterType, f: number, q: number, dest: AudioNode): BiquadFilterNode {
  const b = c.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(dest);
  return b;
}

/** One oscillator with a simple attack-and-decay envelope, wired to dest. Returns the oscillator. */
function voice(
  c: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  f: number,
  t: number,
  dur: number,
  peak: number,
  attack = 0.01,
): OscillatorNode {
  const o = osc(c, type, f, t, t + dur);
  const g = shape(c.createGain(), t, [
    [attack, peak],
    [dur * 0.6, peak * 0.6],
    [dur, FLOOR],
  ]);
  o.connect(g);
  g.connect(dest);
  return o;
}

/** Oscillator whose pitch glides through pts (dt, Hz), with a short attack and a fade, wired to dest. */
function glide(
  c: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  t: number,
  pts: Array<[number, number]>,
  dur: number,
  peak: number,
  opts: { linear?: boolean; vib?: [number, number] } = {},
): OscillatorNode {
  const o = osc(c, type, pts[0][1], t, t + dur);
  pitch(o.frequency, t, pts, opts.linear);
  const g = shape(c.createGain(), t, [
    [0.02, peak],
    [dur - 0.04, peak * 0.8],
    [dur, FLOOR],
  ]);
  o.connect(g);
  g.connect(dest);
  if (opts.vib) lfo(c, o.frequency, t, t + dur, opts.vib[0], opts.vib[1]);
  return o;
}

/** Several voices on one chord, wired to dest. */
function chord(c: AudioContext, dest: AudioNode, freqs: number[], t: number, dur: number, peak: number): void {
  for (const f of freqs) voice(c, dest, 'sawtooth', f, t, dur, peak / freqs.length, 0.01);
}

/** Electric-bell ding: a sine plus a 2.76x inharmonic partial, both decaying. */
function ding(c: AudioContext, out: AudioNode, t: number, f: number, peak: number): void {
  const a = osc(c, 'sine', f, t, t + 1.3);
  const ga = shape(c.createGain(), t, [
    [0.004, peak],
    [1.2, FLOOR],
  ]);
  a.connect(ga);
  ga.connect(out);

  const b = osc(c, 'sine', f * 2.76, t, t + 0.6);
  const gb = shape(c.createGain(), t, [
    [0.004, peak * 0.3],
    [0.5, FLOOR],
  ]);
  b.connect(gb);
  gb.connect(out);
}

function midiHz(m: number): number {
  return 440 * 2 ** ((m - 69) / 12);
}

const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];

const RECIPES: Record<CampyId, Recipe> = {
  'sad-trombone': (c, out, _buf, t) => {
    const lp = filt(c, 'lowpass', 1200, 1, out);
    const notes: Array<[number, number]> = [
      [233.08, 0.35],
      [220, 0.35],
      [207.65, 0.35],
      [196, 1.2],
    ];
    let nt = t;
    for (let i = 0; i < notes.length; i++) {
      const [f, dur] = notes[i];
      const o = osc(c, 'sawtooth', f, nt, nt + dur);
      const g = shape(c.createGain(), nt, [
        [0.03, 0.5],
        [dur - 0.04, 0.4],
        [dur, FLOOR],
      ]);
      o.connect(g);
      g.connect(lp);
      // The last, long note gets the wide vibrato.
      if (i === notes.length - 1) lfo(c, o.frequency, nt, nt + dur, 5.5, 14);
      nt += dur;
    }
  },

  rimshot: (c, out, buf, t) => {
    // Two tom thumps, then a noise crash with a long highpass tail.
    const thumps: Array<[number, number]> = [
      [0, 180],
      [0.3, 140],
    ];
    for (const [dt, f] of thumps) glide(c, out, 'sine', t + dt, [[0, f], [0.25, f * 0.5]], 0.3, 0.9);

    const hp = filt(c, 'highpass', 6000, 0.7, out);
    const crash = hiss(c, buf, t + 0.6, t + 2.2);
    const g = shape(c.createGain(), t + 0.6, [
      [0.003, 0.5],
      [1.5, FLOOR],
    ]);
    crash.connect(g);
    g.connect(hp);
  },

  'slide-whistle-up': (c, out, _buf, t) => {
    glide(c, out, 'sine', t, [[0, 400], [0.6, 1800]], 0.75, 0.5, { vib: [7, 15] });
  },

  'slide-whistle-down': (c, out, _buf, t) => {
    glide(c, out, 'sine', t, [[0, 1800], [0.6, 350]], 0.75, 0.5, { vib: [7, 15] });
  },

  boing: (c, out, _buf, t) => {
    const o = osc(c, 'triangle', 120, t, t + 0.9);
    pitch(o.frequency, t, [
      [0, 120],
      [0.18, 300],
      [0.5, 110],
    ]);
    // Fast wobble whose depth decays away.
    const depth = lfo(c, o.frequency, t, t + 0.9, 30, 40);
    shape(depth, t, [[0.8, 0.5]], 40);
    const g = shape(c.createGain(), t, [
      [0.003, 0.7],
      [0.85, FLOOR],
    ]);
    o.connect(g);
    g.connect(out);
  },

  'kazoo-fanfare': (c, out, buf, t) => {
    const bp = filt(c, 'bandpass', 1000, 3, out);
    // Ta-ta-ta-taaa: G4 G4 G4 C5.
    const notes: Array<[number, number]> = [
      [392, 0.18],
      [392, 0.18],
      [392, 0.18],
      [523.25, 0.7],
    ];
    let nt = t;
    for (const [f, dur] of notes) {
      glide(c, bp, 'sawtooth', nt, [[0, f]], dur, 0.3);
      nt += dur + 0.02;
    }
    // Breath noise under the buzz.
    const breath = hiss(c, buf, t, t + 1.4);
    const g = shape(c.createGain(), t, [
      [0.02, 0.06],
      [1.3, FLOOR],
    ]);
    breath.connect(g);
    g.connect(bp);
  },

  'duck-quack': (c, out, _buf, t) => {
    const bp = filt(c, 'bandpass', 1300, 6, out);
    for (const dt of [0, 0.32]) {
      glide(c, bp, 'sawtooth', t + dt, [
        [0, 470],
        [0.18, 420],
        [0.25, 300],
      ], 0.25, 0.6);
    }
  },

  'air-horn': (c, out, _buf, t) => {
    const lp = filt(c, 'lowpass', 2500, 0.7, out);
    const bursts: Array<[number, number]> = [
      [0, 0.3],
      [0.35, 0.3],
      [0.7, 0.9],
    ];
    for (const [dt, dur] of bursts) {
      const bt = t + dt;
      const g = shape(c.createGain(), bt, [
        [0.01, 0.2],
        [dur * 0.9, 0.18],
        [dur, FLOOR],
      ]);
      g.connect(lp);
      const parts: Array<[OscillatorType, number]> = [
        ['square', 466],
        ['square', 554],
        ['sawtooth', 470],
      ];
      for (const [type, f] of parts) {
        const o = osc(c, type, f, bt, bt + dur);
        o.connect(g);
      }
    }
  },

  'wolf-whistle': (c, out, _buf, t) => {
    glide(
      c,
      out,
      'sine',
      t,
      [
        [0, 900],
        [0.35, 2000],
        [0.45, 1900],
        [0.7, 2300],
        [1.0, 1700],
      ],
      1.0,
      0.5,
      { vib: [6, 20] },
    );
  },

  crickets: (c, out, _buf, t) => {
    // High sine in groups of three chirps, gated by the chirp envelope.
    const o = osc(c, 'sine', 4500, t, t + 3.0);
    const g = c.createGain();
    g.gain.setValueAtTime(FLOOR, t);
    for (let grp = 0; grp < 6; grp++) {
      for (let j = 0; j < 3; j++) {
        const s = t + grp * 0.5 + j * 0.12;
        g.gain.setValueAtTime(FLOOR, s);
        g.gain.exponentialRampToValueAtTime(0.25, s + 0.012);
        g.gain.exponentialRampToValueAtTime(FLOOR, s + 0.07);
      }
    }
    o.connect(g);
    g.connect(out);
  },

  'dun-dun-dunn': (c, out, _buf, t) => {
    const lp = filt(c, 'lowpass', 900, 1.5, out);
    const hits: Array<[number, number, number]> = [
      [0, 130.81, 0.25],
      [0.35, 155.56, 0.25],
      [0.7, 92.5, 1.6],
    ];
    for (let i = 0; i < hits.length; i++) {
      const [dt, f, dur] = hits[i];
      const ht = t + dt;
      const o = osc(c, 'sawtooth', f, ht, ht + dur);
      const g = shape(c.createGain(), ht, [
        [0.01, 0.5],
        [dur - 0.03, 0.35],
        [dur, FLOOR],
      ]);
      o.connect(g);
      g.connect(lp);
      // The long final note gets the tremolo.
      if (i === hits.length - 1) lfo(c, g.gain, ht, ht + dur, 7, 0.12);
    }
  },

  'ta-da': (c, out, _buf, t) => {
    const lp = filt(c, 'lowpass', 4000, 0.8, out);
    chord(c, lp, [523.25, 659.25, 783.99], t, 0.25, 0.5); // C5 triad
    chord(c, lp, [783.99, 987.77, 1174.66], t + 0.3, 1.3, 0.6); // G5 triad, held
  },

  cuckoo: (c, out, _buf, t) => {
    for (const base of [0, 1.2]) {
      const b = t + base;
      voice(c, out, 'sine', 659.25, b, 0.3, 0.5, 0.05); // cu (E5)
      voice(c, out, 'sine', 523.25, b + 0.3, 0.6, 0.5, 0.05); // ckoo (C5)
    }
  },

  'squeaky-toy': (c, out, _buf, t) => {
    const bp = filt(c, 'bandpass', 1400, 2, out);
    for (const dt of [0, 0.22]) {
      glide(c, bp, 'square', t + dt, [
        [0, 1000],
        [0.06, 1500],
        [0.14, 1100],
      ], 0.14, 0.3);
    }
  },

  whoopee: (c, out, _buf, t) => {
    const bp = filt(c, 'bandpass', 300, 2, out);
    const o = osc(c, 'sawtooth', 90, t, t + 0.8);
    lfo(c, o.frequency, t, t + 0.8, 25, 18); // fast wobble
    lfo(c, o.frequency, t, t + 0.8, 7, 10); // slower sag
    const g = shape(c.createGain(), t, [
      [0.03, 0.7],
      [0.8, FLOOR],
    ]);
    o.connect(g);
    g.connect(bp);
  },

  drumroll: (c, out, buf, t) => {
    // Two seconds of snare hits getting louder, then a cymbal crash.
    const hp = filt(c, 'highpass', 1500, 0.7, out);
    const roll = hiss(c, buf, t, t + 2.0);
    const gate = c.createGain();
    gate.gain.setValueAtTime(FLOOR, t);
    const hits = 50;
    for (let i = 0; i < hits; i++) {
      const h = t + i * 0.04;
      const peak = 0.15 + 0.5 * (i / hits);
      gate.gain.setValueAtTime(FLOOR, h);
      gate.gain.exponentialRampToValueAtTime(peak, h + 0.005);
      gate.gain.exponentialRampToValueAtTime(FLOOR, h + 0.03);
    }
    roll.connect(gate);
    gate.connect(hp);

    const cymbalAt = t + 2.0;
    const crash = hiss(c, buf, cymbalAt, cymbalAt + 1.6);
    const cg = shape(c.createGain(), cymbalAt, [
      [0.005, 0.6],
      [1.5, FLOOR],
    ]);
    crash.connect(cg);
    cg.connect(filt(c, 'bandpass', 6000, 0.7, out));
  },

  applause: (c, out, buf, t) => {
    // About 2.4 s of short bandpassed claps, swelling then fading.
    const bp = filt(c, 'bandpass', 1800, 0.8, out);
    const src = hiss(c, buf, t, t + 2.6);
    const gate = c.createGain();
    gate.gain.setValueAtTime(FLOOR, t);
    const claps = 60;
    for (let i = 0; i < claps; i++) {
      // Claps are 40 ms apart with up to 15 ms of jitter, so they never overlap.
      const at = t + i * 0.04 + Math.random() * 0.015;
      const amp = 0.15 + 0.5 * Math.sin(Math.PI * (i / claps));
      gate.gain.setValueAtTime(FLOOR, at);
      gate.gain.exponentialRampToValueAtTime(amp, at + 0.003);
      gate.gain.exponentialRampToValueAtTime(FLOOR, at + 0.02);
    }
    src.connect(gate);
    gate.connect(bp);
  },

  'record-scratch': (c, out, buf, t) => {
    // Noise through a bandpass that sweeps down, up, then down.
    const bp = filt(c, 'bandpass', 3000, 2, out);
    pitch(bp.frequency, t, [
      [0, 3000],
      [0.1, 300],
      [0.2, 2500],
      [0.3, 200],
    ]);
    const n = hiss(c, buf, t, t + 0.4);
    const g = shape(c.createGain(), t, [
      [0.01, 0.7],
      [0.35, 0.4],
      [0.4, FLOOR],
    ]);
    n.connect(g);
    g.connect(bp);
  },

  'wrong-buzzer': (c, out, _buf, t) => {
    for (const f of [110, 116]) voice(c, out, 'square', f, t, 0.8, 0.2, 0.01);
  },

  'ding-ding': (c, out, _buf, t) => {
    const dings: Array<[number, number]> = [
      [0, 880],
      [0.2, 987.77],
      [0.4, 1174.66],
    ];
    for (const [dt, f] of dings) ding(c, out, t + dt, f, 0.4);
  },

  'harp-gliss': (c, out, _buf, t) => {
    // Up two octaves on a major pentatonic, then back down.
    const down = PENTA.slice(1, -1).reverse();
    const seq = [...PENTA, ...down];
    for (let i = 0; i < seq.length; i++) {
      voice(c, out, 'triangle', midiHz(seq[i]), t + i * 0.025, 0.6, 0.22, 0.002);
    }
  },

  'spooky-theremin': (c, out, _buf, t) => {
    // Sine around 700 Hz with two slow wobbles, wandering roughly 500 to 900 Hz.
    const o = voice(c, out, 'sine', 700, t, 2.5, 0.4, 0.3);
    lfo(c, o.frequency, t, t + 2.5, 0.8, 180);
    lfo(c, o.frequency, t, t + 2.5, 0.27, 60);
  },

  'banana-slip': (c, out, buf, t) => {
    // Slide whistle up, a fast fall, then a thud.
    glide(c, out, 'sine', t, [[0, 500], [0.5, 1600]], 0.55, 0.4, { vib: [6, 15] });
    glide(c, out, 'sine', t + 0.55, [[0, 1600], [0.2, 200]], 0.25, 0.45);
    const th = t + 0.8;
    glide(c, out, 'sine', th, [[0, 150], [0.2, 40]], 0.3, 0.9);
    const lp = filt(c, 'lowpass', 600, 1, out);
    const n = hiss(c, buf, th, th + 0.2);
    const g = shape(c.createGain(), th, [
      [0.003, 0.6],
      [0.2, FLOOR],
    ]);
    n.connect(g);
    g.connect(lp);
  },

  'gnome-giggle': (c, out, _buf, t) => {
    // "hoo-hoo-hoo-hoo": a falling sawtooth through two vocal formants.
    const f1 = filt(c, 'bandpass', 400, 5, out);
    const f2 = filt(c, 'bandpass', 800, 5, out);
    const vocal = c.createGain();
    vocal.connect(f1);
    vocal.connect(f2);
    for (let i = 0; i < 4; i++) {
      glide(c, vocal, 'sawtooth', t + i * 0.22, [[0, 330], [0.18, 260]], 0.18, 0.4);
    }
  },
};
