# G9 UI, audio and feel: editorial review, round 2

Editor: R2-C (groups G7, G8, G9). Branch `review/R2-C` from `upstream/gta-batch-3b` (all fix epics and HB1–HB3 merged).
Method: read SOUL.md, the review README, decisions D37–D43 and D58, round-1 `G9-ui-audio.md`, `fix-plan.md` (rows
G9#1–#34 and the carried-over notes), and the results of FX19, FX20 and FX01 (G9#26). Checked the claims in code and ran
`hud.fx19.test.ts` and `gnomlet/kit.test.ts` (pass). Took shots with `tools/gta-touch-check.mjs` on :5533 at 1280x800,
960x600, 390x844 (touch) and 844x390 (touch): the HUD at heat 2, the Drive button in landscape, the big map (portrait and
desktop), the Gnomlet home (desktop and landscape), the Exchange, the Ledger, Race Club, Options and the first briefing.
Shots: `shots/R2-C/` (git-ignored, local).

Not done:
- Listening (headless): the UI sounds, the call duck, footsteps, the music slider.
- Night or rain by eye.
- Pinch-zoom on the map.
- The loading screen.
- The journals.

## Verdict

The tablet is now a tablet:
- The Bag, the Ledger, the Exchange, Jobs, the Quest Journal and the journals open inside it, with ‹ and ⌂.
- The `.gnl-*` kit makes Race Club, the Ledger and the Exchange look like one product.
- The groups read sensibly, and the clock shows game time.

On a phone, the HUD no longer fights itself:
- the 🔭 sits left of Drive;
- the objective clears the pins;
- the comms card sits above the thumbs;
- heat reads as pips.

The big map fills the phone and its legend is grouped. Every blocker is resolved.

What is left is the map's density (badges still print over names downtown, and the minimap still carries about 14
badges at the spawn), footsteps that call every interior "wood", and a pinned-shortcut row that eats the tablet's height
in landscape.

## Round-1 findings: status

| # | Status | Evidence |
|---|---|---|
| 1 | resolved | `land-drive.png`: 🔭, Drive, Jump in one row, `overlaps: none`. |
| 2 | partly | Names no longer print on top of each other (`desk-map.png`, `port-map.png`). In the dense centre, place badges still draw over names: "The D…" under the downtown badge cluster, "Mossy Wood" under a badge, and the Far Field name half covered in portrait (N1). |
| 3 | resolved | `port-heat.png`, `port-brief.png`: the top-left card is short and the pins sit right of it. The objective layout per FX19 `port-objective.png`. |
| 4 | resolved | `port-exchange.png`: kit cards, no squashed rows. |
| 5 | resolved | `port-exchange.png`, `port-ledger.png`, `desk-raceclub.png`: rendered inside the tablet with ‹ / ⌂ / ✕. |
| 6 | resolved | `desk-raceclub.png`: kit cards, yellow-outline buttons, stat rows. |
| 7 | resolved (claim) | `kitEmpty` per FX20. The Exchange's empty Active and Open still read only "None right now." (no action). |
| 8 | resolved | `port-options.png`: "F5 switches it too." |
| 9 | resolved (claim) | FX20. |
| 10 | resolved | `port-ledger.png`: For sale chips, and a Buy button on Windfall Croft. |
| 11 | resolved | No pill in town (`port-heat.png`). Hidden under the map and the tablet per FX19. The call arrow still shows during activities (N3). |
| 12 | resolved | `ui/layers.ts`. The comms card folds to a pill under the map (FX19). |
| 13 | resolved | `port-map.png`: full safe area, corner controls. |
| 14 | resolved | `desk-map.png`: grouped legend in two columns, nothing clipped. |
| 15 | partly | `port-heat.png`: about 14 badges in the downtown minimap at the spawn. `minimapPlaces` caps places (`hud.ts:668`), but quest-giver and living pins are drawn without a cap (`hud.ts:1375`). Fix: cap non-objective pins to the nearest 3 and fade the rest, as places do. |
| 16 | resolved | `port-heat.png`: hat pips, "Units en route 4s" with a bar, no ring chrome. |
| 17 | resolved | `desk-gnomlet.png` "🌰 50 / Noon"; `port-heat.png` adds Cracked only under heat. |
| 18 | resolved | `land-drive.png`, `port-heat.png`: the gun block clears Fire; no toast across it. |
| 19 | resolved | `port-brief.png`: the card is anchored above the touch buttons; the objective and ammo are clear. |
| 20 | resolved | `port-ledger.png`, `port-exchange.png`: "5,000 🌰", "500 🌰". |
| 21 | partly | Title Case and spacing are in (`port-options.png`). The Sound note still draws after the bird toggles (FX20's note). |
| 22 | resolved (test) | `sound/musicVolume.test.ts`. Not heard. |
| 23 | resolved (claim) | `radio.setCallDuck`; ducking row in the sound bible. Not heard. |
| 24 | partly | `sound/watchLife.ts:88` `stepSurface`: every interior is `wood` (the Moleman burrow, Gnomazon's concrete FC-1, the Bodega and the clubhouse alike). Ground-level pavements and plazas still fall through to the biome (`grass` downtown). Only rooftops (> 1.5 m) are stone. |
| 25 | resolved (not heard) | `sound/ui.ts`. Routed on the World bus, not the player path (N4). |
| 26 | resolved (claim) | FX01 `rain-light.png`. Not re-shot (the weather was clear in this pass). |
| 27 | resolved | `desk-gnomlet.png`: 12:10 at Noon. |
| 28 | resolved | `desk-gnomlet.png`: Calls and map / Work / Money and home …, "Kerbstone Cabs", 📋 Exchange. |
| 29 | resolved (claim) | FX20: a closed "For developers" section; "Handling" with a "Silly handling (cheats)" sub-head. |
| 30 | resolved (claim) | FX20: 13 facts, 3 pages, "Building the Yard". Not shot. |
| 31 | resolved (claim) | FX19 `regionCardText` test. |
| 32 | resolved (claim) | FX20. |
| 33 | resolved | `port-exchange.png`: two locked contracts, "and 73 more", "Later in the story". |
| 34 | resolved | `desk-raceclub.png`: "—" for none, "·" separators, Title Case titles. |

Summary: 30 resolved, 4 partly (#2, #15, #21, #24), 0 open, 0 regressed.

## New findings

### N1. Big map: badges print over names, and the regions are straight-edged wedges — **polish**, *craft*
- **What:**
  - In the downtown cluster the place badges draw on top of the laid-out names. "The D…" (Double Pot) is cut by a row of
    badges, "Mossy Wood" sits under one, and in portrait a west region name is half covered (`desk-map.png`,
    `port-map.png`).
  - The region tints form hard straight-sided pie slices meeting at downtown: an orange wedge west, a dark green
    triangle for Mossy Wood, a pale blue triangle for Frostbite Fells. The painted-ground sampling (FX19) is speckled
    noise over them. The map reads as a diagram, not a hand-drawn chart of the Yard.
- **Where:** `hud.ts` `drawBig` (labels laid out against labels, not against badges), and the base region tint behind
  `paintedGroundImage`.
- **Why:** the map is how the player meets the world. On a game about a hand-crafted world, the region tints are its
  least crafted surface.
- **Fix:**
  - Add the drawn badge rects to `layoutMapLabels` as obstacles, so a name moves or is skipped.
  - Draw region tints from the painted ground (already sampled) with a soft 2–3 px edge, instead of from the sector
    polygons. Or round and feather the polygon edges. Keep the region names.

### N2. Gnomlet: the pinned row eats the tablet's height, most of all in landscape — **polish**, *craft*
- **What:** the pinned shortcuts (🚕, 📜) are repeated as a fixed row at the bottom of the tablet, about 80 px high.
  - In landscape at 844x390 that leaves room for one row of tiles. The Work row is cut in half, and the tablet shows three
    apps at a time (`land-gnomlet.png`).
  - On desktop the row cuts the Money and home tiles' labels on first view (`desk-gnomlet.png`; the touch check lists
    Home, Farm and Pocket Kit overlapping the pinned tiles).
  - The two pins are the first tile of "Calls and map" and the Journal tile, so the row adds nothing on the home screen.
- **Where:** `gnomlet/gnomlet.ts` (the pinned dock inside the tablet).
- **Fix:** hide the pinned row on the home screen (the HUD already shows the pins outside the tablet), or fold it into
  the header bar as small icons. In landscape, use more tiles per row (the grid uses less than half the width).

### N3. The bird-call arrow ("♪ ?") floats over activities — **nit**, *craft*
- **What:** the call arrow shows on the court (`port-court.png`, left edge over the fence) and the skate park
  (`port-skate.png`). FX19 hid it under the map, the tablet and cutscenes, but not in activity mode.
- **Where:** `birding/scopeUi.ts`, `birding.ts`.
- **Fix:** hide it while `activityMode` is on (and during workplace panels), as with the map.

### N4. The UI sounds go to the World slider — **nit**, *craft*
- **What:** `sound/ui.ts` plays the tablet tok, the tap tick, the call ring and Gnomey Bird through `play2d`, on the world
  bus. The World slider (described as "other vehicles, gunfire, animals, footsteps") therefore turns the tablet and the
  call ring down too. D40 put them on the player SFX path.
- **Fix:** route them to the player bus, or add "the tablet and calls" to the slider note.

## Counts

Round 1: 30 resolved, 4 partly (#2, #15, #21, #24), 0 open, 0 regressed.

New: 0 blockers, 2 polish (N1, N2), 2 nits (N3, N4). All four are craft.

No spirit questions for the decider. One craft call to make: G9#24 needs a surface tag per interior (wood, stone, earth,
concrete) and on pavements. The height rule cannot tell those floors apart.

Most important next: N1 (the map's badges over names and its wedge regions), G9#15 (the minimap is still crowded
downtown), N2 (the landscape tablet).
