// R2-FX06 (D66): the top-stake cap. The payout and the offer gate together: one meet pays at most one top-stake win a day.
import { describe, expect, it } from 'vitest';
import { CYCLE_SECONDS } from '../engine/atmosphere';
import { pickupPayout, STAKE_FIELD } from './session';
import { createStakeCap, gameDay } from './stakeCap';

describe('createStakeCap', () => {
  it('allows the top stake once per meet per day', () => {
    const cap = createStakeCap();
    expect(cap.allowed('pardonlin', 250, 0)).toBe(true);
    cap.use('pardonlin', 250, 0);
    expect(cap.allowed('pardonlin', 250, 0)).toBe(false);
    expect(cap.allowed('pardonlin', 250, 1)).toBe(true);
  });

  it('leaves another meet unaffected', () => {
    const cap = createStakeCap();
    cap.use('pardonlin', 250, 0);
    expect(cap.allowed('skyway-foot', 250, 0)).toBe(true);
  });

  it('never caps 0, 25 or 100, and using them locks nothing', () => {
    const cap = createStakeCap();
    for (const w of [0, 25, 100]) {
      cap.use('pardonlin', w, 0);
      expect(cap.allowed('pardonlin', w, 0)).toBe(true);
    }
    expect(cap.allowed('pardonlin', 250, 0)).toBe(true);
    cap.use('pardonlin', 100, 0);
    expect(cap.allowed('pardonlin', 250, 0)).toBe(true);
  });

  it('gameDay counts whole cycles', () => {
    expect(CYCLE_SECONDS).toBe(360);
    expect(gameDay(359)).toBe(0);
    expect(gameDay(360)).toBe(1);
    expect(gameDay(-5)).toBe(0);
  });
});

describe('payout and offer gate together', () => {
  it('a won top-stake race pays once, and the same day refuses a second one at that meet', () => {
    const cap = createStakeCap();
    expect(cap.allowed('pardonlin', STAKE_FIELD.bigStake, 1)).toBe(true);
    const paid = pickupPayout(STAKE_FIELD.bigStake, 1);
    expect(paid).toBe(450);
    cap.use('pardonlin', STAKE_FIELD.bigStake, 1);
    expect(cap.allowed('pardonlin', STAKE_FIELD.bigStake, 1)).toBe(false);
    // The mid stake is still on offer, and it pays its own 1.8x.
    expect(cap.allowed('pardonlin', STAKE_FIELD.midStake, 1)).toBe(true);
    expect(pickupPayout(STAKE_FIELD.midStake, 1)).toBe(180);
  });
});
