import { describe, expect, it } from 'vitest';
import { applyBlend, blendPose, createProceduralLayer, newSeatLean, newSpring, seatLean, stepSpring } from './index';

const SPRING = { rate: 9, damping: 0.6, max: 0.04 };
const CFG = { fullDecel: 8, maxLean: 0.2 };

describe('stepSpring', () => {
  it('settles on the target', () => {
    const s = newSpring();
    for (let i = 0; i < 300; i++) stepSpring(s, 1, 1 / 60, SPRING);
    expect(s.value).toBeCloseTo(1, 3);
    expect(Math.abs(s.vel)).toBeLessThan(1e-3);
  });
  it('ignores dt <= 0 and survives a long frame', () => {
    const s = newSpring(0.5);
    expect(stepSpring(s, 1, 0, SPRING)).toBe(0.5);
    stepSpring(s, 1, 5, SPRING);
    expect(Number.isFinite(s.value)).toBe(true);
  });
});

describe('seatLean', () => {
  it('a stop leans forward, then settles', () => {
    const s = newSeatLean();
    let peak = 0;
    for (let i = 0; i < 30; i++) peak = Math.max(peak, seatLean(s, 10, 1 / 60, CFG));
    expect(peak).toBeGreaterThan(0.05);
    for (let i = 0; i < 400; i++) seatLean(s, 0, 1 / 60, CFG);
    expect(Math.abs(s.value)).toBeLessThan(1e-3);
  });
  it('no motion keeps it at zero', () => {
    const s = newSeatLean();
    for (let i = 0; i < 100; i++) expect(seatLean(s, 0, 1 / 60, CFG)).toBe(0);
  });
});

describe('blend', () => {
  it('blendPose lerps per part, missing parts count as zero', () => {
    const p = blendPose<'a' | 'b'>({ a: [2, 0, 0], lift: 1 }, { a: [0, 0, 0], b: [4, 0, 0] }, 0.5);
    expect(p.a).toEqual([1, 0, 0]);
    expect(p.b).toEqual([2, 0, 0]);
    expect(p.lift).toBe(0.5);
  });
  it('applyBlend goes from rest to the layer pose and clamps the weight', () => {
    const rest = { a: [0, 0, 0] as [number, number, number] };
    const layer = { a: [1, 0, 0] as [number, number, number] };
    expect(applyBlend(0, layer, rest).a).toEqual([0, 0, 0]);
    expect(applyBlend(1, layer, rest).a).toEqual([1, 0, 0]);
    expect(applyBlend(7, layer, rest).a).toEqual([1, 0, 0]);
    expect(applyBlend(0.5, layer, rest).a).toEqual([0.5, 0, 0]);
  });
});

describe('createProceduralLayer', () => {
  const layer = createProceduralLayer({
    id: 'wave',
    parts: ['arm'],
    rest: { arm: [0, 0, 0] },
    update: (_dt, s) => ({ arm: [Number(s.amount ?? 0), 0, 0] }),
  });
  it('returns the rest pose with no signals', () => {
    expect(layer.update(0.016)).toEqual({ arm: [0, 0, 0] });
    expect(layer.update(0.016, null)).toEqual({ arm: [0, 0, 0] });
  });
  it('blends in and out', () => {
    const solved = layer.update(0.016, { amount: 2 });
    let w = 0;
    const shown: number[] = [];
    for (let i = 0; i < 5; i++) {
      w += 0.25;
      shown.push(applyBlend(w, solved, layer.rest).arm![0]);
    }
    expect(shown).toEqual([0.5, 1, 1.5, 2, 2]);
    expect(applyBlend(0, solved, layer.rest).arm![0]).toBe(0);
  });
});

// The generic proof: a second consumer with its own rig and part names, nothing from any game.
describe('second consumer: a fake rig', () => {
  type Part = 'tail' | 'head';
  const rig = { parts: { tail: [0, 0, 0], head: [0, 0, 0] } as Record<Part, number[]> };
  const wag = createProceduralLayer<Part>({
    id: 'wag',
    parts: ['tail'],
    update(dt, s, state) {
      state.t = (state.t ?? 0) + dt * Number(s.excited ?? 0);
      return { tail: [0, Math.sin(state.t * 10) * 0.5, 0] };
    },
  });
  it('drives only its parts through a plain parts map', () => {
    for (let i = 0; i < 20; i++) {
      const pose = applyBlend(1, wag.update(1 / 60, { excited: 1 }), wag.rest);
      for (const p of wag.parts) rig.parts[p] = pose[p] ?? [0, 0, 0];
    }
    expect(rig.parts.tail[1]).not.toBe(0);
    expect(rig.parts.head).toEqual([0, 0, 0]);
  });
});
