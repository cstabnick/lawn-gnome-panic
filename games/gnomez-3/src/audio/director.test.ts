import { describe, expect, it } from 'vitest';
import { createDirector, scanHorde, type DirectorInput } from './director';

const base = (over: Partial<DirectorInput> = {}): DirectorInput => ({
  horde: { nearestM: Infinity, within30: 0, within60: 0 }, hour: 12, weather: 'clear', fog01: 0, hp: 100, infection: 0, hunted: false,
  biome: 'grass', region: 'x', traits: [], panelOpen: false, menu: false, fightRecent: false, ...over,
});
const lone = (m: number) => ({ nearestM: m, within30: m <= 30 ? 1 : 0, within60: m <= 60 ? 1 : 0 });

describe('scanHorde', () => {
  it('counts only live Hatless within range, tiles to metres', () => {
    const views = {
      agKind: Uint8Array.from([2, 2, 1, 2]), agHp: Uint8Array.from([10, 0, 10, 10]),
      agX: Float32Array.from([5, 1, 1, 100]), agY: Float32Array.from([0, 0, 0, 0]),
    };
    const s = scanHorde(views, 4, 0, 0);
    expect(s.nearestM).toBeCloseTo(10);
    expect(s.within30).toBe(1);
    expect(s.within60).toBe(1);
    expect(scanHorde(views, 1, 0, 0).within30).toBe(1);
  });
  it('is Infinity with none', () => {
    const views = { agKind: Uint8Array.from([1]), agHp: Uint8Array.from([5]), agX: new Float32Array(1), agY: new Float32Array(1) };
    expect(scanHorde(views, 1, 0, 0).nearestM).toBe(Infinity);
  });
});

describe('director', () => {
  it('rises monotonically as a Hatless closes from 60 m to 6 m', () => {
    const d = createDirector();
    let prev = 0;
    let first = 0;
    let last = 0;
    for (let m = 60, i = 0; m >= 6; m -= 0.5, i++) {
      const t = d.step(base({ horde: lone(m) }), 0.25).tension;
      expect(t).toBeGreaterThanOrEqual(prev);
      if (i === 0) first = t;
      prev = last = t;
    }
    expect(first).toBe(0);
    expect(last).toBeGreaterThan(0.3);
  });
  it('falls slowly after the Hatless leaves', () => {
    const d = createDirector();
    for (let i = 0; i < 40; i++) d.step(base({ horde: lone(8) }), 0.25);
    const peak = d.step(base({ horde: lone(8) }), 0.25).tension;
    const after = d.step(base(), 1).tension;
    expect(after).toBeLessThan(peak);
    expect(after).toBeGreaterThan(peak - 0.1);
  });
  it('night baseline above day, fog raises it', () => {
    const run = (o: Partial<DirectorInput>) => { const d = createDirector(); let t = 0; for (let i = 0; i < 20; i++) t = d.step(base(o), 0.25).tension; return t; };
    expect(run({ hour: 23 })).toBeGreaterThan(run({ hour: 12 }));
    expect(run({ fog01: 1 })).toBeGreaterThan(run({}));
  });
  it('a recent fight gives at least 0.95', () => {
    const d = createDirector();
    let t = 0;
    for (let i = 0; i < 20; i++) t = d.step(base({ fightRecent: true }), 0.25).tension;
    expect(t).toBeGreaterThanOrEqual(0.95);
  });
  it('is deterministic', () => {
    const run = () => { const d = createDirector(); const o: number[] = []; for (let i = 0; i < 30; i++) o.push(d.step(base({ horde: lone(60 - i * 2), hunted: i > 20 }), 0.25).tension); return o; };
    expect(run()).toEqual(run());
  });
  it('calm drops with hp, infection and being hunted', () => {
    expect(createDirector().step(base({ hp: 30, infection: 5, hunted: true }), 0.25).calm).toBe(10);
  });
});
