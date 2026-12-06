import { describe, expect, it } from 'vitest';
import { getAchievement } from '@lawn/achievements';
import { achievementsFor } from './achievements';
import type { DeliveryReport } from './events';
import type { Sim, Spell } from './types';
import { SETTLEMENTS } from './world/locations';

interface FakeOpts {
  day?: number;
  clock?: number;
  spells?: Spell[];
  pieces?: { id: string; origin: 'mine' | 'shared' }[];
  carrierAt?: [number, number];
  story?: Record<string, number>;
}

/** A minimal Sim: only the fields the achievement rules read. */
function fakeSim(o: FakeOpts = {}): Sim {
  const at = o.carrierAt ?? SETTLEMENTS.pothouse.at;
  return {
    world: {
      day: o.day ?? 2,
      clock: o.clock ?? 100,
      weather: { spells: o.spells ?? [{ kind: 'clear', start: 0, end: 1000 }], wind: [0, 0] },
      pieces: o.pieces ?? [],
      story: o.story ?? {},
    },
    carrier: { pos: [at[0], 0, at[1]] },
  } as unknown as Sim;
}

function report(over: Partial<DeliveryReport> = {}): DeliveryReport {
  return {
    jobId: 'd2', grade: 'thanks', condition: 0.8, soakMax: 0.3, ms: 0, acorns: 1, trust: 1,
    delivered: 3, expected: 3, late: false, lostReturn: false, ...over,
  };
}

const rain: Spell = { kind: 'rain', start: 50, end: 400 };
const drizzle: Spell = { kind: 'drizzle', start: 20, end: 60 };

describe('homeward-gnome achievements: catalog', () => {
  it('every homeward-gnome id the rules grant is in the catalog', () => {
    const ids = [
      'homeward-signed-for', 'homeward-dry-seed', 'homeward-steady-hands',
      'homeward-well-trodden', 'homeward-down-the-line', 'homeward-before-dark',
    ];
    for (const id of ids) expect(getAchievement(id)?.game).toBe('homeward-gnome');
    expect(getAchievement('homeward-well-trodden')?.target).toBe(10);
    expect(getAchievement('homeward-before-dark')?.reward?.exclusive).toBe(true);
  });
});

describe('achievementsFor: delivered', () => {
  it('any delivery unlocks Signed For', () => {
    expect(achievementsFor('delivered', report({ jobId: 'd4' }), fakeSim()).unlock).toContain('homeward-signed-for');
  });

  it('records the day of each delivery in story', () => {
    const sim = fakeSim({ day: 3 });
    achievementsFor('delivered', report({ jobId: 'd5' }), sim);
    expect(sim.world.story.day_d5).toBe(3);
  });

  it('D1 with dry sacks in perfect condition unlocks Dry as a Biscuit', () => {
    const r = report({ jobId: 'd1', condition: 1, soakMax: 0 });
    expect(achievementsFor('delivered', r, fakeSim()).unlock).toContain('homeward-dry-seed');
  });

  it('D1 with one wet sack does not unlock Dry as a Biscuit', () => {
    const r = report({ jobId: 'd1', condition: 1, soakMax: 0.1 });
    expect(achievementsFor('delivered', r, fakeSim()).unlock).not.toContain('homeward-dry-seed');
  });

  it('D1 with a dinged sack does not unlock Dry as a Biscuit', () => {
    const r = report({ jobId: 'd1', condition: 0.95, soakMax: 0 });
    expect(achievementsFor('delivered', r, fakeSim()).unlock).not.toContain('homeward-dry-seed');
  });

  it('D2 in perfect dry condition does not count for Dry as a Biscuit', () => {
    const r = report({ jobId: 'd2', condition: 1, soakMax: 0 });
    expect(achievementsFor('delivered', r, fakeSim()).unlock).not.toContain('homeward-dry-seed');
  });

  it('D3 with nothing under 100 % after rain unlocks Steady Hands', () => {
    const sim = fakeSim({ clock: 100, spells: [rain] });
    const r = report({ jobId: 'd3', condition: 1 });
    expect(achievementsFor('delivered', r, sim).unlock).toContain('homeward-steady-hands');
  });

  it('D3 after a drizzle earlier today unlocks Steady Hands', () => {
    const sim = fakeSim({ clock: 100, spells: [drizzle] });
    expect(achievementsFor('delivered', report({ jobId: 'd3', condition: 1 }), sim).unlock)
      .toContain('homeward-steady-hands');
  });

  it('D3 on a dry day does not unlock Steady Hands', () => {
    const sim = fakeSim({ clock: 100, spells: [{ kind: 'clear', start: 0, end: 1000 }] });
    expect(achievementsFor('delivered', report({ jobId: 'd3', condition: 1 }), sim).unlock)
      .not.toContain('homeward-steady-hands');
  });

  it('rain that has not started yet (later today) does not count', () => {
    const sim = fakeSim({ clock: 100, spells: [{ kind: 'rain', start: 500, end: 900 }] });
    expect(achievementsFor('delivered', report({ jobId: 'd3', condition: 1 }), sim).unlock)
      .not.toContain('homeward-steady-hands');
  });

  it('D3 with a cracked jar (condition under 1) does not unlock Steady Hands', () => {
    const sim = fakeSim({ clock: 100, spells: [rain] });
    expect(achievementsFor('delivered', report({ jobId: 'd3', condition: 0.9 }), sim).unlock)
      .not.toContain('homeward-steady-hands');
  });
});

describe('achievementsFor: tipped', () => {
  const pieces = [{ id: 'mine-1', origin: 'mine' as const }, { id: 'shared-1', origin: 'shared' as const }];

  it('a hat-tip on one of your pieces increments Well Trodden', () => {
    const res = achievementsFor('tipped', { pieceId: 'mine-1', by: 'npc' }, fakeSim({ pieces }));
    expect(res.increment).toEqual(['homeward-well-trodden']);
    expect(res.unlock).toEqual([]);
  });

  it('a tip on a shared (Yard-wide) piece does not count', () => {
    const res = achievementsFor('tipped', { pieceId: 'shared-1', by: 'me' }, fakeSim({ pieces }));
    expect(res.increment).toEqual([]);
  });

  it('a tip on an unknown piece does not count', () => {
    const res = achievementsFor('tipped', { pieceId: 'gone', by: 'npc' }, fakeSim({ pieces }));
    expect(res.increment).toEqual([]);
  });
});

describe('achievementsFor: zipArrived', () => {
  it('riding with 10 kg or more unlocks Down the Line', () => {
    expect(achievementsFor('zipArrived', { mass: 10 }, fakeSim()).unlock).toContain('homeward-down-the-line');
    expect(achievementsFor('zipArrived', { mass: 14.5 }, fakeSim()).unlock).toContain('homeward-down-the-line');
  });

  it('riding lighter than 10 kg does not', () => {
    expect(achievementsFor('zipArrived', { mass: 9.9 }, fakeSim()).unlock).not.toContain('homeward-down-the-line');
  });
});

describe('achievementsFor: dayPhase and rested (Home Before Dark)', () => {
  /** Yesterday (day 2) had all five deliveries and no night walk; today is day 3. */
  const fullDay2 = {
    day_d1: 2, day_d2: 2, day_d3: 2, day_d4: 2, day_d5: 2,
  };

  it('night start records story.nightOn for the day', () => {
    const sim = fakeSim({ day: 4 });
    achievementsFor('dayPhase', { phase: 'night' }, sim);
    expect(sim.world.story.nightOn).toBe(4);
  });

  it('a dawn or dusk change records nothing', () => {
    const sim = fakeSim({ day: 4 });
    achievementsFor('dayPhase', { phase: 'dusk' }, sim);
    expect(sim.world.story.nightOn).toBeUndefined();
  });

  it('five deliveries yesterday and a rest at the Pothouse today unlock Home Before Dark', () => {
    const sim = fakeSim({ day: 3, story: { ...fullDay2 } });
    expect(achievementsFor('rested', { day: 3 }, sim).unlock).toContain('homeward-before-dark');
  });

  it('four of five deliveries yesterday does not', () => {
    const story = { ...fullDay2, day_d5: 1 };
    const sim = fakeSim({ day: 3, story });
    expect(achievementsFor('rested', { day: 3 }, sim).unlock).not.toContain('homeward-before-dark');
  });

  it('a night walk yesterday does not', () => {
    const sim = fakeSim({ day: 3, story: { ...fullDay2, nightOn: 2 } });
    expect(achievementsFor('rested', { day: 3 }, sim).unlock).not.toContain('homeward-before-dark');
  });

  it('resting away from the Pothouse does not', () => {
    const sim = fakeSim({ day: 3, story: { ...fullDay2 }, carrierAt: [40, 0] });
    expect(achievementsFor('rested', { day: 3 }, sim).unlock).not.toContain('homeward-before-dark');
  });

  it('deliveries from an older day do not count', () => {
    const sim = fakeSim({ day: 4, story: { ...fullDay2 } });
    expect(achievementsFor('rested', { day: 4 }, sim).unlock).not.toContain('homeward-before-dark');
  });
});
