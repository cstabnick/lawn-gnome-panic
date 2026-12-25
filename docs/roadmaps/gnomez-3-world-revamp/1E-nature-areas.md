Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
The wilds are cut into named areas about 400 m across, each with its own kind and look: a pinewood is dark pines, a
birch grove pale birches, an orchard rows of fruit trees, a meadow open grass with flowers, a heath ferns and rocks,
a greywood dead grey trees (the moss got there), a toadstool glade mushrooms, a crags area boulders. Walking from one
into the next visibly changes the scenery, so the player can tell where they are. The forest stays dense: trees
change species, not count, except in meadows and orchards where the forest opens up.

## Read first
- `games/gnomez-3/src/world/areas.ts`: the stub you fill (keep every export and signature).
- `games/gnomez-3/src/view/natureScatter.ts`: `scatterCell` and the prefab lists. `games/gnomez-3/src/view/nature.ts` (`createNature(scene, heightAt, seed)`: `seed` is already a parameter, unused; find where `scatterCell` is called and how placements become `buildPrefabInstances` per prefab id).
- `games/gnomez-3/src/view/nature.test.ts`, `games/gnomez-3/src/game/collide.ts` lines 70-85 (`T.TREE` tiles block walkers: **a TREE tile must always keep a visible tree**, otherwise the player hits an invisible wall).
- `games/gnomez-3/src/world/rng.ts` (`hash2`, `mixSeed`), `games/gnomez-3/src/world/spatial.ts` (`nodesInRect(w, x0, y0, x1, y1)`), `games/gnomez-3/src/world/types.ts` (`SettlementNode { id, x, y, kind, radius }` in world tiles).
- `packages/prefabs/README.md` ("Add a prefab") and `docs/roadmaps/prefab-library/_common.md` (prefab rules), `packages/prefabs/src/catalog/index.ts` (how catalog files are registered).

## Change
- `games/gnomez-3/src/world/areas.ts`:
  - `areaAt(seed, wx, wy)`: jittered-grid Voronoi. Grid cell `AREA_CELL_TILES` (200 tiles); each grid cell has one seed point at a hashed offset (`hash2(gx, gy, mixSeed(seed, 0xa7ea))` etc.); the area is the nearest seed point among the 3x3 neighbouring grid cells. Warp the lookup point a little with a cheap noise (+-30 tiles, from `hash2` of coarse coords, smoothly interpolated) so borders are not straight. `id = gx * 65536 + gy` (as unsigned). `kind`: stable pick by the point's hash from `AREA_KINDS` with weights pinewood 3, birch-grove 2, oak-wood 3, orchard 1, meadow 2, heath 1.5, deadwood 1, mushroom-glade 0.7, rocky 1 (use `stablePick` from `./stablePick`). `name`: `${WORD} ${NOUN}` with WORD a stable pick from `['Thimble','Kettle','Bucket','Twine','Peg','Button','Ladle','Sorrel','Cobble','Nettle','Wick','Spindle','Crock','Mallow','Bramble','Pipkin','Tallow','Hob','Dibber','Trug']` and NOUN a stable pick from the kind's nouns: pinewood `['Pines','Pinewood']`, birch-grove `['Birches','Silverwood']`, oak-wood `['Oaks','Oakhanger']`, orchard `['Orchard','Apple Rows']`, meadow `['Meadow','Lea']`, heath `['Heath','Furze']`, deadwood `['Greywood','Deadwood']`, mushroom-glade `['Toadstools','Capfield']`, rocky `['Stones','Crags']`. Must be fast: under 2 microseconds per call on average (it runs per tile of every scatter cell; cache the 3x3 seed points per grid cell in a small Map if needed).
  - `nearestSettlement(world, wx, wy)`: search `nodesInRect` in growing squares (radius 512, 1024, 2048, then all nodes) for the node with the smallest `max(0, dist - radius)`; `distM` is that times 2; `bearing` from the vector (node - point) with N = -y, E = +x, 8 sectors. null when the world has no nodes.
- `games/gnomez-3/src/view/natureScatter.ts`: add an optional last parameter `seed = 0` to `scatterCell` and use `areaAt(seed, wx, wy).kind` per tile (cache per cell: compute the area for the cell's 4 corners and centre; if all equal use that, else look up per tile). Per area kind a table `AREA_NATURE: Record<AreaKind, { trees: readonly string[]; forestKeep: number; grassTree: number; props: readonly string[]; propChance: number }>`:
  - T.TREE tiles: always a tree (the `roll < 0.8` check goes away), species from the area's `trees`.
  - T.FOREST tiles: tree chance 0.35 * `forestKeep` (meadow 0.25, orchard 0.3, heath 0.6, others 1).
  - T.GRASS / T.HILL / T.PARK tiles: tree chance `grassTree` (orchard: instead, a tree exactly on tiles where `wx % 5 === 0 && wy % 5 === 0`, rows of fruit trees); props from the area's `props` with `propChance` (meadow flowers, heath ferns and rocks, rocky boulders, mushroom-glade mushrooms, deadwood stumps and logs).
  - Pick prefabs with existing ids where they exist. Known tree prefabs: `broadleaf-tree`, `layered-pine-tree`, `city-round-tree`, `cone-pine`, `island-pine`, `island-oak`, `giant-oak`, `croft-oak-0`, `croft-oak-1`, `croft-oak-2`, `croft-apple-tree`, `pear-tree`, `tree-stump`. Find flower, fern, rock, boulder, mushroom and log prefabs with `grep -rn "id: '" packages/prefabs/src/catalog | grep -i <word>`. Keep at most 6 prefab ids per area (each id is one instanced mesh per cell).
  - Keep `CELL_TILES`, `bandSig`, band thinning (`KEEP_BY_SIG`, but never thin a T.TREE tile below what the camera's near band shows: thinning applies only beyond 150 m as today) and the `Placement` shape.
- `games/gnomez-3/src/view/nature.ts`: pass `seed` through to `scatterCell`. Nothing else unless the instancing needs the new prefab ids registered somewhere.
- New prefabs only for what is missing, in a new `packages/prefabs/src/catalog/gnomez3-wilds.ts` registered in `packages/prefabs/src/catalog/index.ts` the same way other catalog files are: a `birch-tree` (white trunk with dark bands, light green crown, 8-11 m tall like the other trees), a `grey-dead-tree` (bare grey trunk and 3-4 branches, moss-grey, for greywoods), and a `toadstool-cluster` if no mushroom prop exists. Follow the prefab rules (tags, 4+ examine lines in the gnome voice: Fencelands gnomes call the grey moss "the moss" and dead trees "greyed"; `npm test -w packages/prefabs` must pass).
- New `games/gnomez-3/src/world/areas.test.ts`: deterministic; neighbouring tiles are almost always the same area; over a 4000x4000-tile square at least 7 kinds appear and area sizes average 150-300 tiles across; names are `Word Noun` from the lists; speed (1e6 calls < 2 s); `nearestSettlement` on a small built world (see how `src/world/lots.test.ts` builds one) returns the right node and bearing for a point due east of a node ('W').
- `games/gnomez-3/src/view/nature.test.ts`: keep passing; add: a T.TREE tile always yields a tree placement in band 0; two cells in areas of different kinds use different tree prefab sets.

## Contract
`areaAt(seed, wx, wy): AreaInfo`, `nearestSettlement(world, wx, wy)`, `AREA_KINDS`, `AREA_CELL_TILES`, `AreaKind`, `Bearing` exactly as in the stub (the wayfinder HUD, issue 1F, calls them). `scatterCell(cellX, cellY, originX, originY, tile, sig, seed = 0)`.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/world/areas.test.ts src/view/nature.test.ts` passes.
- `npm test -w packages/prefabs` passes.

## Out of scope
`src/view/buildings*.ts`, `src/view/furn*.ts`, `src/world/*` other than `areas.ts`, `src/ui/*`, `src/play/main3d.ts`, `src/world/flora.ts` (kernel trees stay as they are).
