import { describe, expect, it } from 'vitest';
import { createGz3Achievements, type Gz3Tracker } from './achievements';

function fake() {
  const ids: string[] = [];
  const tracker: Gz3Tracker = { unlock: (id: string) => { ids.push(id); return Promise.resolve({}); } };
  return { ids, tracker };
}

// The module only touches `ui` when no tracker is injected, so a placeholder is enough here.
const ui = {} as HTMLElement;

describe('gnomez-3 achievements', () => {
  it('unlocks day-1 once even when lived(1) repeats', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.lived(1);
    a.lived(1);
    a.lived(1);
    expect(ids).toEqual(['gz3-day-1']);
  });

  it('unlocks the day milestones as the life grows', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.lived(6);
    expect(ids).toEqual(['gz3-day-1']);
    a.lived(7);
    expect(ids).toEqual(['gz3-day-1', 'gz3-day-7']);
    a.lived(28);
    expect(ids).toEqual(['gz3-day-1', 'gz3-day-7', 'gz3-day-28']);
  });

  it('unlocks last-legs after a low-hp takeover and one day', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.tookOver(20);
    expect(ids).toEqual([]);
    a.lived(1);
    expect(ids).toContain('gz3-last-legs');
  });

  it('does not unlock last-legs after a healthy takeover', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.tookOver(60);
    a.lived(1);
    expect(ids).not.toContain('gz3-last-legs');
    expect(ids).toContain('gz3-day-1');
  });

  it('newLife clears the last-legs flag but keeps earlier unlocks', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.tookOver(10);
    a.lived(1);
    a.newLife();
    a.lived(1);
    expect(ids.filter((id) => id === 'gz3-last-legs')).toHaveLength(1);
    expect(ids).toContain('gz3-day-1');
  });

  it('unlocks cure and alpha-down from their calls', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.cured();
    a.cured();
    a.putDownAlpha();
    expect(ids).toEqual(['gz3-cure', 'gz3-alpha-down']);
  });
});
