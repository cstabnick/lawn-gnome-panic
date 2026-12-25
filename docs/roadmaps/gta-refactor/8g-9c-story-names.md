# Issue 8G + 9C: QuestPlan type home, rename m64/m70 by part

Read `_common.md` first. Plan: review sections "Epic 8" (8G) and "Epic 9" (9C), and 3.9.

## You own
`questSim/types.ts`, `quests/types.ts`, `quests/story/index.ts`, `quests/story/kit.ts`, and the twelve m64/m70 files:
`cutscene/scenes/story/m64*-all-hats.ts`, `m70*-even-cut.ts`, `quests/story/64*-all-hats.ts`, `70*-even-cut.ts`,
`quests/stages/story/s64*-all-hats.ts`, `s70*-even-cut.ts`, plus the index files that import them (only the import lines).

## Change
1. **8G:** move the `QuestPlan` type (and only the types it needs that are not used elsewhere in questSim) from
   `questSim/types.ts` to `quests/types.ts`; `questSim/types.ts` re-exports it (`export type { QuestPlan } from ...`).
   Story content (`quests/story/*`) imports it from `quests/types.ts`. Check `grep -rn "questSim" quests/story quests/stages`
   is empty afterwards (report anything left).
2. **9C:** with `git mv`: in each of the three folders, the `a` file is parts 1-2 and the plain file parts 3-4 (check the
   content to confirm which half each file holds before renaming). Rename `m64a-all-hats` to `m64-all-hats-p1p2`,
   `m64-all-hats` to `m64-all-hats-p3p4`, the same for m70 (`even-cut`), and the matching `64*`/`s64*`/`70*`/`s70*`
   files. Update only import paths. **Scene ids, quest ids and exported names do not change** (they are in saves).
   Exported const names may stay as they are.

## Tests
`npx vitest run src/cutscene/cutscenes.test.ts src/cutscene/pacing.test.ts src/quests/quests.test.ts src/questSim --testTimeout=60000`
