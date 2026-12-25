Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` and `docs/roadmaps/gnomez-3-world-revamp/_env2.md`. Both apply.)

## Goal
Fields look like fields: FARM tiles grow their field's crop in rows (wheat and barley as low golden rows, cabbages,
pumpkins, carrots, radishes, sunflowers, hay bales and haystacks on hay fields, bare earth on fallow), hedgerow tiles
show a hedge instead of a forest tree, and pasture and golf rough are open grass with only the odd tree.

## Read first
- `games/gnomez-3/src/view/natureScatter.ts` (`scatterCell(cellX, cellY, originX, originY, tile, sig, seed = 0)`, `AREA_NATURE`, `Placement`) and `games/gnomez-3/src/view/nature.ts` (`createNature(scene, heightAt, seed, world?)`: `world` is a new, still unused parameter; find where `scatterCell` is called; trees are scaled by `ALL_TREE_PREFABS`).
- `games/gnomez-3/src/view/nature.test.ts`.
- `games/gnomez-3/src/world/landuse.ts` (`fieldAt`, `placeAt`).
- `games/gnomez-3/src/game/collide.ts` lines 70-85: a TREE tile blocks walkers, so it must always show something solid (a tree or a hedge).
- `packages/prefabs/src/catalog/gnomez3-wilds.ts` (round 1's birch and grey dead tree) and `packages/prefabs/README.md` "Add a prefab", `docs/roadmaps/prefab-library/_common.md`.

## Change
- `games/gnomez-3/src/view/natureScatter.ts`: add an optional last parameter `world?: MacroWorld` to `scatterCell`. When given:
  - T.FARM tiles: `f = fieldAt(world.spec.seed, wx, wy)` (allotment plots: if `placeAt(world, wx, wy).use === 'allotments'` use `fieldAt(seed, wx, wy, PLOT_TILES)`; cache the use per cell like the area cache). Crop rows: only on tiles where the row coordinate (`wy` if `rowsAlongX` else `wx`) is even. Prefab per crop: wheat `wheat-row`, barley `barley-row` (new prefabs below), cabbage `crop-cabbage-0..2`, pumpkin `crop-pumpkin-0..2`, carrot `crop-carrot-0..2`, radish `crop-radish-0..2` (growth stage from a hash of the field id), sunflower `giant-sunflower` every 3rd tile scaled 0.35, hay `hay-bale` on 1 tile in 25 and `haystack` on 1 in 200, fallow nothing. Rows are props (`tree: false`), yaw 0 or PI/2 to follow the row, scale 0.9..1.1, only in bands 0 and 1 (within 250 m), with the band keep-probability as for props.
  - T.TREE tiles where `fieldAt(seed, wx, wy).edge === 1` and the tile's use is farmland: a `hedge-wall` prefab (check its size in `packages/prefabs/src/catalog/gta-park-kit*.ts`; scale it to about 2 m long and 1.5-2 m tall, yaw along the hedge line) instead of a tree, `tree: false` but never thinned in bands 0-1.
  - T.GRASS tiles whose use is pasture or golf: no trees except `grassTree / 4`; props as the area says.
  - Everything else as now. Keep the cell-level cache so `placeAt` is called a handful of times per cell, not per tile.
- `games/gnomez-3/src/view/nature.ts`: pass `world` through to `scatterCell`. Make sure new prefab ids are built (instanced) like the existing props.
- `packages/prefabs/src/catalog/gnomez3-wilds.ts`: add `wheat-row` (a 2 m long strip of golden stalks with ears, about 0.6 m tall, a few box/cone parts) and `barley-row` (paler, drooping ears, 0.5 m), category 'prop', uses ['place'], tags ['crop','field','farm', ...], 4+ examine lines in the gnome voice (Fencelands gnomes farm the Tall Ones' old beds; the grey moss does not eat grain). `npm test -w packages/prefabs` must pass.
- `games/gnomez-3/src/view/nature.test.ts`: keep passing; add: with a small fake world whose `placeAt` use is farmland (build a real shaped world as `src/world/landuse.test.ts` does, and pick a farmland area by scanning `placeAt`), a FARM-only tile plane yields crop placements with prefab ids from the crop table, a field's tiles all use the same crop family, and a TREE tile on a hedge edge yields `hedge-wall`.

## Contract
`scatterCell(cellX, cellY, originX, originY, tile, sig, seed = 0, world?: MacroWorld)`; `createNature(scene, heightAt, seed, world?)` unchanged.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/view/nature.test.ts` and `npm test -w packages/prefabs` pass.

## Out of scope
`src/world/*`, `src/view/terrainMesh.ts` (2E), `src/view/landProps.ts` (2D), `src/ui/`, `src/play/main3d.ts`.
