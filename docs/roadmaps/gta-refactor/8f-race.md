# Issue 8F: split raceRun

Read `_common.md` first. Plan: review section "Epic 8" (8F) and 3.8.

## You own
`quests/objectivesRace.ts` and new files under `quests/race/`.

## Change
`raceRun` (about 419 lines) into `quests/race/{grid,laps,field,results}.ts` (grid placement, lap/checkpoint tracking,
the AI field, finish and results), with its shared closure state in one `RaceRunState` object
(`quests/race/state.ts`). `objectivesRace.ts` keeps `raceRun`'s signature and the exported entries.

## Tests
`npx vitest run src/quests/objectivesRace.test.ts src/quests/races --testTimeout=60000` (skip names that do not exist).
