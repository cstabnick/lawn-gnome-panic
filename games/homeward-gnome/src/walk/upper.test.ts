import { describe, expect, it } from 'vitest';
import { solveUpper } from './upper';
import { armPenetration } from './armClear';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';

function signals(over: Partial<WalkSignals> = {}): WalkSignals {
  return {
    speed: 0, fwd: 0, yawRate: 0, load: 0, loadHigh: 0, front: 0, handsFree: 1,
    tilt: [0, 0], stumble: 0, groundL: [0, 0, 0], groundR: [0, 0, 0], slope: [0, 0],
    terrain: 0, depth: 0, bump: 0, slip: 0, sink: 0, brace: 0, hurry: 0,
    climb: 0, climbPhase: 0, wind: [0, 0], stamina: 1, mode: 0, modeT: 0, fallDir: [0, 0],
    stepUp: 0, pos: [0, 0, 0], vel: [0, 0], facing: 0, bridgeRoll: 0,
    ...over,
  };
}

function gait(phase: number): GaitOut {
  const swing = 0.5 * Math.sin(2 * Math.PI * phase);
  return {
    legL: [swing, 0, 0], legR: [-swing, 0, 0], lift: 0, hike: 0, alpha: 0.5, phase, landed: 0,
  };
}

/** Run the solver for a few seconds at a frame rate so the lean spring settles. */
function settle(s: WalkSignals): ReturnType<typeof solveUpper> {
  const st: Record<string, number> = {};
  let out = solveUpper(1 / 60, s, st, gait(0));
  for (let i = 0; i < 300; i++) out = solveUpper(1 / 60, s, st, gait((i / 60) % 1));
  return out;
}

describe('solveUpper', () => {
  it('leans further with a 20 kg back load than unloaded, and less with a front carry', () => {
    const back = settle(signals({ load: 1.33 }));
    const none = settle(signals());
    const front = settle(signals({ load: 1.33, front: 1, handsFree: 0 }));
    expect(back.body[0]).toBeGreaterThan(none.body[0]);
    expect(none.body[0]).toBeGreaterThan(front.body[0]);
  });

  it('keeps clamped back-load arms out of the torso over a whole gait cycle', () => {
    const st: Record<string, number> = {};
    const s = signals({ load: 1.33 });
    for (let i = 0; i <= 100; i++) {
      const phase = i / 100;
      const out = solveUpper(1 / 60, s, st, gait(phase));
      expect(armPenetration(true, out.armL[0], out.armL[1], out.armL[2])).toBeLessThanOrEqual(0.001);
      expect(armPenetration(false, out.armR[0], out.armR[1], out.armR[2])).toBeLessThanOrEqual(0.001);
    }
  });

  it('returns finite values in every situation', () => {
    const cases: Partial<WalkSignals>[] = [
      {},
      { load: 1.33 },
      { load: 1.33, front: 1, handsFree: 0 },
      { brace: 1 },
      { depth: 0.4 },
      { tilt: [0.1, 0.4], stamina: 0.1, hurry: 1 },
      { slope: [0.3, -0.2], bridgeRoll: 0.05 },
    ];
    for (const c of cases) {
      const out = settle(signals(c));
      for (const v of [...out.body, ...out.armL, ...out.armR]) expect(Number.isFinite(v)).toBe(true);
    }
  });
});
