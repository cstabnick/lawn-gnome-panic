Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
The land between settlements gets homesteads: farmsteads (farmhouse + barn + shed together) by roads and in fields,
cabins in woods, bunkers and watchtowers on hills, ruins anywhere. They are ordinary lots with an archetype and a
'wild' district style, so the existing building, search and furniture code shows and uses them. Tall landmarks get a
little more frequent so there is always one in sight to steer by.

## Read first
- `games/gnomez-3/src/world/landmarks.ts`: the pattern to copy (per-region cached placement, `fitsOneChunk`, avoid settlements, sites and the gate; `landmarkLots(w, cx, cy)` filters a region's list to one chunk).
- `games/gnomez-3/src/world/materialize.ts` lines 240-310: how site lots and landmark lots are stamped (`paintLot`, `setTile`, `indexOf`, the "only on plain natural land" check) and listed (`out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy })`).
- `games/gnomez-3/src/world/archetypes.ts`: `archetypeForLot(lot, wildSetting)`, `districtStyleFor(seed, id, 'wild')`, `BUILDING_ARCHETYPES` (`wild` field).
- `games/gnomez-3/src/world/shape.ts`: `shapedField(spec, wx, wy) -> { elev, moisture, waterLevel }`, `insideFence(spec, wx, wy)`, `shapeInfo(spec)`.
- `games/gnomez-3/src/world/roads.ts`: `roadsInRect(w, x0, y0, x1, y1): RoadEdge[]` (`pts` = x0,y0,x1,y1,... world tiles).
- `games/gnomez-3/src/world/materialize.test.ts`, `games/gnomez-3/src/world/lots.test.ts`.

## Change
- `games/gnomez-3/src/world/homesteads.ts` (replace the stub; keep `homesteadLots(w: MacroWorld, cx: number, cy: number): Lot[]`):
  - Per 2048-tile region (cache per world in a `WeakMap` like landmarks.ts), seeded by `makeRng(mixSeed(spec.seed, rx, ry, 0x4057))`. Only when `w.spec.shape` is set (return [] otherwise, like landmarks).
  - Place 14 + rng.int(10) homesteads per region, each with up to 20 attempts. A homestead is 1 lot, or for a farmstead 2-3 lots side by side with a 2-tile gap (farmhouse, barn, optional shed). Lot sides 8..16 tiles (shed 6..8).
  - Setting of a candidate centre: `hill` when `elev > 0.65`, `forest` when `moisture > 0.54`, `roadside` when any road point of `roadsInRect(w, x-30, y-30, x+30, y+30)` is within 30 tiles but none within 8 tiles, else `field`. Farmsteads only in `field` or `roadside`.
  - Reject like landmarks: water (`elev < waterLevel + 0.05`), `elev > 0.79`, outside the Fence (all 4 corners `insideFence`), within `radius + 16` tiles of a settlement node, within 24 tiles of a site rect, within 160 of the gate rect, overlapping another homestead or landmark lot (+4 tiles), not `fitsOneChunk`.
  - Lot fields: `id = 0x6800000 + rx * 4096 + ry * 64 + k` (k < 64, one per lot), `zone: 'farm'` for farmstead lots in fields, else `'res'`; `door` facing the nearest road when roadside, else `rng.int(4)`; `seed: rng.int(2 ** 31)`; `landmark: null`; `style: districtStyleFor(spec.seed, id, 'wild')`; `arch`: farmstead lots get `'farmhouse'`, `'barn'`, `'shed'` in order; others `archetypeForLot(lotSoFar, setting).id`.
  - Export also `homesteadsOfRegion(w, rx, ry): Lot[]` for tests.
- `games/gnomez-3/src/world/materialize.ts`: right after the Tall landmarks loop and before `placeTrees`, stamp `homesteadLots(w, cx, cy)` the same way landmarks are stamped (skip a lot unless every tile is GRASS, FOREST, HILL, BEACH or SWAMP; then `paintLot(out, lot)` and push it with chunk-local coords). Nothing else changes order.
- `games/gnomez-3/src/world/landmarks.ts`: `const count = 2 + rng.int(5)` becomes `4 + rng.int(5)`. Nothing else.
- New `games/gnomez-3/src/world/homesteads.test.ts`: with a shaped world (copy how `lots.test.ts` / `materialize.test.ts` build one), deterministic (same world twice gives equal lists), every lot inside one chunk, no two lots overlap, none inside a settlement circle, every `arch` is a known archetype whose `wild` list is non-empty, at least 3 distinct `arch` values over the world's regions, `homesteadLots` of a chunk equals the region list filtered to it, and a materialised chunk lists homestead lots (ids in 0x6800000..0x6FFFFFF) on BUILDING or FARM tiles.
- Fix `materialize.test.ts` / `lots.test.ts` only where they assume a fixed lot count; keep the speed limits (one chunk under 500 ms, a region under 8000 ms).

## Contract
`homesteadLots(w, cx, cy): Lot[]` (WORLD tiles, each wholly in the chunk, `arch` and `style` set). Lot ids 0x6800000+ never collide with city lots (`nodeId * 100000 + k`), landmarks (0x6000000+) or site cores (0x7000000+).

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/world` passes (city/interiors tests may be mid-edit by another worker; if one of those fails and it is not caused by your files, say so).

## Out of scope
`src/world/city.ts`, `src/world/interiors/*` (issue 1A), `src/world/archetypes.ts`, `src/world/types.ts`, `src/world/areas.ts` (1E), everything in `src/view/`, `src/ui/`.
