Epic: FX19 workers (parallel)
Depends on: none
Agent: haiku-worker · Port 5591

(Paste of `issues/_env.md` goes here when launched.)

## Goal
On a landscape phone (844x390, touch) the dock buttons (🔭 binoculars, Fish, Store ...) never sit on top of the touch
cluster's buttons. Today the dock is placed at a fixed `right: ... + 400px`, but the cluster grows a context button
("Drive" / "Steal") on its left when you stand near a vehicle, and the 🔭 lands on top of "Drive" (finding G9#1,
editor shot `land-41-heat.png`).

## Read first
- `src/ui/dock.ts` (whole file, 148 lines): `DOCK_CSS`, `createDock`.
- `src/input.ts` lines 20-35 (the touch cluster CSS: `#gta-touch .gta-cluster`, landscape rule in `@media (max-height:500px)`) and lines 107-125 (the cluster element `div.gta-cluster` inside `#gta-touch`).

## Change
- `src/ui/dock.ts` only.
  1. Keep the CSS for desktop and portrait as it is. In the `@media (max-height:500px)` touch rule keep
     `flex-direction:row-reverse` but let JS place it: the right/bottom there become fallbacks.
  2. Add a function `placeDockBesideCluster(): void` that runs only when `document.body.dataset.input === 'touch'` and
     `window.innerHeight <= 500` (else it clears any inline `right`/`left`/`bottom` it set, so the CSS rules apply).
     It finds `document.querySelector('#gta-touch .gta-cluster')`, reads its `getBoundingClientRect()`, and, if the
     rect has width > 0:
     - right-handed (default): `dock.style.right = `${Math.round(window.innerWidth - r.left + 10)}px``,
       `dock.style.left = 'auto'`;
     - left-handed (`document.body.dataset.touchLayout === 'left-handed'`): `dock.style.left = `${Math.round(r.right + 10)}px``,
       `dock.style.right = 'auto'`;
     - `dock.style.bottom = `${Math.round(window.innerHeight - r.bottom)}px`` (bottoms aligned with the cluster row).
     If the dock would then run off the left (right-handed: `window.innerWidth - right - dock.offsetWidth < 8`), place
     it ABOVE the cluster's top-left corner instead: `bottom = innerHeight - r.top + 10`, `right = innerWidth - r.right`.
  3. Call it: once from `createDock` (after appending), on `window` `resize`, on the existing `gta:mode` event, from
     `onInputSourceChange`, on `gta:touch-layout`, and from a `ResizeObserver` watching the cluster (create the observer
     lazily the first time the cluster exists; guard `typeof ResizeObserver !== 'undefined'`). The cluster changes size
     when the context button shows or hides, so the observer covers the "Drive" case. Also call it at the end of
     `dockButton` and when any dock child's visibility changes: add a `MutationObserver` on the dock
     (`attributes: true, subtree: true, attributeFilter: ['style', 'class']`) that schedules one call per frame with
     `requestAnimationFrame` (keep a `pending` flag so it never loops). Guard both observers so tests with a bare
     `document` (no `getElementById`) still pass: do nothing when `dockEl()` is null.
  4. The dock's z-index: import `Z` from `./layers` and use `z-index:${Z.prompts + 1}` instead of `z-index:21`.

## Contract
`createDock`, `dockButton`, `pressTopDock`, `visibleDockActions` keep their signatures. No other file changes.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p .` has no errors in `src/ui/dock.ts`.
- `cd games/gnome-theft-auto && npx vitest run src/ui` passes.
- With your server on 5591: `URL=http://localhost:5591/ node tools/gta-touch-check.mjs C:\Users\cpsai\AppData\Local\Temp\fx19-W1 "land||844x390|1|14|window.__gta.watch.addHeat(2)" "landfar|at=0,60,0|844x390|1|14" "port||390x844|1|14|window.__gta.watch.addHeat(2)" "desk||1280x800|0|12"`
  reports `overlaps: none` for every spec (the default spawn stands beside a Zero-Turn Racer, so "Drive" or "Steal"
  shows; the eval raises the Hat Watch to 2). Look at `land.png`: 🔭 sits clear to the left
  of the context button, bottoms in line. The 🔭 shows on foot outdoors; if it is absent in a spec, say so.
- Portrait and desktop look as before.

## Out of scope
`src/input.ts`, `src/hud.ts`, `src/gnomlet/*`, `src/birding/*` (other owners). Do not move the touch cluster itself.
