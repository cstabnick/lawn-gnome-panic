# Round 3 fixes: vehicles and UI (branch feat/gta-r3-ui)

The round-3 review files (`round3/G7-vehicles.md`, `round3/G9-ui-audio.md`) were not in the worktree; the items below were worked from the task text.

## Fixed

- **G7 N5** (Taxi first person: a flat yellow slab over the lower third). Cause: the Taxi is one yellow box and the seated eye sits 0.1 above its bonnet top, so the top face (the floor of the cabin) fills the lower third whatever the eye height (lower, and the cabin's underside becomes a ceiling). Fix: `VehicleSpec.fpHideBody` (Taxi only); `src/firstPerson.ts` hides the driven vehicle's own body while first person is on, as the gnome's own model already is, and restores it on leaving first person or the vehicle. Local view only. Probe: `src/firstPerson.taxi.test.ts` casts a ray grid from the seated eye: the slab covers all of the lower third without the fix and under 10% of the lower third and of the frame with it, at 390x844 and 960x600 aspect.
- **G9 N5** (big map: downtown a solid blob of badges, Pardonlin name at the edge). `thinBadges` (`src/mapIcons.ts`) leaves out any place badge that would overlap a kept one (services first, then list order); the legend still lists them and they come back as you zoom. The label clamp margin goes from 2 to 6 px: the Pardonlin name was inside the map but touched the edge and read as clipped. Probe: `src/mapBadges.test.ts` (no two kept badges closer than two radii at the fitted view, 460 and 350 px maps; the Pardonlin name box inside the map with a margin).

## Recorded

- **G9 #2 / N1** (names covered by badges): badges no longer stack, and a name that was swallowed downtown (for example Loch Moss) now prints. Flat sector wedges for the regions are unchanged (map data and region colours belong to W4-15).

## Carried, worked on feat/gta-r3-ui-nits (the round-3 review text was found in another worktree)

- **G7 #16** (second ground lock-up, could): judgement, left. It is a feature (a new site, art and balance), not a defect; `lockup/config.ts` capacity stays 5.
- **G7 N6** (boost bar clips long vehicles in portrait): fixed. `PORTRAIT_FRAME.longClearPx` (90 px) replaces `clearPx` (64) for vehicles of radius 2.25 or more (Taxi, Snail-Coach, Combine); `portraitLift` takes the radius. Test in `camera.portrait.test.ts`.
- **G7 N7** (`?mount=<bad kind>` crashes): fixed. `mountKindOf` (`mount.ts`) falls back to ride-on with a console warning. Test in `mount.test.ts`.
- **G7 N8** (no hands/wheel in closed-cab first person): judgement, left. The review offers "draw the grips and wheel or accept it"; drawing a first-person wheel is new art and the Taxi hides its body in first person, so it is a design call.
- **G9 N6** (desktop Options shows touch-only rows): fixed for the Touch layout picker (shown only when touch is the input in use or any pointer is coarse). The Steam row was already hidden unless a Steam Controller is in use (`mountSteamConnect`).
- **G9 N7** (crash card over the pedals): fixed. The card is anchored to the top, and the "last visit stopped" notice hides itself after 8 s (a live error stays until Hide). Test in `crashReport.test.ts`.
- **G9 N8** (legend sheet over the portrait map): fixed. The over-the-map legend has a sticky bottom fade as scroll cue and its own 44 px close mark.
- **G9 N9** (landscape tablet cut off with no cue): fixed. The short-landscape tablet screen gets a sticky bottom fade (CSS only, not unit tested).

No device or browser check; shots were not retaken.

Shots: `docs/roadmaps/gta-batch-3/review/shots/round3-fix/ui/` (before-* and after-*: taxi first person and big map at 390x844 and 960x600). `tools/gta-r3-ui-shots.mjs` makes them.
