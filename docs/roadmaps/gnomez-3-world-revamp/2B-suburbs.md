Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` and `docs/roadmaps/gnomez-3-world-revamp/_env2.md`. Both apply.)

## Goal
Towns and cities sprawl: 'suburb' areas next to them get a grid of lanes with houses on both sides (cottages,
townhouses, the odd shop or meeting hall), in the same district style as the town they belong to, so the edge of a
town blends into its suburbs and then into fields.

## Read first
- `games/gnomez-3/src/world/sprawl.ts` (stub, with the exact rules for what the materializer does with your output).
- `games/gnomez-3/src/world/landuse.ts` (`placeAt`, `placeOfArea`, `PlaceInfo.nodeId`), `games/gnomez-3/src/world/areas.ts` (`areaAt`, `AREA_CELL_TILES` = 200; areas are warped Voronoi cells round seed points).
- `games/gnomez-3/src/world/city.ts` (how streets are `RoadEdge { a, b, cls, pts: Int32Array }` and lots are built; `ROAD_WIDTH` in `tiles.ts`: street 2 tiles, lane 2 tiles).
- `games/gnomez-3/src/world/landmarks.ts` (per-region cache, how it avoids settlement circles with `nodesInRect`, site rects with `siteRects(w, SITE_PACKS)`, the gate, and `insideFence`), `games/gnomez-3/src/world/roads.ts` (`roadsInRect`, `traceRoad`).
- `games/gnomez-3/src/world/materialize.ts`: the suburbs block in `materializeChunk` (how streets and lots are painted).
- `games/gnomez-3/src/world/archetypes.ts`: `districtStyleFor(seed, nodeId, kind, ring)`, `archetypeForLot`.

## Change
- `games/gnomez-3/src/world/sprawl.ts`:
  - `suburbLayout(w, a: AreaInfo): { streets: RoadEdge[]; lots: Lot[] }` (export it), cached per (world, area id). Only for areas whose `placeOfArea(w, a).use === 'suburb'`, else empty.
  - Layout: a street grid aligned to the axes over the area's bounding box (seed point +-140 tiles): lanes every 26..32 tiles in one direction and every 40..60 in the other (seeded from the area id), class `'lane'`, `a: b: p.nodeId`. Keep a street tile only where `placeAt` says the tile is in this same area (clip each street to runs of in-area tiles, sampling every 2 tiles; split into separate edges where it leaves the area) and where the tile's terrain is land (`shapedField(spec, x, y)`: `elev >= waterLevel + 0.04` and `elev < 0.7`). Connect the grid to the nearest macro road or the settlement: one extra lane from the grid's closest street point straight to the nearest point of the settlement circle `w.nodes[p.nodeId]` if it is within 200 tiles.
  - Lots: along both sides of every lane, lots 8..12 tiles wide and 9..12 deep, 1 tile back from the lane edge, door facing the lane. Reject a lot if any of its tiles: is outside the area (check the 4 corners and centre with `placeAt`), is within 2 tiles of any macro road (`roadsInRect` + distance to segments), is inside or within 4 tiles of a settlement circle, overlaps a site rect (+8), a landmark lot (`landmarkLots` for the chunks it touches) or another lot, is not inside the Fence, or is water/steep (same terrain test as streets).
  - Lot fields: `id = 0x40000000 + ((gx & 0x3ff) << 18) + ((gy & 0x3ff) << 8) + k` where `a.id = gx * 65536 + gy` (so `gx = Math.floor(a.id / 65536)`, `gy = a.id % 65536`) and `k < 256` (stop adding lots at 256); `zone`: 'res', one lot in 12 'com', one in 20 'park'; `seed: mixSeed(w.spec.seed, a.id, k)`; `landmark: null`; `style: districtStyleFor(w.spec.seed, p.nodeId, w.nodes[p.nodeId].kind, 1)` (the town's outer-ring style); `arch: archetypeForLot(lot).id`.
  - `suburbsForChunk(w, cx, cy)`: collect the areas whose seed points lie within 340 tiles of the chunk rect (step the area grid: area seed points sit in 200-tile grid cells, so check grid cells overlapping the grown rect and call `areaAt` on each cell centre to get its AreaInfo; dedupe by id), take each suburb layout, and return the streets whose bounds touch the chunk and the lots that overlap it.
- New `games/gnomez-3/src/world/sprawl.test.ts` with the shaped world (seed 1337, 'fenced-basin', 16 regions; build it as `src/world/landuse.test.ts` does): find a suburb area (scan `placeAt` on a 200-tile grid); its layout has at least 3 streets and 10 lots; no two lots overlap; no lot is within a settlement circle; every lot has a known `arch` and `style`, and the style is one the town can have; `suburbsForChunk` for two neighbouring chunks lists each lot overlapping both in both; materializing the chunk with the area's seed point lists suburb lots (ids >= 0x40000000) on BUILDING/PARK/FARM tiles and has STREET tiles; it is deterministic; and `suburbsForChunk` for one chunk takes under 150 ms warm.

## Contract
`suburbsForChunk(w, cx, cy): { streets: RoadEdge[]; lots: Lot[] }` (signature fixed; output independent of which chunk asked, apart from the filter). Lot ids 0x40000000+ never collide with city, landmark, homestead or site lots.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/world/sprawl.test.ts src/world/materialize.test.ts src/world/lots.test.ts` passes. (Another worker fills `landStamp.ts` and edits `homesteads.ts` at the same time.)

## Out of scope
`src/world/materialize.ts` (already hooked), `src/world/landuse.ts`, `src/world/landStamp.ts`, `src/world/homesteads.ts`, `src/world/city.ts`, `src/view/`, `src/ui/`.
