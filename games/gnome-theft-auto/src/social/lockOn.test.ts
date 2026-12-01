import { describe, expect, it } from 'vitest';
import { pickLockTarget, type LockCandidate, type LockView } from './lockOn';
import { SOCIAL } from './types';

const near: LockView = { x: 0, z: 0, dirX: 0, dirZ: 1, aiming: false };
const aim: LockView = { ...near, aiming: true };

describe('pickLockTarget', () => {
  it('returns null for an empty list', () => {
    expect(pickLockTarget([], near, null)).toBe(null);
    expect(pickLockTarget([], aim, null)).toBe(null);
  });

  it('not aiming: picks the nearest in front', () => {
    const cands: LockCandidate[] = [
      { id: 1, x: 0, z: 3 },
      { id: 2, x: 0.5, z: 1.5 },
    ];
    expect(pickLockTarget(cands, near, null)).toBe(2);
  });

  it('aiming: picks the smallest angle, not the nearest', () => {
    const cands: LockCandidate[] = [
      { id: 1, x: 1, z: 2 },   // about 26 degrees off, 2.2 m
      { id: 2, x: 0, z: 10 },  // dead ahead, 10 m
    ];
    expect(pickLockTarget(cands, aim, null)).toBe(2);
  });

  it('aiming: equal angles go to the nearer', () => {
    const cands: LockCandidate[] = [
      { id: 1, x: 0, z: 10 },
      { id: 2, x: 0, z: 5 },
    ];
    expect(pickLockTarget(cands, aim, null)).toBe(2);
  });

  it('never picks a candidate behind the player', () => {
    const behind: LockCandidate[] = [{ id: 1, x: 0, z: -1 }];
    expect(pickLockTarget(behind, near, null)).toBe(null);
    expect(pickLockTarget(behind, aim, null)).toBe(null);
  });

  it('respects range and cone', () => {
    expect(pickLockTarget([{ id: 1, x: 0, z: SOCIAL.lockRangeNear + 0.5 }], near, null)).toBe(null);
    expect(pickLockTarget([{ id: 1, x: 0, z: SOCIAL.lockRangeAim + 0.5 }], aim, null)).toBe(null);
    // Within the near range but at about 60 degrees: outside the near cone (1.1 rad, about 63 degrees) only just.
    const wide = { x: Math.sin(1.2) * 3, z: Math.cos(1.2) * 3 };
    expect(pickLockTarget([{ id: 1, ...wide }], near, null)).toBe(null);
    // Aiming cone is narrow: 0.5 rad off is out.
    const off = { x: Math.sin(0.5) * 5, z: Math.cos(0.5) * 5 };
    expect(pickLockTarget([{ id: 1, ...off }], aim, null)).toBe(null);
  });

  it('ignores a candidate at the player position (d <= 0.2)', () => {
    expect(pickLockTarget([{ id: 1, x: 0.1, z: 0 }], near, null)).toBe(null);
  });

  it('keeps the current target while it stays in the sticky cone', () => {
    // Aiming: current is 0.5 rad off, outside the aim cone (0.35) but inside 0.35 * 1.6 = 0.56 rad.
    const current: LockCandidate = { id: 1, x: Math.sin(0.5) * 5, z: Math.cos(0.5) * 5 };
    const better: LockCandidate = { id: 2, x: 0, z: 8 };
    expect(pickLockTarget([current, better], aim, 1)).toBe(1);
  });

  it('drops the current target once it leaves the sticky range', () => {
    const far: LockCandidate = { id: 1, x: 0, z: SOCIAL.lockRangeNear * SOCIAL.stickRange + 0.2 };
    const other: LockCandidate = { id: 2, x: 0, z: 2 };
    expect(pickLockTarget([far, other], near, 1)).toBe(2);
  });

  it('drops the current target when it is no longer among the candidates', () => {
    const other: LockCandidate = { id: 2, x: 0, z: 2 };
    expect(pickLockTarget([other], near, 7)).toBe(2);
  });
});
