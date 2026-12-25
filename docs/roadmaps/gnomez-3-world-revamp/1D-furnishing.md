Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
Rooms are furnished with real prefabs picked by tags from `@lawn/prefabs`: beds in bedrooms, stoves and cupboards in
kitchens, benches and racks in workshops, shelves and crates in stores, and every room gets storage pieces (chests,
crates, barrels, sacks) to search. Pieces stand against walls, keep doors clear, are solid where the prefab has a
footprint, and are streamed in near the player.

## Read first
- `games/gnomez-3/src/view/furnishPlan.ts` and `games/gnomez-3/src/view/furniture.ts`: the stubs you fill (keep every exported name and signature).
- `games/gnomez-3/src/world/interiors/planner.ts` (`planBuilding(lot)`; rooms are `{ id, kind, x, y, w, h }` in cells, the interior of a room is its rect; walls, doors (`Cell.Door`) and windows are the cells around it) and `games/gnomez-3/src/world/types.ts` (`RoomKind = 'hall' | 'living' | 'kitchen' | 'bed' | 'bath' | 'store' | 'office' | 'workshop' | 'barracks'`).
- `packages/prefabs/src/types.ts` (`PrefabDef`: `id`, `category`, `tags`, `uses`, `mount?: 'floor' | 'wall'`, `footprint?: { r, h }`) and `packages/prefabs/src/batch.ts` (`buildStaticPrefabs(placements: StaticPrefabPlacement[])` with `{ id, x, y, z, yaw, scale }`, `disposeStaticBatch(group)`). `allPrefabs()` and `getPrefab(id)` are exported from `@lawn/prefabs`.
- `games/gnomez-3/src/view/buildings.ts` (`createBuildings` update loop: distance test, build cap per update, `drop`, colliders cache) for the streaming pattern, and `games/gnomez-3/src/view/buildingsGeometry.ts` (`Box`, `CELL_M`, `slabTop(lot, heightAt)`: the floor height furniture stands on).

## Change
- `games/gnomez-3/src/view/furnishPlan.ts`:
  - `export const ROOM_TAGS: Record<RoomKind, { want: readonly string[]; storage: readonly string[] }>`. Start from: bed `['bed','blanket','cushion','chest','wardrobe','lamp','rug']`, living `['chair','table','bench','seat','shelf','hearth','lamp','rug','stool']`, kitchen `['kitchen','stove','oven','pot','counter','table','cabinet','jar']`, bath `['bucket','basin','tub','towel','bathroom']`, store `['shelf','rack','crate','box','barrel','sack','storage']`, office `['desk','chair','shelf','cabinet','office','lamp']`, workshop `['bench','tool','rack','anvil','workbench','vice','crate']`, barracks `['bed','bedroll','rack','chest','stool']`, hall `['bench','table','lamp','rug','stand']`; storage for every room: `['chest','crate','barrel','sack','storage','box','cabinet']`. Tune the lists so each room kind has at least 4 `want` candidates and 3 storage candidates after the filter below (print counts while you work).
  - `export const DENY_TAGS`: tags of other games' themed sets that would look wrong here, e.g. `'gta','casino','gambling','golf','bowling','snigms','gnomazon','diner','mole','loamdeep','slot','arcade'`; extend as you find more.
  - Candidate filter (compute once, lazily): `category` is `'furniture'` or `'container'`; `mount !== 'wall'`; no tag in `DENY_TAGS`; footprint radius (if any) <= 1.2 m. A candidate's weight = number of its tags in the room's list. Storage candidates: category `'container'`, or a `storage`-list tag.
  - `furnishLot(lot, plan)`: for each room: slots along its inner wall edge, one slot per 1.5 m (3 cells), skipping slots within 2 cells of a Door cell or a Window cell on that edge. Count = `round(slots * a.furnish)` where `a = archetypeById(plan.arch) ?? archetypeForLot(lot)` (at least 1 storage piece in every room with 2+ slots; `store` rooms are half storage). For slot `i` of room `r` use `key = mixSeed(lot.seed, r.id, i)` (from `../world/rng`) and `stablePick(lot.seed, key, candidates)`; storage slots pick from storage candidates. Position: slot centre, pushed in from the wall by the footprint radius (default 0.4 m); yaw faces into the room (back to the wall). Coordinates: `x = (lot.x + cellX / 4) * 2`, `z = (lot.y + cellY / 4) * 2` (cell centre +0.25 m). `solidR`/`solidH` from `footprint` (0 if none). Return [] for lots with `lot.landmark`, and for archetypes with the `open` feature.
- `games/gnomez-3/src/view/furniture.ts`, `createFurniture(scene, heightAt)`: per lot whose centre is within 60 m of `center` (keep +15 m hysteresis), build once (at most 2 lots per `update`): `plan = planBuilding(lot)` (cache by lot id), `furnishLot`, then one `buildStaticPrefabs` group with `y = slabTop(lot, heightAt)`; add to the scene. Drop lots that go out of range (`disposeStaticBatch`). `colliders()`: a `Box` per solid piece (square of side 2 * solidR round x, z; minY = slab, maxY = slab + solidH), cached and rebuilt only when the set of built lots changes. `dispose()` drops all. Skip lots with `lot.landmark`.
- New `games/gnomez-3/src/view/furnishPlan.test.ts`: every room kind has >= 4 want and >= 3 storage candidates; `furnishLot` is deterministic; on 50 seeded res/com/ind/mil lots (sizes 10..20) every placement is inside its room rect, no placement is within 1 cell of a door cell, every room with 2+ slots has a storage piece, no denied tag appears, and at least 10 distinct prefab ids appear in total. Also: with the candidate list extended by one fake candidate, at most 25% of placements change (stability).
- New `games/gnomez-3/src/view/furniture.test.ts`: building a lot near the centre adds a child to the scene and gives colliders; moving far away removes it; `dispose` empties the scene. (Follow `src/view/buildings.test.ts` for setup; prefabs build fine under vitest there.)

## Contract
Keep `FurniturePlacement`, `furnishLot(lot, plan)`, `createFurniture(scene, heightAt): { update(center, lots), colliders(), dispose() }` exactly as in the stubs. `src/play/main3d.ts` already calls them (do not edit it).

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/view/furnishPlan.test.ts src/view/furniture.test.ts` passes. (Issue 1A is changing `planBuilding` at the same time: plans gain `body`, `arch`, `storeys`; rooms stay in plan-local cells. Your code must work with and without those fields.)

## Out of scope
`src/view/buildings.ts`, `src/view/buildingsGeometry.ts` (1C), `src/world/*`, `src/play/main3d.ts`, `src/game/search.ts`, `packages/prefabs` (use existing prefabs only).
