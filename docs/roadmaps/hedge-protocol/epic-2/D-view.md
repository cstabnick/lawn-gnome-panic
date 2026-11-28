Epic: 2 (Metal Gnome stealth pass)
Depends on: none

(Paste of `_env.md` goes here when launched.)

## Goal
The 3D view shows the new hiding spots and states: tall grass ('g') tufts, upturned flower pots ('u'), the player
vanishing under a pot (with a pair of eyes peeking out), and chase cones that match the new chase vision.

## Read first
- `games/hedge-protocol/src/view/stageView.ts`: the whole file (you own it). See `propLayer`, `cellsWhere`,
  `instanced`, `addFloor`, how the ground and floors are drawn, and the `flatLayer(material, LAYER.x)` rule.
- `games/hedge-protocol/src/view/actors.ts`: the whole file (you own it). See `updatePlayer`, `makeCone`,
  `updateCone`, `coneColour`.
- `games/hedge-protocol/src/view/stageView.test.ts` (you own it).
- `games/hedge-protocol/src/types.ts`, `src/config.ts` (`GUARD.viewRange`, `viewHalfAngle`, `chaseRangeFactor`,
  `chaseHalfAngle`, `grassCrawlRange`).
- `docs/rendering.md`: the z-fighting rules (anything flat takes a draw layer; boxes that touch must not share a face).

## Change
`games/hedge-protocol/src/view/stageView.ts`:
- **Tall grass 'g':** the ground under it is the normal grass ground (it is already drawn for every non-water cell).
  On top, per 'g' cell, 5 to 7 thin tapered blades (one shared `ConeGeometry(0.06, 1, 4)` instanced, scaled to heights
  0.45 to 0.75, leaning a little, positions jittered inside the cell with the file's `hash(c, r)`), colour a slightly
  yellower green than the ground. Instanced, `castShadow` false, `receiveShadow` true. A blade is 3D geometry, not a
  flat plane, so it needs no draw layer.
- **Theme floor under 'u':** on paving / concrete themes, 'u' cells get the theme floor too (add them to the `','` or
  `'_'` `addFloor` call that matches `FLOOR_FOR_THEME[theme]` from `../sim/grid`).
- **Upturned pot 'u':** `propLayer`-style, prefab `'flower-pot'` built with `buildPrefabInstances`, scaled to 0.85
  across, rotated upside down (rotation x = PI) and lifted so its rim sits 0.01 above the floor (compute from its
  bounding box after the flip). Fallback when the prefab cannot be built: a terracotta (0xb4572e) `CylinderGeometry`
  wide at the bottom, narrow at the top. `castShadow` true.

`games/hedge-protocol/src/view/actors.ts`:
- **Hidden:** while `world.player.pose === 'hidden'`, the player model is invisible (`playerModel.object.visible =
  false`) and a small pair of eyes peeks out under the rim of the pot at `world.player.hideCell` (two white spheres
  r 0.035 with black pupils, at height 0.06 on the side of the pot facing the camera, +z), blinking every 3 s (scale y
  to 0.1 for 0.12 s). When not hidden, the model is visible again and the eyes hidden. Create the eye meshes once.
- **Chase cones:** a guard in `mode === 'chase'` draws its cone with range `GUARD.viewRange * GUARD.chaseRangeFactor`
  and half-angle `GUARD.chaseHalfAngle`; other walking guards use `viewRange` / `viewHalfAngle`. Make `range` and
  `halfAngle` on `ConeEntry` change per frame (the vertex count is fixed, so only the positions change).
- Nothing else changes.

`games/hedge-protocol/src/view/stageView.test.ts`: add a test that a world whose grid has 'g' and 'u' cells builds
without throwing and `dispose()` works (follow the existing test's setup).

## Contract
Keep `buildStage(scene, world): StageView` and `createActors(scene, world, playerLook): ActorsView` unchanged.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `npx vitest run src/view/stageView.test.ts` (from `games/hedge-protocol`) passes.

## Out of scope
`src/sim/*` (issues A, B, C), UI, input, `types.ts`, `config.ts`, `app.ts`. The planner runs the z-fight check
afterwards.
