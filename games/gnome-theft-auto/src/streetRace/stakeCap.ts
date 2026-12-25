// R2-FX06 (D66): the top stake is capped at one race per meet per in-game day, so the big envelope stays a thrill and
// stops being a job. In memory only (no save key: a reload resetting it is an acceptable leak). Online races never reach
// it (no house money). Pure: the day number comes from the caller (streetRace/index.ts counts 360 s game cycles).
import { CYCLE_SECONDS } from '../engine/atmosphere';
import { STAKE_FIELD } from './session';
import type { MeetId } from './types';

export interface StakeCap {
  /** True when `wager` may be staked at `meet` on `day` (anything below STAKE_FIELD.bigStake always may). */
  allowed(meet: MeetId, wager: number, day: number): boolean;
  /** Record that a top-stake race at `meet` really ran on `day` (call it at lights out, not when the stake is refunded). */
  use(meet: MeetId, wager: number, day: number): void;
}

/** The in-game day number for `seconds` of game time (one CYCLE_SECONDS cycle a day). */
export function gameDay(seconds: number): number {
  return Math.floor(Math.max(0, seconds) / CYCLE_SECONDS);
}

export function createStakeCap(): StakeCap {
  /** The day each meet last ran its top stake. */
  const usedOn = new Map<MeetId, number>();
  return {
    allowed(meet, wager, day) {
      if (wager < STAKE_FIELD.bigStake) return true;
      return usedOn.get(meet) !== day;
    },
    use(meet, wager, day) {
      if (wager >= STAKE_FIELD.bigStake) usedOn.set(meet, day);
    },
  };
}
