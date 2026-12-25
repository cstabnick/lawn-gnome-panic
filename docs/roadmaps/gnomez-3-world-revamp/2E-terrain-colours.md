Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` and `docs/roadmaps/gnomez-3-world-revamp/_env2.md`. Both apply.)

## Goal
From a distance you can read the land: golden wheat fields, pale barley, dark green cabbage beds, brown fallow, striped
mown fairways, bright greens, sand bunkers, dusty farm tracks, and suburb lawns, each its own ground colour.

## Read first
- `games/gnomez-3/src/view/terrainMesh.ts`: `createTerrain(scene, world?)` (the `world` parameter is new and unused), `tileColour(views, x, y, worldX, worldY, out, at)`, `TILE_RGB`, the per-vertex noise, how chunks are built (vertex sampling step, LOD) and rebuilt.
- `games/gnomez-3/src/view/terrainMesh.test.ts`.
- `games/gnomez-3/src/world/landuse.ts`: `fieldAt`, `placeAt`, `golfCourse`, `golfPartAt`, `PLOT_TILES`.

## Change
- `games/gnomez-3/src/view/terrainMesh.ts`: pass `world` down to where `tileColour` runs (a module-level variable set by `createTerrain` is fine if the code is shaped that way; keep it per terrain instance if possible). In `tileColour`, when `world` is set:
  - FARM: colour by `fieldAt(world.spec.seed, worldX, worldY).crop` (allotments: `PLOT_TILES` when `placeAt(...).use === 'allotments'`): wheat 0xc9a648, barley 0xd6c27a, cabbage 0x4f7a3a, pumpkin 0x6b7a35, carrot 0x5e8a3c, radish 0x6a8f45, sunflower 0x7f8f3a, fallow 0x7a5a3c, hay 0xa8a45a; row stripes: darken 12% on odd rows (row coordinate as `rowsAlongX ? worldY : worldX`).
  - PARK whose use is golf: `golfPartAt(course, worldX, worldY)`: green 0x4fa040, tee 0x58a84a, fairway 0x5c9a44 with mowing stripes (lighter by 8% on every other 4-tile band across the hole), else the PARK colour.
  - BEACH inside a golf area: bunker sand 0xe2d3a0.
  - ROAD tiles with `roadCond` around 120 (farm tracks; check `views.roadCond`): dusty 0x9a8060 instead of asphalt.
  - GRASS/PARK in suburb areas: lawn 0x5f9a48.
  - Cache per call site: `placeAt` once per 8x8-tile block (a small Map keyed by block), not per vertex; terrain rebuild time must not grow by more than 30% (measure with a quick timing in the test).
  - Without `world` everything is as before.
- `games/gnomez-3/src/view/terrainMesh.test.ts`: keep passing; add: with a real shaped world (seed 1337, 'fenced-basin', 16 regions, built as `src/world/landuse.test.ts` does) and a farmland tile, the colour of a FARM tile on a wheat field is golden (r > g > b) and differs from a fallow field's; without a world the colour equals the old `TILE_RGB` colour.

## Contract
`createTerrain(scene, world?)` unchanged otherwise; `heightAt` unaffected.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/view/terrainMesh.test.ts` passes.

## Out of scope
`src/world/*`, `src/view/nature*.ts`, `src/view/landProps.ts`, `src/play/main3d.ts`.
