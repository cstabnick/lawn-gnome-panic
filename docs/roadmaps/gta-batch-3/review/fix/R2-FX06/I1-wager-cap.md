Epic: R2-FX06 (one epic). Issue I1: cap the 250 street-race stake (one per meet per in-game day). Worker: haiku.
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands, rules). No screenshots needed.

## Goal
At each street-race meet the 250-Acorn stake can be raced once per in-game day (one 360 s cycle). After that, the
bookie's panel shows the 250 button greyed out labelled "Tomorrow", opens with the bookie's in-character refusal line and
has the 100 stake picked. Stakes 0, 25 and 100 stay unlimited. Online races and time trials are untouched.

## Read first
- `streetRace/stakeCap.ts` (already written, do not change): `createStakeCap()`, `StakeCap.allowed(meet, wager, day)`,
  `StakeCap.use(meet, wager, day)`, `gameDay(seconds)`.
- `streetRace/session.ts`: `RaceSessionDeps`, `start()` (pickup checks), the `onEvent` handler (`e.type === 'go'` sets
  `lightsOut`), `STAKE_FIELD` (do not change it), `pickupPayout`.
- `streetRace/index.ts`: `createStreetRacing`, `openBook(meet)`, `update(dt, ...)`.
- `streetRace/wagerPanel.ts` and `streetRace/wagerPanel.test.ts` (how the panel is tested with a fake DOM).
- `streetRace/types.ts`: `MeetCast.bookie.capLine` (already added; each meet's cast in `cast.ts` has one).

## Change
- `streetRace/session.ts`:
  - Add to `RaceSessionDeps` two optional fields:
    ```ts
    /** R2-FX06 (D66): the top-stake cap (index.ts). Absent: no cap (tests, old callers). */
    stakeCap?: StakeCap;
    /** The in-game day number now (index.ts: gameDay of its game clock). Needed with stakeCap. */
    day?(): number;
    ```
    Import `StakeCap` with `import type { StakeCap } from './stakeCap';` (type-only: stakeCap.ts imports session.ts, so a
    value import would be a cycle).
  - In `start()`, for `s.kind === 'pickup'` with `s.meetId` set, after the existing pickup checks: if
    `deps.stakeCap && !deps.stakeCap.allowed(s.meetId, wager, deps.day?.() ?? 0)` return
    `'The big stake is spoken for until tomorrow.'` (before any Acorns are spent).
  - Remember the meet id of the running pickup race. In `onEvent`, when `e.type === 'go'` (lights out: the stake is now
    really taken; a stop before lights out refunds it, see `stop()`), call
    `deps.stakeCap?.use(meetId, wager, deps.day?.() ?? 0)` for a pickup race with a meet id.
- `streetRace/index.ts`:
  - Keep a game clock: `let clockS = 0;` advanced by `dt` in `update`. `const day = (): number => gameDay(clockS);`
  - `const stakeCap = createStakeCap();` and pass `stakeCap` and `day` into `createRaceSession({ ...deps.session, net: () => net, stakeCap, day })`.
  - In `openBook(meet)`: `const capped = !stakeCap.allowed(meet.id, STAKE_FIELD.bigStake, day());`. Pass to the panel
    `line: capped ? cast.bookie.capLine : cast.bookie.bubble`, `locked: capped ? [STAKE_FIELD.bigStake] : []`,
    `lockedLabel: 'Tomorrow'`, and `initialWager: capped ? STAKE_FIELD.midStake : undefined`.
- `streetRace/wagerPanel.ts`: add to `WagerPanelOpts`
  ```ts
  /** R2-FX06 (D66): stakes shown but not takeable right now (greyed, with lockedLabel), e.g. [250] after today's big race. */
  locked?: readonly number[];
  /** The note on a locked stake's button, e.g. "Tomorrow". */
  lockedLabel?: string;
  /** The stake picked when the panel opens (default wagers[0]); ignored if it is locked or above acorns. */
  initialWager?: number;
  ```
  A locked stake renders like a disabled one (`BTN_OFF_DISABLED`, `disabled = true`) with the label
  `` `${n} Acorns · ${lockedLabel}` `` (lockedLabel default 'Tomorrow'), and `aria-disabled="true"`. It is never picked.
  Keep every button at least 44 px tall (the existing `BTN_BASE`).
- New `streetRace/stakeCap.test.ts` (vitest), "the payout and the offer gate together":
  - `createStakeCap()`: 250 allowed on day 0, not after `use('pardonlin', 250, 0)`, allowed again on day 1; another meet
    is unaffected; 0 / 25 / 100 always allowed, and `use` of 100 locks nothing. `gameDay(359) === 0`, `gameDay(360) === 1`.
  - Together with `pickupPayout`: a won 250 race pays `pickupPayout(250, 1)` (450) once; on the same day the gate refuses
    a second 250 at that meet, while `pickupPayout(100, 1)` (180) is still on offer. So the most one meet pays from the top
    stake in one day is one `pickupPayout(250, 1)`.
- `streetRace/wagerPanel.test.ts`: add a case: with `locked: [250]` the 250 button is disabled, its text contains
  "Tomorrow", clicking it does not change the picked stake, and `initialWager: 100` opens with 100 pressed.

## Contract
`StakeCap` / `createStakeCap` / `gameDay` exactly as in `streetRace/stakeCap.ts`. `STAKE_FIELD` unchanged. The existing
exports of session.ts, index.ts and wagerPanel.ts keep their signatures (only optional fields are added).

## Done when
- `npx vitest run src/streetRace/` (from `games/gnome-theft-auto`) passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in your files.

## Out of scope
`streetRace/meetScene.ts`, `meets.ts`, `meetScene.test.ts`, `meets.test.ts`, `cast.ts`, `types.ts`, `stakeCap.ts`
(other issue or the lead). No save key, no localStorage.
