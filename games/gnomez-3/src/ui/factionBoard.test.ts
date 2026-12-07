import { describe, expect, it } from 'vitest';
import { approvalLabel, describeMask, nextStepper, policySummary } from './factionBoard';
import type { FactionPolicy } from '../game/types';

const pol = (o: Partial<FactionPolicy> = {}): FactionPolicy => ({
  auto: 255, popCap: 10, recruitMode: 0, archetypeMask: 0, skillMask: 0, folkMask: 0, recruiter: 0, rationing: 0, serumPolicy: 0,
  warStance: 1, expansion: 1, targetSite: 255, work: [0, 0, 0, 0, 0, 0, 0], buildQueue: [255, 255, 255, 255, 255, 255, 255, 255], ...o,
});

describe('approvalLabel', () => {
  it('maps thresholds', () => {
    expect(approvalLabel(100)).toBe('Loved');
    expect(approvalLabel(75)).toBe('Loved');
    expect(approvalLabel(74)).toBe('Content');
    expect(approvalLabel(55)).toBe('Content');
    expect(approvalLabel(35)).toBe('Uneasy');
    expect(approvalLabel(34)).toBe('Angry');
    expect(approvalLabel(15)).toBe('Angry');
    expect(approvalLabel(14)).toBe('Furious');
    expect(approvalLabel(0)).toBe('Furious');
  });
});

describe('describeMask', () => {
  it('is any for 0', () => expect(describeMask(0, ['a', 'b'])).toBe('any'));
  it('lists set bits', () => {
    expect(describeMask(5, ['a', 'b', 'c'])).toBe('a, c');
    expect(describeMask(1 | 4 | 8, ['handler', '', 'chemist', 'engineer'])).toBe('handler, chemist, engineer');
  });
});

describe('nextStepper', () => {
  it('clamps', () => {
    expect(nextStepper(0, -1, 32, 255)).toBe(0);
    expect(nextStepper(0, 1, 32, 255)).toBe(32);
    expect(nextStepper(240, 1, 32, 255)).toBe(255);
    expect(nextStepper(255, -1, 32, 255)).toBe(223);
  });
});

describe('policySummary', () => {
  it('gives one line per section and Auto when on', () => {
    const lines = policySummary(pol(), { size: true, who: false });
    expect(lines).toHaveLength(8);
    expect(lines[0]).toBe('Size: Auto');
    expect(lines[1]).toContain('Who: types any');
    expect(lines[1]).toContain('folk any');
  });
  it('shows the cap in people', () => {
    const lines = policySummary(pol({ popCap: 10, recruitMode: 1 }), {});
    expect(lines[0]).toBe('Size: cap 40, pause');
  });
});
