# Issue 5B-5E: split the createHud closure

Read `_common.md` first. Plan: review section "Epic 5" (5B, 5C, 5D, 5E) and 3.6.

## You own
`hud.ts` and new files under `hud/` (existing `hud/*.ts` files from 5A may be imported, not edited).

## Change
1. **5C step 1 (do this first, alone):** inside `createHud`, gather the big map's closure variables (`bigOpen`, `view`,
   `bigW`, `bigH`, `hiddenKinds`, `legendOn`, `ptrs`, tile caches, search state, ... every `let`/`const` only the big-map
   functions use) into one `BigMapState` object (`const bm: BigMapState = {...}`), and rewrite their uses to `bm.x`.
   No other change. Run the tests.
2. **5C step 2:** move the big-map functions (`tileFor`, `layoutBig`, `paintLegend`, `clearSearch`, `runSearch`,
   `setBig`, `drawBig`, and their pointer handlers) into `hud/bigMapTiles.ts`, `hud/bigMapLegend.ts`,
   `hud/bigMapInput.ts`, `hud/bigMapDraw.ts` (+ `hud/bigMapState.ts` for the interface), each taking `bm` and a small
   deps object for the DOM elements / other closures they need. Event listeners must be added in the same order as
   today.
3. **5B:** the minimap (`sizeMap`, `drawMap` and its state) to `hud/minimap.ts` the same way.
4. **5A-toast:** the toast queue (`showToast`, `publishToastRect`, `placeBottom`, `pumpToasts`) to `hud/toastQueue.ts`.
5. **5D:** the big `set(state)` method body split by panel into `hud/statusPanel.ts` functions called in the same order.
6. **5E:** `hud.ts` keeps DOM build + composition. Aim for under 600 lines; report the final count.
Do steps in order and run the tests after each; stop at the last step that stays green and report.

## Tests
`npx vitest run src/hud.evade.test.ts src/hud.fx19.test.ts src/hud.pins.test.ts src/hud.regions.test.ts src/hud --testTimeout=60000`
