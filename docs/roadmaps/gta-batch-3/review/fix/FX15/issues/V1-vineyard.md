Epic: FX15 wave 2
Depends on: none
Worker: Sonnet (layout + dressing)

(Paste `_env.md` here.)

## Goal
The vineyard gate frames vines, not a field (review G6#12). Today the gate arch is at z -61 but the first vine row is at
z -112; the "path up the middle" is a 12 m wide brown sheet (x -1146..-1134) that starts at the arch and climbs bare
grass; lore promises "terraced slopes, stone walls" and there are none (see
`docs/roadmaps/gta-batch-3/review/shots/FX15/before/vine-gate.png`).

## Read first
- `games/gnome-theft-auto/src/country/types.ts` VINEYARD (yours, the VINEYARD block only): site x -1290..-990, z -280..-60; gate (-1140, -61); lodge (-1172, -78, 8 x 6); press-house (-1105, -95, 12 x 9); firstVine (-1113, -95); rows rect minZ -265 maxZ -112, rowStep 5; path x -1146..-1134; crookedRowZ -205; story spots; chicoryLoop.
- `games/gnome-theft-auto/src/country/vineyard.ts` (yours): how rows, the path and the gate are built.
- `docs/lore/entries/apocrypha/trellisdown-vineyard.md` (the lore; do not edit).
- Grep `VINEYARD.` across `games/gnome-theft-auto/src` to see every reader (trellisLife.ts Chicory's walk, quests, stages, tests). Every spot they use must stay walkable and clear of new vines and walls: run their tests.
- Prefabs: `drystone-wall` / `dry-stone-wall`, `frost-pot`, `grape-crate`, `wicker-basket`, `wooden-post`, the vine prefab(s) vineyard.ts uses.

## Change
- `games/gnome-theft-auto/src/country/types.ts` VINEYARD: rows.maxZ to about -70 (rows start about 8 m inside the gate) with the rows kept clear of Chicory's lodge, the press-house and the first vine (skip row segments that would hit them, 3 m margin); path narrowed to 3-4 m (e.g. x -1142..-1138); move `crookedRowZ` / story spots / chicoryLoop points only if a new row or wall blocks them (keep their meaning; note any move in your report).
- `games/gnome-theft-auto/src/country/vineyard.ts`:
  - The path: 3-4 m of pale gravel (a decal on its own draw layer, following `heightAt`) with grass verges, from the arch up the hill.
  - Two or three dry-stone terrace walls across the hill (prefab wall pieces in runs following the contour, with a gap at the path and steps or a gap for Chicory), with the rows stepping between them. If the ground has no real terraces, make the walls low (0.6-0.9 m) retaining-style so they read as terraces from the gate.
  - Fill row ends: end posts on every row, and at some ends baskets, grape crates, a frost-pot or two.
  - "Vines thin from afar": if cheap, make the vine canopy read denser at distance (e.g. a simple long green hedge-like box per row drawn only past ~120 m, or a wider canopy part); skip if it costs perf.
- Keep the gate arch, lodge, press-house, first vine, signs and every collider working.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/country src/quests/stages.test.ts` passes (rerun a slow file alone if it times out).
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/V1/): `vine-gate:-1140,-45,3.1416` (the postcard: vines start just inside the arch, a narrow gravel path, terrace walls up the hill), `vine-rows:-1140,-150,3.1416`, `vine-far:-960,-170,-1.5708`, one 390x844. Compare with `FX15/before/vine-gate.png`, `vine-far.png`.

## Out of scope
Other blocks of `types.ts` (MANOR, EVEN_ESTATES, camps), `manor.ts`, `trellisLife.ts`, `camps*.ts`, `croft.ts`.
