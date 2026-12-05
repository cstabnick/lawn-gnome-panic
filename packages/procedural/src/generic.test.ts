// A second consumer: a tail-wagging pet with a plain `parts` map as its rig. It uses only the package (no engine, no
// game code) to prove the package is generic: create a layer, blend it in, feed signals, check the pose.
import { describe, expect, it } from 'vitest';
import { applyBlend, createProceduralLayer, newSeatLean, seatLean, type Pose, type Signals } from './index';

type Part = 'tail' | 'head';
const rig = { parts: { tail: [0, 0, 0], head: [0, 0, 0] } as Record<Part, number[]> };

const wag = createProceduralLayer<Part>({
  id: 'wag',
  parts: ['tail'],
  update(dt, s, state) {
    state.t = (state.t ?? 0) + dt;
    const [lookX = 0] = Array.isArray(s.look) ? s.look : [];
    return { tail: [0, Math.sin(state.t * 10) * Number(s.excited ?? 0), 0], head: [lookX, 0, 0] };
  },
});

/** The consumer's own binding from a pose to its rig. */
function bind(pose: Pose<Part>): void {
  for (const p of ['tail', 'head'] as const) rig.parts[p] = pose[p] ?? [0, 0, 0];
}

describe('the package with a fake rig', () => {
  it('returns the rest pose and keeps state untouched without signals', () => {
    expect(wag.update(0.1)).toEqual({});
    expect(wag.update(0.1, null)).toEqual({});
  });

  it('blends a layer in with plain-number signals and poses the rig', () => {
    const signals: Signals = { excited: 1, look: [0.4, 0, 1] };
    let weight = 0;
    let pose: Pose<Part> = {};
    for (let i = 0; i < 6; i++) {
      weight = Math.min(1, weight + 0.05 / 0.2); // 0.2 s blend-in
      pose = applyBlend(weight, wag.update(0.05, signals), wag.rest);
      bind(pose);
    }
    expect(weight).toBe(1);
    expect(rig.parts.head[0]).toBeCloseTo(0.4, 6);
    expect(Math.abs(rig.parts.tail[1])).toBeGreaterThan(0.1);
  });

  it('at weight 0 the rig stays at rest, at half weight it is halfway', () => {
    const layerPose = { head: [0.8, 0, 0] } as Pose<Part>;
    expect(applyBlend(0, layerPose, wag.rest).head).toEqual([0, 0, 0]);
    expect(applyBlend(0.5, layerPose, wag.rest).head).toEqual([0.4, 0, 0]);
    expect(applyBlend(2, layerPose, wag.rest).head).toEqual([0.8, 0, 0]); // weight is clamped
  });

  it('the seat-lean spring settles after a stop and stays 0 with no motion', () => {
    const s = newSeatLean();
    const cfg = { fullDecel: 8, maxLean: 0.2 };
    let peak = 0;
    for (let i = 0; i < 60; i++) peak = Math.max(peak, seatLean(s, 8, 1 / 60, cfg));
    expect(peak).toBeGreaterThan(0.05);
    let lean = 0;
    for (let i = 0; i < 240; i++) lean = seatLean(s, 0, 1 / 60, cfg);
    expect(Math.abs(lean)).toBeLessThan(0.005);
    const still = newSeatLean();
    for (let i = 0; i < 100; i++) expect(seatLean(still, 0, 1 / 60, cfg)).toBe(0);
  });
});
