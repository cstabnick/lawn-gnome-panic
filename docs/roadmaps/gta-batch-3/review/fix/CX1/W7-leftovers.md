Epic: CX1 epic 2. Issue W7: the last uncovered hand-built meshes (Turfton districts, the amphitheatre, the
Frozen Birdbath, tundra, the canal strips, the map corners, a long coast mesh, name plates).
Depends on: epic 1 (committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w7`.

## Goal
`src/collisionCoverage.test.ts` reports 0 uncovered in the whole world, except entries you request as allow lines
(each with a reason).

## Current uncovered (76; run the report with no COLLISION_REGIONS to see them all)
- turfton (46): amphitheatre seat tiers 0 and 1 (islands #5..#18 around (-80..-100, -80..-87), 0.6 and 1.3 m high;
  built in `src/world.ts`, search `AMPHITHEATER`). Tiers 2 and 3 already have round colliders; tiers 0 and 1 were left
  open because the `amphitheater` stage marks stand ON them. Wanted: give tiers 0/1 colliders whose top is the tier
  height (so marks on top stay valid: a mark stands on the box top, `groundHeight` in collide.ts). Check with
  `npx vitest run src/quests/stages.test.ts -t amphitheater` that the marks still pass; if the stage test treats any
  box under a mark as "inside", request an allow entry instead.
  Also Turfton meshes from `src/districts.ts` (greenhouse poles at (53.2/66.8, +-15/+-45), posts at (-78..-160,
  75..98), a stall/bench at (-196, 195) and (-10, -11), small posts (-11.8,-8.5), (-8.2,-8.5), (-195.2,197.4)) and a
  `home-plate` text plate (on the Double Pot sandwich board or podium: plates on something already collided are fine to
  allow).
- frostbite-fells (19): the Frozen Birdbath Basin rim ring at (0,-350) (12 islands, 33-50% covered; built in
  `src/biomes.ts`): make its ring colliders follow the rim (rows of rounds), keeping any opening the basin has; meshes at
  (-53,-513.6)/(-53,-526.4) 5.6x5.3x3.6 m and (37.2/42.8,-535.8) 0.3x3.9x3.4 m (find them by position in biomes.ts or
  `src/tundra*`/settlement builders).
- cloverfield-farms (4): long meshes 174 m x 1.5 m x 2.3 m at z 225.1 and 235.4 (x -190..190): probably canal walls
  or banks (`src/water.ts` / `src/waterworks.ts` / `src/terrainMesh.ts`). If they are retaining walls whose top is
  the walk level, request an allow entry; if they stand up as walls, a wall collider (do NOT block bridges: keep the
  bridge spans open, see `bridgeParapets` in src/waterworks.ts for where bridges cross).
- the four map corners (+-1795, +-1797): 13.8 x 0.5 x 10 m meshes, 33% covered (the world's edge fence/wall,
  `clampToWorld` keeps you in anyway). Find the builder (grep `fenceEdge` / `WORLD_HALF` edge walls); a collider or
  an allow entry ("the world edge clamp stops the gnome first").
- south-shore: mesh #14 at (-366.7, 1019.8), 1057.8 x 46.3 x 12.6 m (one merged island: a sea wall / promenade
  wall / dune bank?) — identify; probably an allow entry. `home-plate` at (-566,1058) on a hamlet signpost in
  `src/living/hamletDunelow.ts` (the signpost is solid: allow).
- dust-flats: `home-plate` at (561,-42) (underspan sign, 33%): allow or extend the stake box.
- north-highlands: mesh at (1797.6,-1795) (a map corner, above).

## Files you own
`src/world.ts` (amphitheatre and Turfton scatter only; NOT the beginPropSolids/endPropSolids lines), `src/districts.ts`,
`src/biomes.ts`, `src/water.ts`, `src/terrainMesh.ts`, the map-edge builder you find, `src/living/hamletDunelow.ts`,
`src/societies/underspan/build.ts`. Not quest, cutscene or interior files; not `src/solidClear.ts` (W5).

## Done when
See _common.md "Checks", plus the full coverage report shows 0 uncovered apart from your requested allow entries,
and `npx vitest run src/quests/stages.test.ts` shows no new failure from your changes.
