# R2-FX03 result: phone driving camera, HUD, map, Gnomlet and UI sound

Branch `fix/R2-FX03` (from `gta-batch-3b`). One epic, 5 issues (I1, I2 Sonnet; I3-I5 Haiku) plus the lead's foundation
(`touchClusterTop()` in `input.ts`, the `setToastRect` store in `bubbleClamp.ts`, `.gta-bottom` rects and occlusion in
`tools/gta-touch-check.mjs`) and the lead's iteration on the shots. Shots: `review/shots/R2-FX03/` (git-ignored).

| Finding | State | Evidence |
|---|---|---|
| G7 N2 (must) car behind the buttons | fixed | `camera.ts` `portraitLift` / `PORTRAIT_FRAME` (view offset from the measured cluster top, clear 64 px so the car also clears the name pill and boost bar). `port-euro`, `port-combine`, `port-coach`, `port-wespa`: the whole car above the cluster. `camera.portrait.test.ts` (projected base y < cluster top, small car and Combine). Base shot `base/port-euro.png` for before. |
| G7 N1 boost bar on Horn/Boost | fixed | `hud.ts` `placeBottom()` places `.gta-bottom` from `touchClusterTop()` in portrait; landscape lifts only on a real (both-axes) overlap, layout read every 30th frame. Touch check now counts `.gta-bottom` children: none at 390x844 / 844x390 for Petit Pois and Combine. |
| G4 N6 + G8 N4 Wool Run pill under the minimap | fixed | `winter/runtime.ts`: portrait pill full width under the top row (right inset clears the gun column), two rows ("87 km/h" / "0:12.5 · 10/11"). `port-wool`. |
| G9#2 + G9 N1 big map badges over names; wedge regions | fixed (edges) | `layoutMapLabels(..., obstacles)` (badge rects; name moves or is skipped; `mapIcons.test.ts`). Region borders drawn as a wandering line shared by both neighbours (`wobblyBorder`, `hud.regions.test.ts`) with a feather scaled to zoom; lone painted cells despeckled. `desk-map`, `port-map`. The regions keep their sector layout (that is the world data); only the drawing changed. |
| G9#15 minimap badges downtown | fixed | `capMinimapPins` (nearest 3 full, the rest at 0.35 alpha; objectives and players never capped), `hud.pins.test.ts`. `port-heat`. |
| G2 N5 toasts over speech bubbles | fixed | hud.ts publishes the toast stack rect (`setToastRect`), `clampBubble` moves a bubble below/above it or hides it; 5 new cases in `bubbleClamp.test.ts`. `phone-market` shows the bubble clear (no toast on screen at that moment). |
| G9 N2 Gnomlet pinned row | fixed | In-tablet dock removed (pins stay as 📌 tiles and beside ☰); landscape and wide screens lay the groups side by side. `land-gnomlet` (12+ apps visible, was 3), `port-gnomlet`. |
| G9#24 footsteps | fixed | `InteriorDef.floor?` (`interiors/types.ts`); Loamdeep and DJ Moleman's Burrow earth, Gnomazon FC-1 concrete, the Anthill Observatory stone; `stepSurface` maps floor, city sidewalks and Pardonlin paving to stone. Tests in `sound/watchLife.test.ts`. Not heard headless. |
| G8 N2 crosshair in holstered activities | fixed | hidden while `activityHidesGun()` or `body[data-holster]`. |
| G8 N3 boost bar on skate/skis/sled | fixed | boost null while an activity's touch layout is on or the gun is put away. |
| G9 N3 bird-call arrow over activities | fixed | `body[data-activity]` / `body[data-workpanel]` hide `#gta-birding-ui` (D39). |
| G9 N4 UI sounds on the World slider | fixed (ruled fallback) | No player SFX bus exists; the World note now names "the tablet and calls" (`sound/volumeUi.ts`). Not heard headless. |
| G9#21 Sound note after the bird toggles | fixed | `mountFirst` on options sections (`optionsRegistry.ts`, small additive), the note draws under the heading. |
| G9#7 Exchange empty tabs | fixed | `kitEmpty` "No jobs here right now." with "Ask Pip for work" (opens the Jobs app). |
| G1 N7 portrait interiors' ceiling | fixed | `PORTRAIT_ROOM_PITCH` 0.18 rad in portrait interiors; `i-bodega-phone` at 0.12 showed about a quarter ceiling, 0.18 was not re-shot (dev server stopped for memory). |
| G6 cross note desktop achievement toasts over the Gnomlet buttons | fixed, not re-shot | desktop rule starts `#la-toast-stack` below the ☰ row. |
| G2 cross note contract toast on every load | fixed | `quests.hint()` toasts a contract once (`gta-hinted-contract`), `quests/hint.test.ts`. |

## Checks
- `npm run build -w games/gnome-theft-auto`: pass. `npm test -w games/gnome-theft-auto`: 588 files / 6260 tests pass
  (before the lead's last tweaks; the touched test files were rerun after them: 14 files, 85 tests pass; tsc clean).
- `tools/gta-touch-check.mjs` (port 5543): no overlaps at 390x844 / 844x390 / 1280x800 for Petit Pois, Combine, Snail-Coach,
  Wespa, Wool Run, court, golf, skate, big map, Gnomlet home, exchange (portrait). Earlier Gnomlet "overlaps" were
  buttons hidden under the tablet; the check now skips occluded buttons.
- Not run: smoke, zfight, perf, and the second re-shoot of land/port-exchange and i-bodega-phone: the dev server was
  stopped by the host for low memory and was not restarted. No scenery or density changes (zfight/perf not needed).

## For others
- Landscape near the spawn: the #401 lock-on talk buttons ("Compliment" / "Taunt") overlap the 📜 pin beside ☰ at
  844x390 (`land-exchange`, first pass). The talk UI is not in this brief: carried over to its owner.
- Contracts for later epics: `touchClusterTop()` (input.ts), `portraitLift` / `PORTRAIT_FRAME` (camera.ts) for R2-FX06's
  chef camera; new interiors set `floor`.
