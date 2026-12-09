Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` and `docs/roadmaps/gnomez-3-world-revamp/_env2.md`. Both apply.)

## Goal
Each kind of made land has its own furniture so it reads at a glance: golf links have a flagstick on every green, tee
markers and a tee sign at every tee, rakes by bunkers, a clubhouse-style bench and a ball washer here and there;
allotments have beds, cold frames, water butts and a potting shed; commons have park benches, a noticeboard and the
odd bandstand or duck house; pasture has dry-stone walls along field edges, field gates and a scarecrow; farmland has
scarecrows, field gates at track ends and hay on hay fields' edges.

## Read first
- `games/gnomez-3/src/view/landProps.ts` (the stub you fill; already created and updated from `src/play/main3d.ts`).
- `games/gnomez-3/src/view/nature.ts` (how cells of 32 tiles stream round the camera: cell keys, build cap per update, drop, window origin, `heightAt`) and `games/gnomez-3/src/view/natureScatter.ts` (`CELL_TILES`, `hashTile`, `unit`, window-local tile -> scene metres: `x = (wx - originX) * 2 + 1`).
- `games/gnomez-3/src/world/landuse.ts`: `placeAt`, `fieldAt`, `golfCourse`, `golfPartAt`, `GOLF`.
- `packages/prefabs/README.md` "Use it": `buildStaticPrefabs(placements)` / `disposeStaticBatch(group)`.
- The kernel tile plane is `views.tile` (window-local, index `ly * 2048 + lx`), tile ids in `_env2.md`.

## Change
- `games/gnomez-3/src/view/landProps.ts`, `createLandProps(scene, world, heightAt)`:
  - Stream 32-tile cells within 160 m of `center` (drop beyond 200 m), at most 2 cell builds per `update`. Per cell: find the uses present by calling `placeAt` on the cell's 4 corners and centre (skip the cell when all are 'wild' or 'suburb'), then place props with a pure function `landPropsForCell(world, cellX, cellY, originX, originY, tile): StaticPrefabPlacement-like[]` (export it for tests) and build one `buildStaticPrefabs` group per cell, y from `heightAt`.
  - Only place a prop on a tile whose kernel tile matches (do not put a bench in a pond or on a road), and only where `placeAt` of that tile has the right use.
  - golf (per area: `golfCourse(seed, areaAt(seed, wx, wy))`, cached by area id): `golf-flagstick` at each green centre; `tee-marker` pair 1 m either side of each tee centre plus a `tee-sign` 2 m behind; one `bunker-rake` beside each bunker; per course one `ball-washer` and two `park-bench` near the first tee; a few `yardage-post` along fairways (every 40 tiles from the tee).
  - allotments (`fieldAt(seed, wx, wy, PLOT_TILES)`): at each plot's corner tile (the min x/min y corner) one of `allotment-bed`, `cold-frame`, `water-butt` (stable per plot), and one `potting-shed` per 6 plots.
  - common: `park-bench` on 1 PARK tile in 300, `park-noticeboard` once per area (nearest PARK tile to the area seed point), `bandstand` or `duck-house` (by area hash, 1 per area).
  - pasture: `dry-stone-wall` (check its length in the catalog; step along the edge by that length) on tiles where `fieldAt(seed, wx, wy).edge` is 1 or 3 (yaw along the edge), a `field-gate` where an edge meets a track (edge 2), one `scarecrow` or `croft-scarecrow` per field on 1 in 3 fields.
  - farmland: `field-gate` where a hedge (edge 1) meets a track (edge 2), one `croft-scarecrow` on 1 in 4 fields (at the field's centre-ish tile), `hay-bale` stacks of 3 at the edge of hay fields (1 per field).
  - Check every prefab id you use exists (`grep -rn "id: '<id>'" packages/prefabs/src/catalog`); swap for a close existing one if not. Do not add prefabs.
  - `dispose()` drops all cells.
- New `games/gnomez-3/src/view/landProps.test.ts`: with the shaped world (seed 1337, 'fenced-basin', 16 regions; build as `src/world/landuse.test.ts` does) find a golf area and a pasture area by scanning `placeAt`; build a fake tile plane (Uint8Array 2048*2048) that is PARK on the golf area's tiles and GRASS elsewhere, with the window origin chosen so the area is inside; `landPropsForCell` over the cells round a green gives a `golf-flagstick` within 1 tile of the green centre; pasture cells give `dry-stone-wall`s; results are deterministic; no prop lands on a tile of the wrong kind; and `createLandProps` builds and disposes cleanly (scene children back to 0).

## Contract
`createLandProps(scene, world, heightAt): { update(center, views, originX, originY), dispose() }` (fixed). Scene metres: window-local tile * 2 (+1 for the tile centre).

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/view/landProps.test.ts` passes.

## Out of scope
`src/world/*`, `src/view/nature*.ts` (2C), `src/view/terrainMesh.ts` (2E), `src/play/main3d.ts`, `packages/prefabs`.
