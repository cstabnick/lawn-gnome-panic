# Issue 7E: split createWatch (police)

Read `_common.md` first. Plan: review section "Epic 7" (7E) and 3.6.

## You own
`police/police.ts` and new files `police/infantry.ts`, `police/pursuit.ts`, `police/roadblock.ts`, `police/heat.ts`,
`police/meshes.ts`, `police/watchState.ts`.

## Change
1. Pure mesh builders (lightbar, cones, HOA ring, anything that only builds THREE objects) to `police/meshes.ts`.
2. Gather `createWatch`'s shared closure state into one `WatchState` object (`police/watchState.ts`); uses become `s.x`.
   Careful: `heat` is exposed on the returned object (probably a getter): keep the returned API identical.
3. `stepUnit` (infantry AI) to `infantry.ts`; `spawnPursuit`, `stepPursuits` to `pursuit.ts`; roadblocks to
   `roadblock.ts`; the heat `tick` to `heat.ts`; each taking `s` and a deps object.
Do not touch `npc/`. Stop at the last green step if a later one would change behaviour.

## Tests
`npx vitest run src/police --testTimeout=60000`
