import { describe, expect, it } from 'vitest';
import { createRaceSession, pickupPayout, rivalsForStake, STAKE_FIELD, standingsText, trialPill, type RaceSessionDeps } from './session';
import type { RaceModeStart } from './types';

const rival = { name: 'R', look: {}, pace: 0.9 };

function deps(over: { busy?: boolean; acorns?: number; net?: unknown } = {}): RaceSessionDeps {
  return {
    quest: {
      cutscene: { active: false },
      player: { health: 1 },
      vehicles: [],
      economy: { state: () => ({ acorns: over.acorns ?? 50 }) },
      hud: { toast: () => undefined },
    },
    seat: () => undefined,
    store: {},
    questBusy: () => over.busy ?? false,
    net: () => (over.net ?? null) as never,
    increment: () => undefined,
  } as unknown as RaceSessionDeps;
}

const base: RaceModeStart = { kind: 'pickup', trackId: 'kerb-row-circuit', vehicle: 'hatchback' as never, laps: 1, rivals: [rival] as never, wager: 25 };

describe('helpers', () => {
  it('pays 1.8x the wager for a win only, a purse when it was free', () => {
    expect(pickupPayout(100, 1)).toBe(180);
    expect(pickupPayout(25, 1)).toBe(45);
    expect(pickupPayout(250, 1)).toBe(450);
    expect(pickupPayout(100, 2)).toBe(0);
    expect(pickupPayout(0, 1)).toBe(STAKE_FIELD.purse);
    expect(pickupPayout(0, 2)).toBe(0);
  });
  it('builds the stake field from the roster', () => {
    const mk = (name: string, pace: number) => ({ name, look: {}, pace, grip: 1, line: 0, aggression: 0.5, taunts: [] });
    const roster = [mk('A', 0.9), mk('B', 1.0), mk('C', 0.95)];
    expect(rivalsForStake(roster, 0)).toEqual(roster);
    expect(rivalsForStake(roster, 25)).toEqual(roster);
    const mid = rivalsForStake(roster, 100);
    expect(mid.map((r) => r.name)).toEqual(['A', 'B', 'C']);
    expect(mid[1].pace).toBeCloseTo(1.03);
    const big = rivalsForStake(roster, 250);
    expect(big.map((r) => r.name)).toEqual(['B', 'C']);
    expect(big[0].pace).toBeCloseTo(1.06);
    expect(big[0].grip).toBeCloseTo(1.03);
    expect(roster[1].pace).toBe(1.0);
  });
  it('writes the trial pill', () => {
    expect(trialPill(undefined, null)).toBe('BEST --');
    expect(trialPill(62.3, null)).toBe('BEST 1:02.3');
    expect(trialPill(62.3, -0.8)).toContain('GHOST <span style="color:#7ddc7d">−0.8</span>');
    expect(trialPill(62.3, 1.24)).toContain('+1.2</span>');
  });
  it('writes standings by time, DNF last', () => {
    expect(standingsText([{ name: 'B', time: 70 }, { name: 'C', time: null }, { name: 'A', time: 61.5 }])).toBe(
      '1. A 1:01.5, 2. B 1:10.0, C DNF',
    );
  });
});

describe('start refusals', () => {
  it('refuses when a quest is busy', () => {
    expect(typeof createRaceSession(deps({ busy: true })).start(base)).toBe('string');
  });
  it('refuses a wager above the Acorns', () => {
    expect(typeof createRaceSession(deps({ acorns: 10 })).start(base)).toBe('string');
  });
  it('refuses a pickup race with no rivals', () => {
    expect(typeof createRaceSession(deps()).start({ ...base, rivals: [] })).toBe('string');
  });
  it('refuses online without a net', () => {
    const s = createRaceSession(deps());
    expect(typeof s.start({ ...base, kind: 'online', rivals: undefined })).toBe('string');
    expect(s.active()).toBeNull();
  });
});
