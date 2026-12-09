Epic: 2 (GnomeZ 3 world revamp, round 2: land use)
Depends on: none

(Read first, in order: `docs/roadmaps/gnomez-3-world-revamp/_env.md` and `docs/roadmaps/gnomez-3-world-revamp/_env2.md`. Both apply.)

## Goal
Every settlement has one name that never changes, however often its chunk streams out and back in or the kernel
window moves: the wayfinder, the crude map and the Watch-mode settlement list all use it. The wayfinder also names
made land ("Ladle Fields", "Peg Links", "Thimble Gardens") and points to settlements by name ("Kettleford 420 m NE").
Finding a golf course unlocks an achievement.

## Read first
- `games/gnomez-3/src/world/names.ts` (`settlementName`, `nodeName`), `games/gnomez-3/src/world/landuse.ts` (`placeAt`, `PlaceInfo` with use-aware `name`, `LandUse`).
- `games/gnomez-3/src/ui/wayfinder.ts` and `games/gnomez-3/src/ui/wayfinder.test.ts` (round 1: place line, kind line, hint, banner, `visited()`; it mocks `../world/areas`).
- `games/gnomez-3/src/ui/crudeMap.ts` around line 359: settlements are drawn as little house outlines where the map is inked; no names yet. See how site names are drawn (`ctx.fillText(name, ...)` near line 497) for font and style.
- `games/gnomez-3/src/sim/bridge.ts`: `settlementName(slot, seed)` (line ~167, names a kernel faction by its slot, so a name changes when slots are reused) and `readFactions()` (line ~1291) where `name: settlementName(f, this.seed)` is set; `this.openWorld` (`{ world, window: { originX, originY } }`) is set in open-world mode; `this.facX[f]`, `this.facY[f]` are window-local tiles.
- `games/gnomez-3/src/game/achievements.ts` (`explored`), `packages/achievements/src/catalog.ts` (the `gz3-wayfarer` entry, round 1, for the format).

## Change
- `games/gnomez-3/src/ui/wayfinder.ts`:
  - Wild/made land: use `placeAt(world, wx, wy)` instead of `areaAt`: place line `p.name`, kind line the use word for made land (Fields, Pasture, Golf links, Suburb of <town name>, Allotments, Common) or the nature kind for 'wild' (as now). `visited()` counts distinct area ids as now.
  - Inside a settlement: place line `nodeName(world, nodeId)`, kind line `${styleName} ${kindWord}` (e.g. "Whitewash town").
  - Hint: `${nodeName} ${distance} ${bearing}` (e.g. "Kettleford 420 m NE"; "Kettleford edge, just S" under 20 m as now). In suburbs, point to the town they belong to (`p.nodeId`) rather than the nearest node when they differ.
  - The banner shows the place line (and the kind line under it), as now.
  - Keep `update` cheap and the layout as it is (top centre under the clock).
- `games/gnomez-3/src/ui/wayfinder.test.ts`: update the mocks (mock `../world/landuse` `placeAt` as well, and `../world/names` if useful); add: a suburb shows "Suburb of Kettleford"; the hint uses the settlement's name; the name is the same before and after re-creating the wayfinder (stable).
- `games/gnomez-3/src/ui/crudeMap.ts`: under each inked settlement's house mark, draw `nodeName(world, n.id)` in the same hand-drawn font as site names, small (hamlets smaller than towns and cities); skip a label that would overlap one already drawn (keep a list of drawn label rects).
- `games/gnomez-3/src/sim/bridge.ts`, `readFactions()`: in open-world mode, name each faction's settlement after the nearest settlement node to its home: world tile = `this.openWorld.window.originX + this.facX[f]` (same for y); use `nodesInRect` from `../world/spatial` over a 400-tile square (fall back to all nodes) and `settlementName(world.spec.seed, node.id, node.kind)` from `../world/names` (import it under another name, the file already has a local `settlementName`). Outside open-world mode keep the old slot name. Do not change anything else in bridge.ts.
- `games/gnomez-3/src/game/achievements.ts`: add `visitedPlace(use: LandUse): void` to the `Gz3Achievements` interface and the tracker: unlocks `gz3-links` when `use === 'golf'`. Do not wire it in main3d (the planner does).
- `packages/achievements/src/catalog.ts`: add `gz3-links` ("Lost Ball": walk onto a golf links), reward an existing golf prefab that fits the `head` or `hand` slot and that no other achievement grants (look at `golf-tam`, `argyle-tam`, `tweed-flat-cap`, `golf-putter`; check its `uses` include the slot's `wear-head` or `hold`, as other rewards do). Gnome voice: gnomes think the Tall Ones' holes were dug by very tidy moles.
- New or extended tests: `games/gnomez-3/src/ui/crudeMap.test.ts` if one exists (check), else skip the map test; a small test in `games/gnomez-3/src/sim/` is not needed (bridge needs WASM).

## Contract
`createWayfinder(parent, world, seed)` unchanged. `Gz3Achievements.visitedPlace(use: LandUse)`. Achievement id `gz3-links`.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/ui src/game/achievements.test.ts` passes, and `npm test -w packages/achievements` passes.

## Out of scope
`src/world/*`, `src/view/*`, `src/play/main3d.ts`, `packages/prefabs`.
