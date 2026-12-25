import { describe, expect, it } from 'vitest';
import type { Sim, Terrain, WorldState } from '../types';
import { CREEK_RISE, DAWN_END, DAY_LEN, DUSK_START, NIGHT_START } from '../config';
import {
  dayPhase, initEnv, rainOf, scriptSpell, spellAt, spellsForDay, stepEnv, windAt, windForDay,
} from './weather';

const T = null as unknown as Terrain;
const DT = 1 / 60;

function makeWorld(seed: number, day: number, clock: number, wind: [number, number]): WorldState {
  return { v: 1, seed, day, clock, weather: { spells: spellsForDay(seed, day), wind } } as unknown as WorldState;
}

function makeSim(world: WorldState): Sim {
  return { world, env: initEnv(world), rng: 12345 } as unknown as Sim;
}

describe('spells and wind per day', () => {
  it('same (seed, day) gives the same spells and wind', () => {
    expect(spellsForDay(7, 3)).toEqual(spellsForDay(7, 3));
    expect(windForDay(7, 3)).toEqual(windForDay(7, 3));
  });

  it('day 1 equals the script whatever the seed', () => {
    expect(spellsForDay(99, 1)).toEqual([
      { kind: 'clear', start: 0, end: 420 },
      { kind: 'overcast', start: 420, end: 540 },
      { kind: 'drizzle', start: 540, end: 780 },
      { kind: 'overcast', start: 780, end: 900 },
      { kind: 'clear', start: 900, end: DAY_LEN },
    ]);
    expect(windForDay(99, 1)).toEqual([0.6 * Math.PI, 0.3]);
  });

  it('spells cover the day with no gaps and 3 to 8 minutes each (last one trimmed)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      for (let day = 2; day <= 6; day++) {
        const spells = spellsForDay(seed, day);
        expect(spells[0].start).toBe(0);
        expect(spells[spells.length - 1].end).toBe(DAY_LEN);
        for (let i = 0; i < spells.length; i++) {
          expect(spells[i].end).toBeGreaterThan(spells[i].start);
          if (i > 0) expect(spells[i].start).toBe(spells[i - 1].end);
          if (i < spells.length - 1) {
            const len = spells[i].end - spells[i].start;
            expect(len).toBeGreaterThanOrEqual(180);
            expect(len).toBeLessThanOrEqual(480);
          }
        }
      }
    }
  });

  it('wind strength stays in 0.15..0.75 on later days', () => {
    for (let day = 2; day <= 20; day++) {
      const [, s] = windForDay(4, day);
      expect(s).toBeGreaterThanOrEqual(0.15);
      expect(s).toBeLessThanOrEqual(0.75);
    }
  });
});

describe('phases and spell lookup', () => {
  it('dayPhase splits the day at the constants', () => {
    expect(dayPhase(0)).toBe('dawn');
    expect(dayPhase(DAWN_END - 1)).toBe('dawn');
    expect(dayPhase(DAWN_END)).toBe('day');
    expect(dayPhase(DUSK_START)).toBe('dusk');
    expect(dayPhase(NIGHT_START)).toBe('night');
    expect(dayPhase(DAY_LEN)).toBe('night');
  });

  it('rainOf: drizzle 0.5, rain 1, else 0', () => {
    expect(rainOf('drizzle')).toBe(0.5);
    expect(rainOf('rain')).toBe(1);
    expect(rainOf('clear')).toBe(0);
    expect(rainOf('overcast')).toBe(0);
  });

  it('spellAt finds the spell covering the clock, else the last', () => {
    const spells = spellsForDay(1, 1);
    expect(spellAt(spells, 430).kind).toBe('overcast');
    expect(spellAt(spells, 600).kind).toBe('drizzle');
    expect(spellAt(spells, DAY_LEN + 5).kind).toBe('clear');
  });
});

describe('creek and clock', () => {
  it('after 60 s of rain from dry, creekLevel is 0.18 * (1 - e^-1)', () => {
    const world = makeWorld(1, 2, 0, [0, 0]);
    world.weather.spells = [{ kind: 'clear', start: 0, end: DAY_LEN }];
    const sim = makeSim(world);
    expect(sim.env.creekLevel).toBe(0);
    world.weather.spells = [{ kind: 'rain', start: 0, end: DAY_LEN }];
    for (let i = 0; i < 3600; i++) stepEnv(sim, T, DT);
    expect(Math.abs(sim.env.creekLevel - CREEK_RISE * (1 - Math.exp(-1)))).toBeLessThanOrEqual(0.01);
  });

  it('the clock stops at DAY_LEN', () => {
    const world = makeWorld(3, 2, DAY_LEN - 2, [0, 0]);
    const sim = makeSim(world);
    for (let i = 0; i < 300; i++) stepEnv(sim, T, DT);
    expect(world.clock).toBe(DAY_LEN);
  });
});

describe('wind with height and gusts', () => {
  it('windAt at y 16 exposed is stronger than y 4 and at most 2.6 x env.wind', () => {
    const world = makeWorld(2, 2, 0, [0, 0.5]);
    const env = initEnv(world);
    const high = windAt(env, 16, true);
    const low = windAt(env, 4, false);
    expect(high[1]).toBeGreaterThan(low[1]);
    expect(high[1]).toBeLessThanOrEqual(2.6 * env.wind[1] + 1e-9);
  });

  it('gustWarn fires about 1 s before a gust starts', () => {
    const world = makeWorld(5, 2, 0, [0, 0.8]);
    const sim = makeSim(world);
    let time = 0;
    let warnAt: number | null = null;
    let startAt: number | null = null;
    for (let i = 0; i < 30 * 60; i++) {
      time += DT;
      const ch = stepEnv(sim, T, DT);
      if (ch.gustWarn && warnAt === null) warnAt = time;
      if (sim.env.gustLeft > 0 && startAt === null) startAt = time;
    }
    expect(warnAt).not.toBeNull();
    expect(startAt).not.toBeNull();
    expect(Math.abs((startAt as number) - (warnAt as number) - 1)).toBeLessThanOrEqual(0.1);
  });

  it('no gusts when the wind is light', () => {
    const world = makeWorld(5, 2, 0, [0, 0.2]);
    const sim = makeSim(world);
    for (let i = 0; i < 30 * 60; i++) {
      const ch = stepEnv(sim, T, DT);
      expect(ch.gustWarn).toBe(false);
    }
    expect(sim.env.gust).toBe(0);
  });
});

describe('scripted spells', () => {
  it('scriptSpell inserts a rain spell and keeps the day gap-free', () => {
    const world = makeWorld(1, 1, 0, [0.6 * Math.PI, 0.3]);
    scriptSpell(world, 'rain', 600, 300);
    const spells = world.weather.spells;
    expect(spellAt(spells, 599).kind).toBe('drizzle');
    expect(spellAt(spells, 700).kind).toBe('rain');
    expect(spellAt(spells, 900).kind).toBe('clear');
    expect(spells.find((s) => s.kind === 'rain')).toEqual({ kind: 'rain', start: 600, end: 900 });
    expect(spells[0].start).toBe(0);
    expect(spells[spells.length - 1].end).toBe(DAY_LEN);
    for (let i = 1; i < spells.length; i++) expect(spells[i].start).toBe(spells[i - 1].end);
  });
});
