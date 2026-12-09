Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
Every settlement lot carries a district style and a building archetype, and its floor plan is a building of that
archetype's size standing inside the lot with a yard around it, using the archetype's room templates and features.

## Read first
- `games/gnomez-3/src/world/archetypes.ts`: the archetype data and pick functions you call.
- `games/gnomez-3/src/world/city.ts`: `layoutCity` (steps 4-6 build each `Lot`).
- `games/gnomez-3/src/world/interiors/planner.ts`: `planBuilding(lot)`; BSP rooms, doors, exterior door, windows.
- `games/gnomez-3/src/world/interiors/interiors.test.ts`, `games/gnomez-3/src/world/city.test.ts`.
- `games/gnomez-3/src/game/search.ts` lines 1-60 (`roomKindAt` reads `plan.rooms`; outside every room it returns null) and `games/gnomez-3/src/render/interiorLayer.ts` (2D map draw of a plan: check it skips `Cell.Void` cells; it is read-only for you).

## Change
- `games/gnomez-3/src/world/city.ts`: when building each lot in steps 4-6, set
  - `style: districtStyleFor(w.spec.seed, nodeId, n.kind, ring)` where `ring = n.kind === 'city' && d >= 0.6 ? 1 : 0` (`d` is the lot's distance fraction already computed there).
  - `arch: archetypeForLot(lotWithoutArch).id` (build the lot object first, then set `arch` from it).
  Nothing else in layoutCity changes (lot rectangles, ids, seeds, zones, doors stay byte-identical).
- `games/gnomez-3/src/world/interiors/planner.ts`: `planBuilding(lot: Lot): FloorPlan` keeps its signature. New behaviour:
  1. `a = archetypeForLot(lot)`. The building body, in tiles: `bw = clamp(round(lot.w * f), a.minTiles, min(a.maxTiles, lot.w))` with `f = rng.range(a.fill[0], a.fill[1])`, the same for `bh` from `lot.h` (own draw). If the lot is smaller than `a.minTiles` on a side, the body is the whole lot side.
  2. Body position: it stands toward the lot's door side (`lot.door` 0 N = small y, 1 E = large x, 2 S = large y, 3 W = small x) with a front yard of `min(2, free)` tiles on that side (free = lot side - body side); along the other axis it is placed at a random tile offset inside the free space.
  3. Body in cells: `body = { x: bx*4, y: by*4, w: bw*4, h: bh*4 }`. Every cell outside it is `Cell.Void`. Outer walls run along the body edge; everything you do today for the whole lot (BSP rooms, inner doors, exterior door on the `lot.door` side, windows) happens inside the body instead. Room `x, y` stay plan-local cells (lot frame), so `search.ts` keeps working unchanged.
  4. Room kinds come from `rng.pick(a.rooms)` instead of `ZONE_TEMPLATES[lot.zone]`; the room count from `roomCountFor(lot.zone, bw, bh, rng)` capped by the template length (keep `roomCountFor` as is).
  5. Features: `bigdoor`: the exterior door is 6 cells wide (centred where the 1-cell door would be, clipped to the side). `open`: no outer walls at all except the 4 corner cells (posts), one room, no doors or windows. `glass`: a window every 3rd outer wall cell instead of every 12th. `ruined`: after windows, turn about a quarter of the outer wall cells (stable per cell: `hash` of lot.seed and the cell index) into `Cell.Floor` gaps, never a corner. Other features are for the view and need nothing here.
  6. Return `{ lotId, w: lot.w, h: lot.h, cellsPerTile: 4, cells, rooms, body, arch: a.id, storeys: storeysFor(lot, a) }`.
  Keep it deterministic from `lot.seed` (one `makeRng(lot.seed)` stream, as today) and under 5 ms per 14x9 lot.
- `games/gnomez-3/src/world/interiors/templates.ts`: leave `ZONE_TEMPLATES` and `roomCountFor` exported (other code may import them).
- `games/gnomez-3/src/world/interiors/interiors.test.ts`: update the tests to the new rules: rooms partition the **body** interior (no overlap, no void inside the body), cells outside the body are all Void, exactly one exterior door opening (a run of Door cells for bigdoor) on the body side facing `lot.door` (none for `open`), every room reachable, deterministic, differs between seeds. Add: over 200 lots of each zone with sizes 7..26 tiles, at least 4 different `arch` values appear in total and every plan's body lies inside the lot.
- `games/gnomez-3/src/world/city.test.ts`: add a test that every lot has a known `arch` (`archetypeById`) and a known `style` (`styleById`), all lots of a non-city node share one style, and different nodes of one world use at least 2 styles.
- `games/gnomez-3/src/game/search.test.ts`: only if a test breaks because the yard is now Void (e.g. a tile that used to be a room is now yard), fix the test's chosen tile so it lands inside `plan.body`. Do not change `search.ts`.

## Contract
`planBuilding(lot)` signature unchanged; `FloorPlan.body`, `.arch`, `.storeys` always set by it. `Lot.arch` and `Lot.style` always set by `layoutCity`.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/world/interiors src/world/city.test.ts src/game/search.test.ts src/world/lots.test.ts` passes.

## Out of scope
`src/world/archetypes.ts`, `src/world/types.ts` (foundation), `src/world/materialize.ts`, `src/world/landmarks.ts`, `src/world/homesteads.ts` (issue 1B), everything under `src/view/` (1C, 1D, 1E), `src/game/search.ts`, `src/render/`.
