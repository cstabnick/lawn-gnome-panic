# Issue 8B/8C: quest run machine and payout

Read `_common.md` first. Plan: review section "Epic 8" (8B, 8C) and 3.6, 3.8.

## You own
`quests/quests.ts` and new files `quests/runMachine.ts`, `quests/payout.ts`, `quests/questsState.ts`.

## Change
1. **8C:** `payOut` to `quests/payout.ts` as a function that RETURNS what it decided (`{ acorns, debtPaid, bulletin, ... }`
   whatever it really does) and a caller in `quests.ts` that applies it in the same order. If splitting decide/apply
   would reorder any side effect (a toast before a save, say), move it verbatim instead with a deps object and say so.
   Add `quests/payout.test.ts` for the decision part if it became pure.
2. **8B:** gather `createQuests`'s run state (`let`s used by start/step/finish/retry/abandon) into one object; move
   start, step, finish, retry, abandon into `quests/runMachine.ts` taking that object and a deps object. A single
   `commit()` helper may replace the repeated `storeSaves; refreshPacing; notifySaveChanged` triple ONLY where the
   three calls are exactly that sequence with nothing in between.

## Tests
`npx vitest run src/quests/quests.test.ts src/quests/quests.retry.test.ts src/quests/ensureRide.test.ts src/quests/hoaPolicy.test.ts --testTimeout=60000`
(skip names that do not exist), then `npm run quest-sim:suites` from the repo root if it exists (report the result).
