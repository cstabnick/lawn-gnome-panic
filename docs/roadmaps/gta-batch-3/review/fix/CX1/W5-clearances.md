Epic: CX1 epic 2. Issue W5: clearances — make the stage, cutscene, quest, easter-egg and race tests pass again with
the new colliders, without editing quest or cutscene files.
Depends on: epic 1 (committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, checks).
Your id for report files: `w5`.

## Goal
These pass: `src/quests/stages.test.ts`, `src/quests/quests.test.ts`, `src/cutscene/scenes/scenes.test.ts`,
`src/easterEggs.reach.test.ts`, `src/questSim/checks.sim.test.ts` (run with `npx vitest run --config vitest.sim.config.ts src/questSim/checks.sim.test.ts`),
`src/flora/world.test.ts`, and `src/questSim/races.sim.test.ts` (sim config, slow: run it alone, timeout ok to rerun
once). Each failed after CX1 added colliders to props that stand on a stage mark, a cutscene walk, a quest spot or an
acorn.

## Known failures (from before epic 1; rerun to get the current list — some are gone)
- quests/checks.sim spot-in-collider: m45-rootwell-admissions visit (1110,-276.5); sq-castaway-drydock dropAt (55,223)
  r 2; sq-anthill-rent visit (1265,-224) and [2] (1247.5,158); sq-levelright-night-shift (-298,-132.5), (220,325),
  (198,337.5).
- stages: canal-raft (55,223)/(55,221); chapel-van set candle (-294,-30) "inside a building collider"; long-shelf-steps
  (1110,-274) and mark betony (1108.6,-276), camera wide; rootwell-field-tower mark wally (1231.2,510.6);
  m56-underspan-night path dewdrop-run through (564..585,-30); shelldon-alley; moleman-set-night; birdbath-basin.
- scenes: even-estates-mid (-318.4,-120.8); under-the-span-mid and m33-the-bench-lock-mid (563.5..583.5,-30);
  m45-rootwell-admissions-outro (1108..1111,-275..-276); m46-starfall-at-the-anthill-field/outro; m50-trellisdown-
  tasting-mid; mortar-for-a-mower-intro/fit; countess-relents-intro/outro; m69-the-combine-wakes-mid.
- easter egg acorn-farm-4 (55,223) blocked by a 0.12 m round box.
- races.sim race-fizz-cup-final timed out (may be load; check whether a prop now blocks its route).
- flora world.test THE GUARD (5 fern-clumps under round boxes near (-1692,-1368), (-1591,-1562), ...): may already be
  fixed by the foundation; if not, find which builder's collider stands on them.

## How
For each failure find the collider responsible: build the world in a scratch test (or reuse the failing test's
output: it prints the box) and identify the prop (grep the builder by position or use
`COLLISION_REPORT` with all regions). Then, in order of preference:
1. If the prop is plain dressing in a non-quest, non-cutscene builder file NOT owned by W6/W7 below, move it a little
   (or shrink its hand-made collider) so the spot is clear. Keep the look.
2. If the collider came from the automatic pass (`endPropSolids`), add an entry to `src/solidClear.ts` `KEEP_CLEAR`:
   `{ x, z, r, why: '<stage/scene/quest id>: <what stands or walks there>' }`, radius just large enough. The prop then
   stays walk-through there (accepted for that spot only).
3. If a camera or path in a cutscene/stage goes through something that IS solid and should be, do not edit the scene
   or stage file: list it in your report for the story owners (with the exact problem line).

## Files you own
`src/solidClear.ts`; small prop moves in builder files except: `src/quests/**`, `src/cutscene/scenes/**`, the foundation
files, `src/biomes.ts`, `src/districts.ts`, `src/world.ts`, `src/water.ts`, `src/terrainMesh.ts` (W7) and interior
builders (`src/**/interiors.ts`, `*Interior.ts`, `src/interiors/**`, `src/workplaces/**`, W6).

## Done when
The tests in Goal pass (or each remaining failure is listed with why it belongs to a story/quest owner), `npx tsc
--noEmit` passes, and `src/collisionCoverage.test.ts` shows no new uncovered entries from your moves.
