import { describe, it, expect } from 'vitest';
import { solveSpecial } from './special';
import { MODE_CODE, type CarrierMode } from '../types';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';
import type { UpperOut } from './upper';

const DT = 1 / 60;
const KEYS = ['legL', 'legR', 'armL', 'armR', 'body', 'lift'];

function signals(mode: CarrierMode, modeT: number, fallDir: number[], climb: number, t: number): WalkSignals {
  const p = (t * 2) % 1;   // two steps a second
  return {
    speed: mode === 'zip' ? 4 - 3 * Math.min(1, t) : 1.2,
    fwd: 1, yawRate: 0, load: 1.33, loadHigh: 0, front: 0, handsFree: mode === 'walk' ? 1 : 0.4,
    tilt: [0.1, 0.25], stumble: 0, groundL: [0, 0, 0], groundR: [0, 0, 0], slope: [0, 0],
    terrain: 0, depth: 0, bump: 0, slip: 0, sink: 0, brace: 0, hurry: 0,
    climb, climbPhase: p, wind: [0, 0], stamina: 0.8,
    mode: MODE_CODE[mode], modeT, fallDir, stepUp: 0.3,
    pos: [0, 0, 0], vel: [0, 0], facing: 0, bridgeRoll: 0,
  };
}

function gait(t: number): GaitOut {
  const a = Math.sin(2 * Math.PI * t * 2);
  return {
    legL: [0.5 * a, 0.02, 0.01], legR: [-0.5 * a, 0.02, -0.01], lift: 0.02 * a,
    hike: 0, alpha: 0.5, phase: (t * 2) % 1, landed: 0,
  };
}

function upper(): UpperOut {
  return { body: [0.02, 0, 0.01], armL: [0.3, 0, 0.05], armR: [-0.3, 0, -0.05] };
}

describe('solveSpecial', () => {
  const modes: CarrierMode[] = ['walk', 'stepup', 'stumble', 'fall', 'getup', 'climb', 'zip', 'haul', 'sit', 'rest'];
  const fallDirs = [[0.8, -0.3], [-0.2, -0.9]];

  for (const mode of modes) {
    for (const climb of mode === 'climb' ? [1, 2, 3] : [0]) {
      for (const fallDir of fallDirs) {
        it(`mode ${mode} (climb ${climb}, fall ${fallDir.join('/')}) is finite, bounded and has only the five parts`, () => {
          const st: Record<string, number> = {};
          const frames = Math.round(2 / DT);
          for (let i = 0; i < frames; i++) {
            const t = i * DT;
            const s = signals(mode, t, fallDir, climb, t);
            const pose = solveSpecial(DT, s, st, gait(t), upper());
            for (const key of Object.keys(pose)) {
              expect(KEYS).toContain(key);
            }
            for (const part of ['legL', 'legR', 'armL', 'armR', 'body'] as const) {
              const v = pose[part];
              expect(v).toBeDefined();
              for (const c of v ?? []) {
                expect(Number.isFinite(c)).toBe(true);
                expect(Math.abs(c)).toBeLessThanOrEqual(Math.PI);
              }
            }
            expect(Number.isFinite(pose.lift)).toBe(true);
            expect(Math.abs(pose.lift ?? 0)).toBeLessThanOrEqual(0.6);
          }
        });
      }
    }
  }

  it('walk mode returns the gait legs, upper arms and body', () => {
    const st: Record<string, number> = {};
    const g = gait(0.3);
    const u = upper();
    const pose = solveSpecial(DT, signals('walk', 0, [0, 0], 0, 0.3), st, g, u);
    expect(pose.legL).toEqual(g.legL);
    expect(pose.armL).toEqual(u.armL);
    expect(pose.body).toEqual(u.body);
    expect(pose.lift).toBe(g.lift);
  });

  it('a mode change blends over 0.2 s and ends at the new pose', () => {
    const st: Record<string, number> = {};
    const g = gait(0);
    const u = upper();
    solveSpecial(DT, signals('walk', 0, [0, 0], 0, 0), st, g, u);
    const first = solveSpecial(DT, signals('sit', 0, [0, 0], 0, 0), st, g, u);
    expect(first.legL?.[0]).toBeGreaterThan(-1.57);   // still close to the walk legs
    let last = first;
    for (let i = 1; i <= Math.ceil(0.2 / DT) + 1; i++) {
      last = solveSpecial(DT, signals('sit', i * DT, [0, 0], 0, i * DT), st, g, u);
    }
    expect(last.legL?.[0]).toBeCloseTo(-1.57, 5);
  });
});
