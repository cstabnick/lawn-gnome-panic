Epic: CX1 epic 1 (regions). Issue W4: the east (Rootwell, the Anthill, Rootwell Field, Pinwheel Ridge), the
Underspan, and the west (Loamdeep burrow door, Wader's Rest, the espalier hamlet, the vineyard, the west country).
Depends on: none (foundation committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w4`. Regions: `east-campus,north-highlands,west-estates,the-unmown,tallgrass-commons,dust-flats`
(in dust-flats only `underspan-*` and `team-banner`; the skyway pieces there belong to W3).

## Goal
Nothing solid-looking in the east and west areas can be walked through; paths, doors and quest spots stay open.

## Files you own
`src/campus/**`, `src/societies/**` (underspan, loamdeep, flock), `src/country/**` (vineyard.ts, westCountry.ts, croft,
estates), `src/living/**` (hamletEspalier.ts), `src/capwood/**`, `src/biomes.ts` (team-banner only). Nothing else.

## Known uncovered (first audit)
- east-campus `mound-dressing` (17, `src/campus/moundDressing.ts`): grit-heap x3, garden-rock x6, `ant-paths` x8 (hand-
  built mesh islands; paths are walked on: if they are flat path ribbons, request an allow entry).
- `rootwell-story` (6 unnamed meshes, `src/campus/story.ts`), `anthill-story` (garden-sign, home-plate x2, skid-a,
  skid-b; `src/campus/observatory.ts`), `rootwell-field` `rootwell-tiedown-ropes` x4 (`src/campus/field.ts`; ropes:
  likely allow), `rootwell-buildings` `clod-hatch-plate` x2 (`src/campus/buildings.ts`), `roundabout-planter` (campus
  grounds). FX14 left bins, coal chutes and bike sheds on Rootwell's building backs without colliders on purpose: the
  automatic pass now gives them colliders; make sure none of them blocks a path or door there (walk the backs in the
  report / quest checks).
- north-highlands `pinwheel-ridge` (12, `src/campus/windFarm.ts`): home-plate x10 (sign posts: small round collider on
  the post), `pinwheel-cable-trench` x2 (a trench: request allow if it is a ground cut).
- dust-flats `underspan-roost` `underspan-chute-2`, `underspan-signs` home-plate (`src/societies/underspan/build.ts`),
  `team-banner` x2 (`src/biomes.ts`).
- west-estates: `burrow-door-signs` (6 meshes + home-plate, `src/societies/loamdeep/door.ts`), `waders-rest-signs`
  (4 meshes + home-plate, `src/societies/flock/build.ts`), `espalier-end` euro-washing-line x3, euro-rose-arch x1
  (`src/living/hamletEspalier.ts`: the rose arch is walked through: collide its two posts only), `vineyard-buildings`
  press-house, `vineyard-sign-post`, `vineyard-path`, `vineyard-path-verge`, `vineyard-apron` (`src/country/vineyard.ts`;
  path, verge and apron are walked on: request allow entries unless a part stands up as a wall), `west-country`
  fallen-log, `west-deer-pond` west-pond-mud (`src/country/westCountry.ts`; mud is walked through), `crate`,
  `ranch-spade`, `roundabout-planter`.
- Also check the-unmown and tallgrass-commons in your report (should be 0 already).

Pre-existing failures in your areas (leave for the clearances issue unless your change fixes them): quests
`m45-rootwell-admissions` visit (1110,-276.5) and `sq-anthill-rent` visit (1265,-224); stages long-shelf-steps
(1110,-274), rootwell-field-tower mark (1231.2,510.6), m56-underspan-night path at (564..585,-30).

## Done when
See _common.md "Checks", plus `npx vitest run src/campus/ src/societies/ src/country/ src/living/` pass.

## Out of scope
`src/coast/**`, `src/pardonlin/**`, `src/highways/**`, `src/waterworks.ts`, `src/world.ts`, `src/city/**`, quest and
cutscene files, the foundation files listed in _common.md.
