Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.
- This issue edits the shared prefab library (`packages/prefabs`), not the game. Check: `npm test -w packages/prefabs`.

## Goal
Seven new prefabs in the GnomeZ 3 catalog file: five weapon attachment pieces (shown fixed onto held weapons) and two achievement reward cosmetics.

## Read first
- `docs/roadmaps/prefab-library/_common.md`: the prefab rules (part shapes, units, colours, examine lines, tags).
- `packages/prefabs/src/catalog/gnomez3-items.ts`: the file you add to (array `GNOMEZ3_ITEMS`); copy the style of its entries, e.g. 'sourgrass-bundle', 'gz3-alpha-tooth' (a neck item) and 'gz3-ration-satchel' (a back item). Its constants `SOUR`, `SOUR_DARK` are the sourgrass colours.
- `packages/prefabs/src/types.ts`: `PrefabDef`, `Category`, `Use`.

## Change
- `packages/prefabs/src/catalog/gnomez3-items.ts`: append these defs (ids exact). Attachment pieces are SMALL (they sit on a gnome-sized trowel ~0.3 m long): keep each within about 0.08 m, built around the local origin (the socket point), with the part that touches the weapon at the origin and the piece extending along +y. category 'tool', uses ['craft', 'collect'], tags including 'gnomez-3', 'attachment'.
  - `gz3-nail-studs` 'Nail Studs': a short collar (cyl) with 5-6 bent nails (thin cyls, grey metal) poking out round it.
  - `gz3-grip-tape` 'Grip Tape': three or four stacked thin torus/cyl wraps of dark cloth tape around the y axis (radius ~0.018), with one loose end.
  - `gz3-iron-weight` 'Iron Weight': a chunky dark iron ring/collar (cyl) with a bolt (small box).
  - `gz3-sour-charm` 'Sourgrass Charm': a small knot of sourgrass blades (cones, SOUR/SOUR_DARK) hanging from a string loop BELOW the origin (extend along -y for this one).
  - `gz3-whetstone-edge` 'Whetted Edge': a thin bright steel sliver/plate (box) with a pale ground bevel line.
  - Rewards: `gz3-lucky-nail` 'Lucky Nail', a bent nail on a cord, category 'trinket', uses ['wear-neck'] (model it on 'gz3-alpha-tooth'); `gz3-tool-roll` 'Tool Roll', a rolled canvas tool wrap with handles poking out, category 'armor', uses ['wear-back'] (model it on 'gz3-ration-satchel').
  - Each gets `about` and the `examine` lines in the Fencelands voice of that file (wry, survival under the Long Fence, the Hatless). Before writing them run `npm run lore -- find sourgrass` and `npm run lore -- find Hatless` from the repo root and stay consistent.
  - Update the comment at the top of the file to mention the attachments.
- If `npm test -w packages/prefabs` has a held/worn fit test that fails for the two rewards, fix their `wear` field as the failing message says.

## Contract
Prefab ids exactly: gz3-nail-studs, gz3-grip-tape, gz3-iron-weight, gz3-sour-charm, gz3-whetstone-edge, gz3-lucky-nail, gz3-tool-roll.

## Done when
- `npm test -w packages/prefabs` passes.
- `npm test -w packages/gnome` passes (it checks worn/held gear on the gnome).

## Out of scope
Every file other than `packages/prefabs/src/catalog/gnomez3-items.ts` (and the prefab README/index only if the tests demand a registration step).
