// The vehicle engine voice runs on a fake AudioContext: no nodes at level 0, oscillators at 0.5, a pitch that rises with
// the level, and every oscillator stopped on dispose.
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine';

class FakeParam {
  value = 0;
  targets: number[] = [];
  setTargetAtTime(v: number): this {
    this.targets.push(v);
    this.value = v;
    return this;
  }
  get last(): number {
    return this.targets.length ? this.targets[this.targets.length - 1] : this.value;
  }
}

class FakeNode {
  connections: unknown[] = [];
  disconnected = false;
  connect(dest: unknown): unknown {
    this.connections.push(dest);
    return dest;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeSource extends FakeNode {
  frequency = new FakeParam();
  type = 'sine';
  buffer: unknown = null;
  loop = false;
  started = 0;
  stopped = 0;
  start(): void {
    this.started++;
  }
  stop(): void {
    this.stopped++;
  }
}

function fakeContext() {
  const oscillators: FakeSource[] = [];
  const sources: FakeSource[] = [];
  const gains: FakeGain[] = [];
  const filters: FakeFilter[] = [];
  const ctx = {
    sampleRate: 8000,
    currentTime: 0,
    createOscillator: () => { const o = new FakeSource(); oscillators.push(o); return o; },
    createBufferSource: () => { const s = new FakeSource(); sources.push(s); return s; },
    createGain: () => { const g = new FakeGain(); gains.push(g); return g; },
    createBiquadFilter: () => { const f = new FakeFilter(); filters.push(f); return f; },
    createBuffer: (_ch: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
  };
  const out = new FakeNode();
  return { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, oscillators, sources, gains, filters };
}

const running = (oscillators: FakeSource[]) => oscillators.filter((o) => o.started > 0 && o.stopped === 0);

describe('vehicle engine', () => {
  it('creates no nodes while the level is 0', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0, 0.1);
    engine.update(0, 0.1);
    expect(f.oscillators.length).toBe(0);
    expect(f.sources.length).toBe(0);
    expect(f.gains.length).toBe(0);
    expect(f.filters.length).toBe(0);
  });

  it('starts its oscillators at level 0.5 and routes them into the output', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.5, 0.016);
    expect(f.oscillators.length).toBe(3);
    for (const o of f.oscillators) expect(o.started).toBe(1);
    expect(running(f.oscillators).length).toBe(3);
    expect(f.gains.some((g) => g.connections.includes(f.out))).toBe(true);
    expect(f.oscillators.map((o) => o.type).sort()).toEqual(['sawtooth', 'sine', 'square']);
    engine.dispose();
  });

  it('raises the pitch as the level rises', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.1, 0.016);
    const saw = f.oscillators.find((o) => o.type === 'sawtooth')!;
    const low = saw.frequency.last;
    engine.update(1, 0.016);
    const high = saw.frequency.last;
    expect(high).toBeGreaterThan(low);
    expect(high).toBeCloseTo(160, 0);
    engine.dispose();
  });

  it('gets louder as the level rises, up to about 0.18 at full', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.5, 0.016);
    const body = f.gains.find((g) => g.connections.includes(f.out) && g.gain.last > 0)!;
    const half = body.gain.last;
    engine.update(1, 0.016);
    expect(body.gain.last).toBeGreaterThan(half);
    expect(body.gain.last).toBeCloseTo(0.18, 2);
    engine.dispose();
  });

  it('stops its nodes once the level has been 0 for a short fade, and they do not come back on their own', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.5, 0.016);
    engine.update(0, 0.1);
    expect(running(f.oscillators).length).toBe(3);
    engine.update(0, 0.5);
    expect(running(f.oscillators).length).toBe(0);
    engine.update(0, 0.5);
    expect(f.oscillators.length).toBe(3);
    engine.dispose();
  });

  it('dispose stops every oscillator and noise source it made', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.8, 0.016);
    expect(running(f.oscillators).length).toBe(3);
    engine.dispose();
    for (const o of f.oscillators) expect(o.stopped).toBeGreaterThan(0);
    for (const s of f.sources) expect(s.stopped).toBeGreaterThan(0);
    expect(() => engine.dispose()).not.toThrow();
  });

  it('builds fresh nodes after a fade-out, because a stopped source cannot be restarted', () => {
    const f = fakeContext();
    const engine = createEngine(f.ctx, f.out);
    engine.update(0.5, 0.016);
    engine.update(0, 1);
    engine.update(0.5, 0.016);
    expect(f.oscillators.length).toBe(6);
    expect(running(f.oscillators).length).toBe(3);
    engine.dispose();
  });
});
