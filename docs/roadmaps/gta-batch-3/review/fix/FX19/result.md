# FX19 result: HUD, map and phone layout

Branch `fix/FX19`. One epic: the lead owned `hud.ts` (and `mapIcons.ts`, the new `ui/layers.ts`), three Haiku workers took
the files outside it (W1 `ui/dock.ts`, W2 `briefing/briefing.ts` CSS, W3 `birding/scopeUi.ts` + `birding.ts`). Re-shots
under `review/shots/FX19/` (git-ignored), taken with `tools/gta-touch-check.mjs` on :5519 at 390x844 and 844x390 (touch)
and 1280x800; every spec reports `overlaps: none` and no console errors.

| Finding | Status | Evidence |
|---|---|---|
| G3#25 (must, D14) minimap sand over Dunelow's lawn | fixed | The minimap and big map now sample the terrain paint (`paintedGroundImage`, one sample per 8 m): wherever the paint lays a ground other than the region's own, the map shows it. Dunelow and the boardwalk entrance read green, the beach sand. `a13-dunelow.png`, `port-53-map-comms.png`. |
| G4#5 (must, D12) Snowcap green on the minimap | fixed | Same paint sampling: the Rise, Snowdrop Slope and the snow aprons are white, Pail Pond's ice pale blue, Capwood's thaw green. `pond.png`, `desk-17-app-map.png`. |
| G4#33 (could) "the"/"The" on map labels | fixed | `labelCase()` (mapIcons.ts) on every big-map name, quest names and region names too ("The Capwood Run", "The Unmown"). `hud.fx19.test.ts`. |
| G6#30 (must, D58) minimap shows the surface indoors | fixed | The minimap hides while `currentInterior()` is set. `int-loamdeep.png`. |
| G7#22 (could) vehicle pill on small vehicles | fixed | The name pill fades 3 s after you get in (the boost bar stays). Logic only, not re-shot in a car. |
| G7#23 (could) NEAR MISS over the top buttons | fixed | Callouts sit at 52 % on a portrait phone, 30 % in landscape, under the toasts layer. `port-nearmiss2.png`, `land-nearmiss2.png`. |
| G7#25 (could) Lock-Up label | fixed | "Side-Valve Lock-Up (your vehicles)", in the legend's "Your things" group. Test. |
| G9#1 (must) 🔭 over Drive in landscape | fixed (W1) | The dock measures the touch cluster (ResizeObserver) and sits left of it, bottoms in line; it moves above the cluster if there is no room. `land-drive.png` (golf cart spawned beside the player: 🔭, Drive, Jump ... no overlap). |
| G9#2 (must) big-map names print on each other | fixed | Every name goes through `layoutMapLabels` (only other players' names are drawn outside it); region names join the layout; at the fitted zoom only quest, region and service names show, the rest (and the towers) from 1.6x. `desk-17-app-map.png`, `port-53-map-comms.png`, `land-17b-map.png`. |
| G9#3 (must) objective under the pins in portrait | fixed | The meters left the button row, so the pins moved right (to where the faces were: x 232..328 at 390 wide); the card is capped at `100vw - 2m - 160px`. `port-objective.png`. |
| G9#11 (should, D39) birding pill over the map and panels | fixed (W3) | Pill only within 60 m of the Reedwatch Hide or with the binoculars up; the whole birding UI hides under the big map, the tablet and cutscenes; on the layer scale. `port-01-hud.png` (no pill downtown), `port-hide.png`, `port-hidemap.png`. W3 left out the issue's "call heard" linger: flocks spawn inside 70 m everywhere, so it would show the pill in town (D39 names only the hide and the binoculars). |
| G9#12 (should) no z-order scale | fixed (partly migrated) | `ui/layers.ts` (`Z`, `zOf`). On it: `#gta-hud` (hudChrome; bigMap while the map is open), the dock, the comms card, birding. The comms card folds to a "📞 name" pill in a corner while the map or the tablet is open (top right on desktop, bottom left on phones). Gnomlet, panels, `exchangeApp`, `ledger` etc. are FX20's to move. `desk-53b-map.png`, `port-53b-map.png`. |
| G9#13 (should) phone big map a third of the screen | fixed | On a coarse pointer or a short side under 600 px the map fills the safe area (a rectangle), opens filling the screen round you, Legend floats top-left, the legend is a bottom sheet. `port-53-map-comms.png`, `land-17b-map.png`. |
| G9#14 (should) desktop legend one long clipped column | fixed | Grouped (Quests, Services, Shops, Sport and fun, Your things, Places), only kinds in view, two 250 px columns beside the map when one would overflow, chips ellipsize. `desk-17-app-map.png`, `desk-53-map-zoom.png`. |
| G9#15 (should) minimap wall of icons | fixed | Minimap draws the 4 nearest services and the 5 nearest other places, never towers, fading toward the edge. `desk-01b-hud.png`, `port-01-hud.png`; `minimapPlaces` test. |
| G9#16 (should) meters look like buttons, heat unreadable | fixed | No ring chrome; Clay is a face with a bar; the Hat Watch row (shown only under the watch) is four hat pips (gold HOA pip) plus the cop face; evade label 13 px and a 96 px bar under the pips. `port-41-heat.png`, `desk-41-heat.png`, `land-41-heat.png`. |
| G9#17 (should, D38) stats card always on | fixed | Acorns always; Kiln-Debt 4 s after a change and while the objective mentions the debt; Cracked only while heat > 0; stunts 5 s after one lands; the clock on its own line. `port-01-hud.png` ("🌰 50 / Noon"). "Inside a stunt area" not done (no area signal reaches the HUD). |
| G9#18 (should) phone overlaps round the gun block | fixed | Landscape: minimap 96 px, status left of the minimap, gun block ends at ~y 250, clear of Fire (y 290). Portrait: toasts under the right-hand column. `land-41-heat.png`, `port-41-heat.png`. |
| G9#19 (should) portrait comms card over ammo and objective | fixed (W2) | Anchored at the bottom, above the touch buttons. `port-50-comms-0.png`. |
| G9#31 (could) region card spent behind the loading fade | fixed | The region card and toasts wait until `#gta-loader` is gone; "Downtown Turfton", not "Turfton · Downtown Turfton". `port-00b-loading.png`; `regionCardText` test. |

Hand-offs:

- FX03's global toast queue: done. At most 3 toasts (2 on a phone), the rest wait; repeats are dropped; a toast that says
  what the HUD shows is dropped (the vehicle name, "Entering <region>" under the region card); a backlog keeps the newest 6.
- FX03's "Entering Mossy Wood" at the Bin Depot (G8#25): the toast is gone (the region card shows it), but the district
  naming itself is in `districts.ts`/region data, not FX19's: carried over.
- G6#26 (see-through towers from Windfall Croft, from FX01): carried over. It is distance fog on the skyline (towers in a
  fog colour close to the sky); the fix is in the fog or tower materials, not in the HUD files.
- Found on the way: the achievement toast (`@lawn/achievements`, `#la-toast-stack`) still lands over the top-left card for a few seconds on a portrait phone (`port-objective` first take); the package is not FX19's, carried to FX20 with the layer scale.
- Found on the way: the lock-on talk buttons (`social/socialHud.ts`, #401) sat over the ammo. A CSS override in hud.ts
  puts them under the right-hand column (landscape: left of it).

Counts: 20 fixed (G9#12 with the rest of the modules to migrate in FX20), 0 partly, 0 carried; 2 hand-offs carried
(G8#25 naming, G6#26).

Checks: `npm run build -w games/gnome-theft-auto` ok; `npx tsc --noEmit` clean; `npm test -w games/gnome-theft-auto` 577 files / 5980 tests pass; new `hud.fx19.test.ts` (10 tests); `bash tools/smoke.sh http://localhost:5519/ gta-gnomlet` SMOKE OK; touch check `overlaps: none` on every spec above. No scenery, prefab, lore, scene or density change: zfight, prefab tests, lore, cutscene report and perf not needed.
