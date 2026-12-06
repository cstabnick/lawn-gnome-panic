import { describe, expect, it } from 'vitest';
import { HIP_H, KNEE_MAX } from '../config';
import { GROUND } from '../types';
import type { WalkSignals } from './signals';
import { solveGait } from './gait';

// Walking along +z at facing 0 (forward is +z, the left leg is +x).
function sig(over: Partial<WalkSignals> = {}): WalkSignals {
  return {
    speed: 1.2, fwd: 1, yawRate: 0, load: 0, loadHigh: 0, front: 0, handsFree: 1, tilt: [0, 0],
    stumble: 0, groundL: [0, 0, 0], groundR: [0, 0, 0], slope: [0, 0], terrain: GROUND.grass,
    depth: 0, bump: 0, slip: 0, sink: 0, brace: 0, hurry: 0, climb: 0, climbPhase: 0, wind: [0, 0],
    stamina: 1, mode: 0, modeT: 0, fallDir: [0, 0], stepUp: 0, pos: [0, 0, 0], vel: [0, 0], facing: 0,
    bridgeRoll: 0, ...over,
  };
}

describe('solveGait', () => {
  it('planted feet: a stance foot does not slide over flat ground at 1.2 m/s', () => {
    const dt = 1 / 60;
    const st: Record<string, number> = {};
    const runs: number[][] = [];
    let run: number[] = [];
    let t = 0;
    for (let i = 0; i < 300; i++) {
      const pos = [0, 0, 1.2 * t];
      const o = solveGait(dt, sig({ pos }), st);
      if (st.g_inL === 1) run.push(pos[2] + HIP_H * Math.tan(-o.legL[0]));
      else if (run.length) { runs.push(run); run = []; }
      t += dt;
    }
    expect(runs.length).toBeGreaterThan(0);
    for (const r of runs) expect(Math.max(...r) - Math.min(...r)).toBeLessThan(0.01);
  });

  it('uneven ground: the high planted leg keeps HIP_H - 0.1 reach at a stance frame with the foot under the hip', () => {
    const dt = 1 / 600;
    const st: Record<string, number> = {};
    let t = 0;
    let checked = 0;
    for (let i = 0; i < 1200; i++) {
      const pos = [0, 0, 1.2 * t];
      const o = solveGait(dt, sig({ pos, groundL: [0.1, 0.1, 0.1], groundR: [0, 0, 0] }), st);
      const along = st.g_pzL - pos[2];
      if (st.g_inL === 1 && along >= 0 && along < 0.003) {
        expect(Math.abs(HIP_H * Math.cos(o.legL[0]) - (HIP_H - 0.1))).toBeLessThan(0.01);
        expect(Math.abs(o.lift)).toBeLessThan(0.01);
        checked++;
      }
      t += dt;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('at rest the legs and lift settle to 0 within 1 s', () => {
    const dt = 1 / 600;
    const st: Record<string, number> = {};
    let t = 0;
    for (let i = 0; i < 600; i++) {
      solveGait(dt, sig({ pos: [0, 0, 1.2 * t] }), st);
      t += dt;
    }
    const at = [0, 0, 1.2 * t];
    let o = solveGait(dt, sig({ pos: at, speed: 0 }), st);
    for (let i = 0; i < 599; i++) o = solveGait(dt, sig({ pos: at, speed: 0 }), st);
    expect(Math.abs(o.legL[0])).toBeLessThan(0.01);
    expect(Math.abs(o.legR[0])).toBeLessThan(0.01);
    expect(Math.abs(o.legL[2])).toBeLessThan(0.01);
    expect(Math.abs(o.legR[2])).toBeLessThan(0.01);
    expect(Math.abs(o.lift)).toBeLessThan(0.01);
  });

  it('all outputs are finite and within the swing and knee limits over mixed conditions', () => {
    const cases: Partial<WalkSignals>[] = [
      {},
      { load: 1, speed: 0.8 },
      { terrain: GROUND.mud, depth: 0.2 },
      { terrain: GROUND.rock, bump: 0.3, groundL: [0.05, 0.1, 0.15], groundR: [0, 0, 0] },
      { slope: [0.2, -0.3] },
      { speed: 3.5, stamina: 0.1, brace: 1 },
      { speed: 0 },
    ];
    for (const c of cases) {
      const st: Record<string, number> = {};
      const spd = c.speed ?? 1.2;
      let t = 0;
      for (let i = 0; i < 400; i++) {
        const o = solveGait(1 / 60, sig({ ...c, pos: [0, 0, spd * t] }), st);
        t += 1 / 60;
        const all = [...o.legL, ...o.legR, o.lift, o.hike, o.alpha, o.phase];
        expect(all.every(Number.isFinite)).toBe(true);
        expect(o.phase).toBeGreaterThanOrEqual(0);
        expect(o.phase).toBeLessThan(1);
        expect(Math.abs(o.legL[0])).toBeLessThanOrEqual(o.alpha + KNEE_MAX + 1e-9);
        expect(Math.abs(o.legR[0])).toBeLessThanOrEqual(o.alpha + KNEE_MAX + 1e-9);
      }
    }
  });
});
