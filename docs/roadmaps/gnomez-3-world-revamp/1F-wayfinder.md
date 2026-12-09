Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
The player always knows where they are: a small HUD line names the place (a wild area like "Thimble Pines", or "a
whitewash town") and points to the nearest settlement ("Town 420 m NE"); entering a new area or settlement shows a
banner for a few seconds. Exploring areas unlocks two achievements with cosmetic rewards.

## Read first
- `games/gnomez-3/src/ui/wayfinder.ts`: the stub you fill (keep `Wayfinder` and `createWayfinder(parent, world, seed)`).
- `games/gnomez-3/src/world/areas.ts`: `areaAt(seed, wx, wy) -> { id, kind, name, cx, cy }` and `nearestSettlement(world, wx, wy) -> { nodeId, kind, distM, bearing } | null` (issue 1E is filling these in at the same time; the stubs return a fixed meadow and null, so code and test against the signatures, and in tests use `vi.mock('../world/areas', ...)` to return what you need).
- `games/gnomez-3/src/world/archetypes.ts`: `districtStyleFor(seed, nodeId, kind)` and `styleById(id).name` (e.g. "Whitewash"), to say "Whitewash town".
- `games/gnomez-3/src/play/main3d.ts`: search for `wayfinder` to see how it is called (created with the `#ui` element, `update(wx, wy)` every 250 ms with the player's world tile position, then `ach.explored(wayfinder.visited())`). Do not edit main3d.ts.
- An existing small HUD module for style and placement, e.g. `games/gnomez-3/src/ui/driveHud.ts` or `games/gnomez-3/src/ui/bodyHud.ts`: what corners are already taken, font, colours, z-index. Your line must not overlap them at desktop or at a 390x844 phone viewport.
- `games/gnomez-3/src/game/achievements.ts` (`explored(areas)` is a stub there) and `packages/achievements/README.md`, `packages/achievements/src/catalog.ts` (the `gz3-*` entries, around line 2676, show the format and rewards).

## Change
- `games/gnomez-3/src/ui/wayfinder.ts`:
  - Append one container `div.gz3-wayfinder` to `parent` (never restyle `#ui`), `pointer-events: none`, with a place line (area or settlement name, small caps kind under it) and a hint line (`Town 420 m NE`; distances rounded to 10 m under 1 km, then `1.2 km`; settlement kinds capitalised: Hamlet, Town, City, Garrison for military, Works for industrial). Inside a settlement (`distM === 0`) the place line is `${styleName} ${kindWord}` (e.g. "Whitewash town") from `styleById(districtStyleFor(seed, nodeId, kind)).name`, and the hint line points to the next nearest wild area instead (omit it if you cannot cheaply). Respect safe-area insets (`env(safe-area-inset-top)` etc.).
  - Banner: when the place changes (area id, or entering/leaving a settlement), show the new name large near the top centre for 3.5 s with a fade, then fade out. Do not show one for the very first update (spawn) until 2 s have passed. Use CSS transitions, no timers that outlive `dispose()`.
  - `visited()`: count of distinct wild area ids entered this session. `dispose()` removes the container and its style element.
  - Keep `update` cheap: skip all DOM writes when nothing changed (it is called 4 times a second).
- `games/gnomez-3/src/game/achievements.ts`: fill `explored(areas)`: unlock `gz3-wayfarer` at >= 5 and `gz3-far-wanderer` at >= 15.
- `packages/achievements/src/catalog.ts`: add two `AchievementDef`s next to the other `gz3-*` ones, same format: `gz3-wayfarer` ("Wayfarer": walk into 5 different wild areas in one session) and `gz3-far-wanderer` ("Far Wanderer": 15). Rewards: reuse existing prefabs for the `neck` or `head` or `hand` slot if one fits (look for compass, map, walking stick, lantern: `grep -rn "id: '" packages/prefabs/src/catalog | grep -i -E "compass|map|stick|staff|lantern"`); check the prefab has the `wear-*` or `hold` use the slot needs, as the other rewards do. Gnome voice for the descriptions (short, dry).
- New `games/gnomez-3/src/ui/wayfinder.test.ts` (vitest, jsdom/happy-dom as the other `src/ui/*.test.ts` use; check one): with `areas` mocked, the place line shows the area name; moving into a new area id increases `visited()` and shows the banner; the hint shows `Town 420 m NE` for `{ kind: 'town', distM: 418, bearing: 'NE' }`; inside a settlement the line shows the style name; `dispose()` removes the container.

## Contract
`createWayfinder(parent: HTMLElement, world: MacroWorld, seed: number): Wayfinder` with `update(wx, wy)`, `visited()`, `dispose()`. Achievement ids `gz3-wayfarer`, `gz3-far-wanderer`.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/ui/wayfinder.test.ts src/game/achievements.test.ts` passes.
- `npm test -w packages/achievements` passes.

## Out of scope
`src/world/*` (1A, 1B, 1E), `src/view/*`, `src/play/main3d.ts`, `packages/prefabs`.
