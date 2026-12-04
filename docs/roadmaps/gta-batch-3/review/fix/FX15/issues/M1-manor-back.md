Epic: FX15 wave 1
Depends on: none
Worker: Sonnet (prefab modelling + dressing)

(Paste `_env.md` here.)

## Goal
"Round the back" leads somewhere (review G6#4, blocker). Three signs and Footman Pell send visitors round the back, and
the interior is entered by "the BACK door" (`src/country/manorInterior.ts`, door spot (-1150, 41.5), prompt "Go in round
the back"). But the `brassknock-manor` prefab has no door, windows or terrace on its back: the south facade is a 46 m
blank stucco slab facing the formal gardens, and the prompt floats over plain wall (see
`docs/roadmaps/gta-batch-3/review/shots/FX15/before/manor-back.png`).

## Read first
- `packages/prefabs/src/catalog/gta-country-manor.ts` (yours): the `brassknock-manor` prefab (front on +z; half size, the game places it at scale 2 with yaw N = PI, so the prefab's -z side is the world's south/back, facing the gardens). Read its front door, front windows (both rows) and side windows parts.
- `games/gnome-theft-auto/src/country/manor.ts` (yours): how the house is placed (MANOR.house x -1150, z 31, w 46, d 18, yaw N), BACK_DOOR (-1150, 41.5), the `manor-path-back` decal (`rectDecal(scene, -1174, GX + 2, 40.2, 44, ...)`), the gardens, signs, `keepClear`.
- `games/gnome-theft-auto/src/country/types.ts` MANOR (read only: do not change its numbers; the interior and quests use them).
- `games/gnome-theft-auto/src/country/manorInterior.ts` lines 125-140 (read only): where the back door spot and prompt are.

## Change
- `packages/prefabs/src/catalog/gta-country-manor.ts`, `brassknock-manor`: add a back facade on the prefab's -z wall:
  - the windows of both rows, mirroring the front's (same frames, glazing and sills), skipping the bay;
  - a modest servants' door at the spot that lands on world (-1150, ~40) once placed (work out the prefab-local x/z from manor.ts's placement; the door must sit exactly where the interior's back-door prompt is), with a stone step, a boot scraper beside it, a bell pull (a cord and a small brass bell on a bracket), and a small plate above or beside it (a box part, the text is added in manor.ts);
  - a plain drainpipe or two and a low service porch roof (a lean-to canopy) over the door so it reads as the working side, less formal than the front.
  - Update the prefab's `about` to mention the back. Keep the footprint the same.
- `games/gnome-theft-auto/src/country/manor.ts`:
  - The plate text "TRADESMEN · VISITORS · EVERYONE" (`textPlate`, two short lines if needed, on the plate, facing south).
  - A gravel apron (a flat decal on its own draw layer, above `manor-path-back`'s layer or clearly not overlapping it) in front of the back door that meets `manor-path-back`.
  - On one end of the back, a small glasshouse or a `lean-to-shed` (prefab; `rootwell-glasshouse` or `cold-frame` may fit, check sizes) with a few pots, a watering can, a bicycle or a crate of empties, so the back looks lived in. Keep it out of the gardens' parterres and away from the door spot (2 m+).
- Keep everything else (front, gardens, signs, colliders, interior entrance) as it is.

## Done when
- `npx vitest run packages/prefabs` passes; `cd games/gnome-theft-auto && npx vitest run src/country` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/M1/): `manor-back:-1150,62,3.1416` (the whole back: two rows of windows, the door with step, scraper, bell, plate, the apron, the glasshouse/lean-to), `manor-door:-1150,46,3.1416` (close: the prompt spot lines up with the door), `manor-front:-1150,0,0` (front unchanged), one 390x844. Compare with `FX15/before/manor-back.png`.

## Out of scope
`manorInterior.ts`, `types.ts`, `trellisLife.ts`, every other prefab catalog file.
