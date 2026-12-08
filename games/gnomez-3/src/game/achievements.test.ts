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
  it('unlocks patched-up on a bandage and open-wide on pulling a tooth', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.bandaged();
    a.bandaged();
    a.pulledTooth();
    expect(ids).toEqual(['gz3-patched-up', 'gz3-pliers']);
  });

  it('unlocks one good eye only a whole day after the eye was lost', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.lostEye(3);
    a.lived(3);
    expect(ids).not.toContain('gz3-one-eye');
    a.lostEye(5);
    a.lived(4);
    expect(ids).toContain('gz3-one-eye');
  });

  it('a new life forgets the lost eye', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.lostEye(2);
    a.newLife();
    a.lived(10);
    expect(ids).not.toContain('gz3-one-eye');
  });

  it('unlocks founder on founding', () => {
    const { ids, tracker } = fake();
    createGz3Achievements(ui, tracker).founded();
    expect(ids).toEqual(['gz3-found']);
  });

  it('unlocks open table at five recruits, once', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.recruited(4);
    expect(ids).toEqual([]);
    a.recruited(5);
    a.recruited(9);
    expect(ids).toEqual(['gz3-recruit-5']);
  });

  it('unlocks trusted at rank 1 and council at rank 3', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.rank(0);
    expect(ids).toEqual([]);
    a.rank(1);
    expect(ids).toEqual(['gz3-rank-trusted']);
    a.rank(2);
    expect(ids).not.toContain('gz3-rank-council');
    a.rank(3);
    expect(ids).toEqual(['gz3-rank-trusted', 'gz3-rank-council']);
  });

  it('unlocks the reckoning, the coup, the grey garden, the truce and the breakaway from their calls', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.wonReckoning();
    a.coup();
    a.heldGreyGarden();
    a.goblinTruce();
    a.brokeAway();
    a.coup();
    expect(ids).toEqual(['gz3-reckoning', 'gz3-coup', 'gz3-grey-garden', 'gz3-truce', 'gz3-breakaway']);
  });

  it('unlocks watcher at 7 watched days and the long view at 28, once each', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.watched(0);
    a.watched(6);
    expect(ids).toEqual([]);
    a.watched(7);
    a.watched(12);
    expect(ids).toEqual(['gz3-watcher']);
    a.watched(27);
    expect(ids).toEqual(['gz3-watcher']);
    a.watched(28);
    a.watched(40);
    expect(ids).toEqual(['gz3-watcher', 'gz3-long-view']);
  });

  it('unlocks keys at one site and landlord at three', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.claimedSites(0);
    expect(ids).toEqual([]);
    a.claimedSites(1);
    expect(ids).toEqual(['gz3-site-first']);
    a.claimedSites(2);
    expect(ids).toEqual(['gz3-site-first']);
    a.claimedSites(3);
    expect(ids).toEqual(['gz3-site-first', 'gz3-sites-3']);
  });

  it('unlocks last word on a finisher and once on a rare move', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.finisher();
    a.finisher();
    a.rareMove();
    a.rareMove();
    expect(ids).toEqual(['gz3-finisher', 'gz3-rare-move']);
  });

  it('unlocks fully kitted only when every socket is filled', () => {
    const { ids, tracker } = fake();
    const a = createGz3Achievements(ui, tracker);
    a.kitted(0, 0);
    a.kitted(2, 3);
    expect(ids).toEqual([]);
    a.kitted(3, 3);
    a.kitted(4, 3);
    expect(ids).toEqual(['gz3-kitted']);
  });
});
