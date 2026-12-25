# Issue 9D: split the cutscene director

Read `_common.md` first. Plan: review section "Epic 9" (9D) and 3.6.

## You own
`cutscene/director.ts` and new files under `cutscene/director/`.

## Change
Split `createDirector` into `cutscene/director/{stage,clock,overlay,pose,lights}.ts` as the plan says. The 30-field
`Playing` bag stays the shared state object (move its type to `cutscene/director/playing.ts`). `clock.ts` should be pure
(no THREE); add `cutscene/director/clock.test.ts` if anything in it is pure enough to test. `director.ts` keeps
`createDirector`'s signature and returned API, and re-exports anything it exported before.

## Tests
`npx vitest run src/cutscene --testTimeout=60000`
