# Issue 5A: hud.ts module-level half into src/hud/

Epic: 5 hud.ts. Depends on: none.

## Environment
Repo root `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`, game `games/gnome-theft-auto` (all paths below are relative to `games/gnome-theft-auto/src/` unless they start with docs/ or tools/). In Git Bash, if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Other workers edit other files of the same game at the same time: touch ONLY the files this issue names. Do NOT commit, push or open a PR. Do NOT run the full test suite (7+ minutes); run only the commands under "Done when". Behaviour must not change: this is a refactor.

## Goal
`hud.ts` lines 1 to 1215 (everything before `export function createHud`, no closure state) move verbatim into new files under `hud/`, and `hud.ts` imports them. `createHud` and everything after it stay in `hud.ts` unchanged.

## Read first
- `hud.ts`: the section map below (line numbers are from the current file; re-read the ranges before cutting)
- `hud.evade.test.ts`, `hud.fx19.test.ts`, `hud.pins.test.ts`, `hud.regions.test.ts`: they import exported helpers from `./hud`

## Change
Create these files by MOVING code verbatim (copy the text, do not rewrite it); add `export` to every moved symbol that `hud.ts` (or another moved file) still uses; each new file imports what it needs:
- `hud/hudCss.ts`: `const CSS` (37-241), exported as `HUD_CSS`.
- `hud/faces.ts`: 243-390: EYES_X, COP_CAP, HOA_CAP, GNOME_HAT, featuresSvg, faceSvg, faceArt, drawMeter, HEAT_PIPS, heatPips, pipSvg, pipsSvg.
- `hud/markers.ts`: 432-599 plus 744-757: MAP, OUTLINE, PIN, TAXI_YELLOW, TAU, drawPin, drawEdgePointer, kindColor, pulseRing, drawMarker, drawSearchCircle.
- `hud/legendRows.ts`: 601-677: groupLegendRows, legendRowsFor, drawLegendIcon (and the types/consts they use).
- `hud/minimapLogic.ts`: 680-725: minimapPx, MINIMAP_PLACES, MINIMAP_SERVICES, minimapPlaces, MINIMAP_PINS, capMinimapPins.
- `hud/hudText.ts`: 727-742 and 759-775: regionCardText, evadeLabel, el, richNodes, dryColor. (For `el`: if its body is identical to `core/dom.ts` el, import that instead of moving it.)
- `hud/worldLayers.ts`: 777-958: SHADE_CELL, hillshadeImage, drawHillshade, PAINT_CELL, paintedGroundImage, WOBBLE_*, REGION_FEATHER, wobblyBorder.
- `hud/paintWorld.ts`: 959-1215: buildBackground, paintWorld.
- The small constants between (359-431: DRY_*, MAP_RANGE, MAP_VIEW, MAP_BG_MAX_PX, MAP_BLANK, *_MS, TOAST_*, HELP_TOUCH ...) go to whichever new file uses them; those used only by `createHud` stay in `hud.ts`. Types stay where they are used.
- `hud.ts` must still `export` every symbol it exported before (re-export with `export { x } from './hud/...'`), so the four `hud.*.test.ts` files and all other importers keep working unchanged. Do not edit the test files.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p . 2>&1 | grep -E "^src/(hud|hud\.ts)"` prints nothing.
- `npx vitest run src/hud` passes (the four hud tests).
- `wc -l src/hud.ts` is under 1500 and every new file is under 600 lines (split paintWorld.ts in two if needed).

## Out of scope
Everything except `hud.ts` and new `hud/*.ts` files. Do not change `createHud`.
