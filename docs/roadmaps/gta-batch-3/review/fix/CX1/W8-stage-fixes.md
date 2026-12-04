Epic: CX1 epic 3. Issue W8: the last stage, scene and quest failures from new hand-made colliders in Turfton and
Frostbite.
Depends on: epic 2.

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, checks). Your id: `w8`.

## Goal
These pass: `npx vitest run src/quests/stages.test.ts src/quests/quests.test.ts src/cutscene/scenes/scenes.test.ts src/easterEggs.reach.test.ts`
and `npx vitest run src/collisionCoverage.test.ts` (it passes now: keep it passing). Do not edit quest files
(`src/quests/**`) or cutscene scene files (`src/cutscene/scenes/**`).

## Known failures (rerun for the current list) and their causes
1. Street lamp poles (`src/world.ts`, round boxes r 0.12, top 1.5, pushed unless the lamp is in `STAGE_LAMPS`, about
   line 1228). Add these centres to `STAGE_LAMPS`: [-12.5,-7.5], [7.5,-12.5], [-87.5,67.5], [7.5,187.5], [12.5,-67.5],
   [-87.5,7.5], [7.5,-87.5], [-37.5,-127.5], [-67.5,-112.5]. They clear shelldon-alley, sq-grid-truthers-outro,
   sq-snail-rigging-swap/outro, dew-run-intro, m28-sibling-rivalry-intro, founders-boot-intro, m67-emergency-assessment.
   Then add matching allow lines? No: the coverage test allows lamps listed... it does NOT; instead add each new lamp
   to `src/solidClear.ts` KEEP_CLEAR as `{ x, z, r: 0.5, why: '<stage/scene ids>: a stage walk passes this street lamp' }`
   (the coverage test allows anything inside a KEEP_CLEAR circle).
2. Amphitheatre tiers 2 and 3 (`src/world.ts`, chains of round colliders): founders-boot-intro cameras at
   (-81.3,-82.5) and (-87.3,-78.5) sit inside them. Shrink/remove only the rounds the cameras hit (or KEEP_CLEAR them).
3. Culvert portal wing walls / bollards / end panel at the downtown portal (about (-12,-9), (-8,-9); `src/world.ts`
   culvert portal code): they break stages culvert-under-deck and culvert-reunion and scenes sq-grid-truthers-outro and
   m39-couch-surfing-outro (marks `sal`, `tansy`). The downtown portal's bollards and panel are already allowed
   walk-through in the coverage test (near (-10,-10) r 3): make sure no collider was added there; keep the canal portal
   ones.
4. Frostbite kiln shrine (`src/biomes.ts`): the kiln-shrine candle at (-54,-524) inside a new snow-mound round
   (r 2.2), and kiln-resin-intro and tundra-intro scenes hit round boxes near the shrine and the birdbath rim row
   (3..13, -337..-352). Shrink the mound rounds / leave the openings the scenes use.
5. sq-big-lou-embargo-intro at about (66.4,-41.8): a 0.6 m box (greenhouse planter bollards in `src/districts.ts`)
   blocks the mayor's path: move or drop that bollard box.
6. m30-cams-big-night-outro: camera at (-160,75.3) inside a 0.3 m post (top 4.2) — a warm-light pole collider in
   `src/districts.ts`: shrink to the pole's real radius or drop that one.
Each change that leaves something visible without a collider must be either inside a KEEP_CLEAR circle (with why) or
the coverage test will tell you; it must pass at the end.

## Files you own
`src/world.ts` (lamps, amphitheatre, culvert portals; NOT the beginPropSolids/endPropSolids lines), `src/districts.ts`,
`src/biomes.ts`, `src/solidClear.ts`.

## Done when
The Goal tests pass (or each remaining failure is listed with the exact reason it cannot be fixed outside quest or
cutscene files), and `npx tsc --noEmit` passes.
