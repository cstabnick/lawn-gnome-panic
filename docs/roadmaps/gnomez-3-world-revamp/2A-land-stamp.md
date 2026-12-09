Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` (environment, units, round-1 foundation) and `docs/roadmaps/gnomez-3-world-revamp/_env2.md` (round-2 foundation, tile ids). Both apply to this issue.)

## Goal
The land between settlements stops being trees everywhere: farmland areas become a patchwork of FARM fields with
hedgerows and farm tracks, pasture is open grass, golf links get mown fairways, greens, sand bunkers and a pond,
allotments are small plots with paths, commons are mown greens. Forests ('wild' areas) stay as they are. Farmsteads
gather in farmland.

## Read first
- `games/gnomez-3/src/world/landuse.ts` (all of it) and `games/gnomez-3/src/world/landStamp.ts` (the stub you fill).
- `games/gnomez-3/src/world/materialize.ts`: `materializeChunk` (where `stampLandUse(w, out)` is called: after lots, sites, landmarks, suburbs and homesteads, before `placeTrees`), `setTile`, `indexOf`, the water invariant at the end.
- `games/gnomez-3/src/world/flora.ts`: `placeTrees` turns GRASS/FOREST/HILL/SWAMP tiles into TREE tiles at different densities, and `out.trees` must list exactly the TREE tiles it makes (a test checks "tree tiles equal trees.length").
- `games/gnomez-3/src/world/homesteads.ts`: setting choice and farmstead odds.
- `games/gnomez-3/src/world/materialize.test.ts` (speed limits: one chunk under 500 ms after warm-up, a region under 8000 ms).

## Change
- `games/gnomez-3/src/world/landStamp.ts`, `stampLandUse(w, out)`:
  - Speed matters (a chunk is 1024x1024 tiles). Find the land use on a coarse grid: call `placeAt(w, wx, wy)` once per 4x4-tile block (at the block centre) and use it for the 16 tiles. Skip blocks whose use is 'wild' or 'suburb' immediately.
  - Only change tiles that are GRASS, FOREST or HILL (never roads, streets, settlement ground, lots, sites, water, the Fence).
  - farmland: per tile `f = fieldAt(seed, wx, wy)`: edge 1 (hedgerow) -> TREE on tiles where `(wx + wy) % 2 === 0`, GRASS otherwise; edge 2 (track) -> ROAD with `roadCond = 120`; edge 3 -> GRASS; edge 0 -> FARM with `roadCond = 160` (as paintLot does for farm lots), except crop 'hay' and 'fallow' fields which also become FARM. Every TREE tile you make must be pushed to `out.trees` as `{ x: localX, y: localY, species: 2 }` (region-local = tile - out.originX / originY) because placeTrees runs after you and only appends.
  - pasture: FOREST and HILL -> GRASS (open grazing), and field edges from `fieldAt(seed, wx, wy, FIELD_TILES)` edge 2 -> ROAD (cond 120). Leave edge 1/3 as GRASS (the view puts dry-stone walls there).
  - golf: `c = golfCourse(seed, areaOfThisBlock)` (`areaAt(seed, wx, wy)` gives the AreaInfo; cache the course per area id inside the call). Per tile `golfPartAt(c, wx, wy)`, but only when `placeAt` says the tile's block is golf: rough -> GRASS (FOREST becomes GRASS except where `hash(wx, wy) < 0.08`, kept as FOREST clumps), fairway/green/tee -> PARK, bunker -> BEACH, pond -> WATER with `out.water[i] = 60`.
  - allotments: `fieldAt(seed, wx, wy, PLOT_TILES)`: edge 0 -> FARM (cond 160), any edge -> PARK (paths).
  - common: PARK, except tree clumps: tiles with `hash(wx >> 3, wy >> 3) < 0.12` stay as they are.
  - After stamping, keep the water invariant (only WATER/SWAMP have water; you set water only on WATER).
  - Mark tiles you stamped so placeTrees does not plant trees on them: placeTrees only converts GRASS/FOREST/HILL/SWAMP, so FARM, PARK, ROAD, BEACH, WATER are safe; for pasture/golf rough GRASS, reduce stray trees by leaving them as GRASS (8% tree chance there is fine).
- `games/gnomez-3/src/world/homesteads.ts`: when the candidate's centre has `placeAt(w, x, y).use === 'farmland'`, use setting `'field'` and make it a farmstead with probability 0.8 (instead of the current odds); when the use is `'suburb'`, `'golf'`, `'allotments'` or `'common'`, reject the candidate. Raise the per-region attempts or count only if farmland regions end up with fewer than 6 farmsteads on average. Keep ids, determinism and `fitsOneChunk`.
- New `games/gnomez-3/src/world/landStamp.test.ts`: with the shaped world from `src/world/landuse.test.ts` (seed 1337, fenced-basin, 16 regions), find (by scanning `placeAt` on a 200-tile grid) one area each of farmland, pasture, golf, allotments, common; materialize the chunk containing each area's seed point and check: farmland area has FARM, ROAD and TREE tiles inside it; golf has PARK, BEACH and WATER; allotments FARM and PARK; pasture has no FOREST tiles within 40 tiles of its seed point that are also in the same area; every TREE tile is listed in `trees`; materializing twice is byte-equal; and a chunk materializes in under 500 ms after a warm-up chunk.
- Update `games/gnomez-3/src/world/homesteads.test.ts` if it breaks.

## Contract
`stampLandUse(w: MacroWorld, out: RegionTiles): void` (signature fixed). Pure in (w, tile coords): the same world tile gets the same result in any chunk.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/world` passes (another worker is filling `src/world/sprawl.ts` at the same time; if a failure is clearly in their file, say so).

## Out of scope
`src/world/landuse.ts`, `src/world/names.ts`, `src/world/areas.ts`, `src/world/materialize.ts` (already hooked), `src/world/sprawl.ts` (2B), everything in `src/view/` and `src/ui/`.
