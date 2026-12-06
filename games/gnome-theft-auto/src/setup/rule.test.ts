import { describe, expect, it } from 'vitest';
import {
  SETUP_GAP_HOURS, SETUP_LONG_GAP_HOURS, SETUP_MAX_LINES, setupFor, setupLinesFor,
  type SceneTier, type SetupInput,
} from './rule';

const base: SetupInput = { gapHours: 100, finishedQuestThisSession: false, shownThisSession: false, optionOn: true };
const gap = (h: number | null, over: Partial<SetupInput> = {}) => setupFor({ ...base, gapHours: h, ...over });

describe('setupFor', () => {
  it('has the plan constants', () => {
    expect(SETUP_GAP_HOURS).toBe(24);
    expect(SETUP_LONG_GAP_HOURS).toBe(72);
  });
  it('is none for an unknown gap', () => {
    expect(gap(null)).toBe('none');
    expect(gap(NaN)).toBe('none');
  });
  it('is none under 24 h (binge)', () => {
    expect(gap(0)).toBe('none');
    expect(gap(23.99)).toBe('none');
    for (const h of [0.08, 0.7, 3, 11, 23]) expect(gap(h)).toBe('none');
  });
  it('shows place and speaker from exactly 24 h', () => {
    expect(gap(24)).toBe('place-and-speaker');
    expect(gap(71.99)).toBe('place-and-speaker');
  });
  it('adds the last-time line from exactly 72 h', () => {
    expect(gap(72)).toBe('place-speaker-last-time');
    expect(gap(24 * 30)).toBe('place-speaker-last-time');
  });
  it('is none after a quest finished this session, at any gap', () => {
    expect(gap(24 * 10, { finishedQuestThisSession: true })).toBe('none');
  });
  it('is none once a setup has shown this session', () => {
    expect(gap(24 * 30, { shownThisSession: true })).toBe('none');
  });
  it('is none with the option off', () => {
    expect(gap(24 * 30, { optionOn: false })).toBe('none');
  });
});

describe('setupLinesFor', () => {
  const tiers: SceneTier[] = [1, 2, 3, 4, 5];
  it('returns nothing for none', () => {
    for (const t of tiers) expect(setupLinesFor('none', t)).toEqual({ lines: [], shot: null });
  });
  it('never exceeds two lines and one shot', () => {
    for (const t of tiers) for (const lv of ['place-and-speaker', 'place-speaker-last-time'] as const) {
      const r = setupLinesFor(lv, t);
      expect(r.lines.length).toBeLessThanOrEqual(SETUP_MAX_LINES);
      expect(r.lines.length).toBeGreaterThan(0);
      expect(r.shot === null || typeof r.shot === 'string').toBe(true);
    }
  });
  it('gives the medium gap one line and the long gap two', () => {
    expect(setupLinesFor('place-and-speaker', 3).lines.map((l) => l.kind)).toEqual(['place-and-speaker']);
    expect(setupLinesFor('place-speaker-last-time', 3).lines.map((l) => l.kind)).toEqual(['place-and-speaker', 'last-time']);
  });
  it('tier 1 is authored, tier 2 and below are derived', () => {
    const t1 = setupLinesFor('place-speaker-last-time', 1);
    expect(t1.shot).toBe('authored');
    expect(t1.lines[0].source).toBe('authored');
    const t2 = setupLinesFor('place-and-speaker', 2);
    expect(t2.shot).toBe('derived');
    expect(t2.lines[0].source).toBe('derived');
  });
  it('side quests (tier 4) and quests without a left-off line get line 1 only', () => {
    expect(setupLinesFor('place-speaker-last-time', 4).lines).toHaveLength(1);
    expect(setupLinesFor('place-speaker-last-time', 3, { hasLeftOffLine: false }).lines).toHaveLength(1);
  });
  it('adds no shot when the scene already opens wide', () => {
    expect(setupLinesFor('place-and-speaker', 1, { opensWide: true }).shot).toBeNull();
    expect(setupLinesFor('place-and-speaker', 1, { opensWide: true }).lines).toHaveLength(1);
  });
});
