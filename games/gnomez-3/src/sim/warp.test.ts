import { describe, expect, it } from 'vitest';
import { createWarp } from './warp';

function rig(msPerTick = 0) {
  let tick = 0;
  let clock = 0;
  const calls: number[] = [];
  const warp = createWarp({
    step(n) { tick += n; clock += n * msPerTick; calls.push(n); },
    tick: () => tick,
    now: () => clock,
  });
  return { warp, calls, tick: () => tick };
}

describe('warp', () => {
  it('runs speed ticks per second in chunks of at most 4', () => {
    const r = rig();
    r.warp.setSpeed(15);
    expect(r.warp.frame(1, 100)).toBe(15);
    expect(Math.max(...r.calls)).toBeLessThanOrEqual(4);
    expect(r.tick()).toBe(15);
  });

  it('accumulates fractions and pause stops it', () => {
    const r = rig();
    r.warp.setSpeed(1);
    expect(r.warp.frame(0.4, 100)).toBe(0);
    expect(r.warp.frame(0.4, 100)).toBe(0);
    expect(r.warp.frame(0.4, 100)).toBe(1);
    r.warp.setSpeed(0);
    expect(r.warp.state().paused).toBe(true);
    expect(r.warp.frame(5, 100)).toBe(0);
  });

  it('clamps the accumulator to 2 seconds', () => {
    const r = rig();
    r.warp.setSpeed(5);
    expect(r.warp.frame(100, 1000)).toBe(10);
  });

  it('stops when the budget is spent', () => {
    const r = rig(2);
    r.warp.setSpeed(40);
    expect(r.warp.frame(1, 12)).toBe(8);
  });

  it('skips days, reports progress, restores speed and fires onSkipEnd once', () => {
    const r = rig(1);
    const ended: number[] = [];
    r.warp.onSkipEnd((d) => ended.push(d));
    r.warp.setSpeed(5);
    r.warp.skip(1);
    r.warp.skip(7); // ignored
    expect(r.warp.state().skipToTick).toBe(1440);
    r.warp.frame(0.016, 300);
    const p = r.warp.state().progress01;
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
    while (r.warp.state().skipping) r.warp.frame(0.016, 300);
    expect(r.tick()).toBe(1440);
    expect(ended).toEqual([1]);
    expect(r.warp.speed()).toBe(5);
    expect(r.warp.state().progress01).toBe(0);
  });

  it('cancel ends the skip with the whole days run', () => {
    const r = rig(1);
    const ended: number[] = [];
    r.warp.onSkipEnd((d) => ended.push(d));
    r.warp.skip(3);
    while (r.tick() < 1500) r.warp.frame(0.016, 300);
    r.warp.cancelSkip();
    expect(ended).toEqual([1]);
    expect(r.warp.state().skipping).toBe(false);
    r.warp.cancelSkip();
    expect(ended).toEqual([1]);
  });
});
