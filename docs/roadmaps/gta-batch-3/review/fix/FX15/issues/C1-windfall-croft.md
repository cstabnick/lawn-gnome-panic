Epic: FX15 wave 2
Depends on: none
Worker: Sonnet (dressing)

(Paste `_env.md` here.)

## Goal
Windfall Croft looks run down until you buy it, and tidy after (review G6#23). Lore: "a small, run-down croft... an
orchard whose fruit keeps falling over the wall". The unbought croft has crisp mown stripes, eight neat empty beds and a
post-and-rail fence instead of a wall (see `docs/roadmaps/gta-batch-3/review/shots/FX15/before/croft-beds.png`).

## Read first
- `games/gnome-theft-auto/src/country/croft.ts` (yours): `buildCroft(scene, boxes)` (fence, gate, farmhouse, barn, the eight beds, stall, seed rack, For Sale board, water butt, orchard, scarecrow, oak soil patch, tracks, three vignettes).
- `games/gnome-theft-auto/src/farm/types.ts` CROFT and BEDS (read only): site x 60..140, z 505..565; gate in the west fence (60.5, 535); orchard x 66..116, z 556..563 along the south side, windfalls rolling over the south boundary (z 565+); farmhouse (128, 513, 14 x 10) door west.
- `games/gnome-theft-auto/src/farm/runtime.ts` (read; one small edit allowed, below): `owned()` = `ownsProperty(FARM.propertyId)` from `src/ownership.ts`; `onPropertyChange(cb)`.
- `docs/lore/entries/apocrypha/windfall-croft.md` (lore, do not edit).
- `packages/prefabs/src/catalog/gta-wild-croft.ts` (yours, empty); wall prefabs `dry-stone-wall` / `drystone-wall` / `stone-wall`; weed-like prefabs (grep 'weed', 'nettle', 'dandelion', 'thistle', 'grass').

## Change
- `games/gnome-theft-auto/src/country/croft.ts`:
  - Export `setCroftOwned(owned: boolean): void`. `buildCroft` builds two extra groups: `croft-rundown` (shown while not owned) and `croft-tidy` (shown while owned; may be empty). Default (before anyone calls setCroftOwned): run down.
  - Run down: weeds in every bed (docks, nettles, a thistle, dandelions; add `croft-weed-clump` / `croft-thistle` to `gta-wild-croft.ts` if nothing fits), long grass inside the fence (patches of tall grass prefabs, base-less), the gate sagging (the gate prefab rotated/dropped a little at its free end, or an extra `croft-gate-sagging` prefab), a broken pane on the farmhouse (a dark jagged shard decal or a board nailed over one window, a thin box on the window face), a few slipped roof tiles or a bucket under a drip if cheap.
  - After buying: the weeds and long grass and the broken bits hidden; the tidy group may add a mended pane or a neat gate.
  - The orchard's south boundary becomes a low stone wall (about 0.8 m, prefab wall pieces) along z ~565 for the orchard's length, with a few windfall apples on both sides of it (some on the outside, in the grass, rolling away). Replace the fence there; keep the collider line.
- `games/gnome-theft-auto/src/farm/runtime.ts`: the only allowed edit: call `setCroftOwned(owned())` once when the farm installs and in its existing `onPropertyChange` handler (or a new one) when `FARM.propertyId` changes. Two or three lines.
- `packages/prefabs/src/catalog/gta-wild-croft.ts`: new prefabs, if any.

## Done when
- `npx vitest run packages/prefabs` passes if you added prefabs; `cd games/gnome-theft-auto && npx vitest run src/country src/farm` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/C1/): `croft-beds:66,535,1.5708` (run down: weedy beds, long grass, the sagging gate), `croft-orchard:90,575,3.1416` (the low stone wall with windfalls over it), `croft-house:110,513,1.5708` (the broken pane), one 390x844. For the owned state, write a storage JSON for `--storage` that marks the croft owned (find the save key the ownership module uses) and shoot `croft-beds-owned` once; if that is too fiddly, say so and test `setCroftOwned` in a unit test instead.

## Out of scope
`farm/types.ts`, `farm/state.ts`, every other country file.
