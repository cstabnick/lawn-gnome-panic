Epic: FX19 workers (parallel)
Depends on: none
Agent: haiku-worker · Port 5593

(Paste of `issues/_env.md` goes here when launched.)

## Goal
The birding life-list pill ("0/36 · Blustery") and the bird-call arrows stop leaking over the big map and the panels,
and the pill shows only when birding is near (findings G9#11 and decision D39):

> D39: show the pill only with the binoculars up, or within about 60 m of a hide or birding spot. Never above the map
> or open panels.

## Read first
- `src/birding/scopeUi.ts`: `ScopeHudState` (lines ~20-32), `createScopeUi` (from line ~106): the HUD `row` (fixed,
  `z-index:40`), the overlay (`z-index:35`), the call arrows (`z-index:36`, around line 286), the flash (`z-index:50`),
  and how `setHud` / `setHidden` show and hide the row and the pill.
- `src/birding/birding.ts` lines ~125-135 (`HIDE_HINT_RANGE`) and ~540-580 (the call loop that runs
  `scopeUi.showCall(...)`, and the `scopeUi.setHud({...})` call).
- `src/birding/types.ts`: `HIDE` (the Reedwatch Hide's x, z).
- `src/ui/layers.ts` (the `Z` table).

## Change
1. `src/birding/scopeUi.ts`
   - `import { Z } from '../ui/layers';`. Row: `z-index:${Z.hudChrome}`. Overlay (the binocular view): `Z.toasts`
     stays below the map? No: the overlay is only up while looking through the binoculars, so give it `Z.hudChrome + 1`;
     call arrows `Z.hudChrome + 2`; shutter flash `Z.hudChrome + 3`.
   - Add a field to `ScopeHudState`: `pill: boolean` (show the life-list and wind pill). The row's buttons keep their
     current rule (`visible`); the pill element (find the element that shows `seen/total · wind`) is shown only when
     `s.visible && s.pill`. If the row would then be empty (pill hidden, no hint, and the buttons are docked elsewhere),
     hide the row too.
   - Inject one `<style id="gta-birding-style">` (once, guarded by `document.getElementById`) with:
     `body.gta-bigmap-open #gta-birding-ui, body[data-more="open"] #gta-birding-ui, body.gta-in-scene #gta-birding-ui{display:none !important;}`
     (the big map, the tablet, cutscenes). Note: `#gta-birding-ui` is the container `root`; the docked 🔭 button is NOT
     inside it (it lives in the dock), so it is unaffected.
2. `src/birding/birding.ts`
   - A constant `PILL_RANGE = 60` (metres) next to `HIDE_HINT_RANGE`, and a module-level `let pillT = 0` timer.
   - Each frame: `pillT = Math.max(0, pillT - f.dt)`. When a call is heard (where `scopeUi.showCall` runs) or a flock is
     within `BIRDING.nearRadius` of the player, set `pillT = 8` (seconds).
   - In `scopeUi.setHud({...})` pass `pill: viewing || Math.hypot(px - HIDE.x, pz - HIDE.z) <= PILL_RANGE || pillT > 0`.
     (While `viewing` the row is hidden anyway; keep `visible` as it is.)
   - Find any other caller of `setHud` (`grep -rn "setHud(" src/birding`) and pass `pill` there too.

## Contract
`ScopeUi` keeps its methods; `ScopeHudState` gains `pill: boolean` (required). No other file changes.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p .` has no errors in `src/birding/`.
- `cd games/gnome-theft-auto && npx vitest run src/birding` passes.
- With your server on 5593:
  `URL=http://localhost:5593/ node tools/gta-touch-check.mjs C:\Users\cpsai\AppData\Local\Temp\fx19-W3 "town||390x844|1|12" "hide|at=<HIDE.x+20>,<HIDE.z>,0|390x844|1|14" "hidemap|at=<HIDE.x+20>,<HIDE.z>,0|390x844|1|14|document.body.classList.add('gta-bigmap-open')" "hidetab|at=<HIDE.x+20>,<HIDE.z>,0|844x390|1|14|document.body.dataset.more='open'"`
  (fill in the hide's numbers from `src/birding/types.ts`):
  - `town.png` (downtown spawn, far from the hide): no "0/36 · Blustery" pill.
  - `hide.png`: the pill shows.
  - `hidemap.png`, `hidetab.png`: no pill and no call arrows.
- Compare with the editor's `port-01-hud.png`, `port-19-app-jobs.png`, `land-54-map-legend.png`.

## Out of scope
`src/hud.ts`, `src/ui/dock.ts`, `src/gnomlet/*`, `src/briefing/*` (other owners).
