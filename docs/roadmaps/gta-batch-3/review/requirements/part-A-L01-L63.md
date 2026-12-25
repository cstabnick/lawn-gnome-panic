# Requirements audit, part A: L01 to L63

Read-only audit by code reading and test names (no server, no browser). Paths are under `games/gnome-theft-auto/src/` unless
stated. "Tracker" = the epic table in `docs/roadmaps/gta-batch-3.md`; "E03 table" = `docs/roadmaps/gta-batch-3/E03/roadmap.md`
result table. Decisions file = `docs/roadmaps/gta-batch-3/review/decisions.md` (D36 is the only one naming an L item in this
slice by number; others are covered by GR rules or round-2 notes). "VC" = needs visual (or listening) check.

Status key: met / partly / not. Items marked VC are met in code but cannot be judged without a browser.

## L01 vehicle collision (circles, canal entrance) - met (VC for feel)
- Capsule collision: `collide.ts` `vehicleCapsule`, `sweepCapsuleBoxes`, `capsuleGap` (lines ~187-267); used by `simdrive.ts:280`; `VEHICLES[*].halfWidth` in `config.ts`.
- Tests: `collide.test.ts` (dirt bike through a 1.2 m gap, van along a wall within 0.15 m), `bump.test.ts`; `canalCruise.test.ts` sails the Clog Cruiser the whole canal with real colliders.
- Covered by: E02 1-1/1-2, then FX04 (`review/fix/FX04-*`), D36, `review/round2/G7-vehicles.md` item 1 "resolved". The first pass was judged not real (G7#1); the capsule is the real fix.
- Missing: none in code. Real driving feel past big round prefabs is VC.

## L02 stagger headlights - met
- `vehicles.ts:268-282` `headlightThreshold(id)` gives each vehicle its own dusk threshold inside `HEADLIGHT_DUSK`; `setVehicleHeadlights` switches each lamp at its own threshold.
- Test: `headlights.test.ts`. Epic: E06.

## L03 every follow quest completable - met (caveat)
- `quests/followWatchdog.ts` (+ `followWatchdog.test.ts`): progress-based nudge, road snap, escape for a wedged leader (E03 table row L03).
- E23: pinned quest rides, checkpoint auto-retry, `npm run quest-fuzz` (0 open bugs on seeds 1 and 2). Tracker E03/E23: sim 57/58 (nc-party needs a relay).
- Caveat: "every" is proven by sim and fuzz, not by hand play. No real-device run.

## L04 dialog has enough context - met
- Context rule in `E04/spine.md`; GR4 (decisions.md) replaced the spoken "Previously:" label with an in-voice clause plus a journal line. `quests/types.ts:382-384` `previously?` field; `quests/story/previously.ts` (PREVIOUSLY table); reward chips (GR5).
- Covered by: E04, E20 to E22, FX21 to FX24 (`review/fix/FX21..FX24`), `review/G10-G12`.
- Missing: nothing structural. Quality of every line is an editorial call (R1 round 2).

## L05 fewer ambient particles - met
- `atmosphere.ts:169-170` `MOTE_COUNT = 180` ("L05: fewer and fainter, was 260 at full opacity"). Test: `atmosphere.motes.test.ts`. Epic: E06.

## L06 weather, snow, clouds, disable option - met (bonus parts deferred)
- `weather/` (`types.ts` kinds clear/cloud/mist/rain/snow, `schedule.ts`, `render.ts` rain streaks, snow flakes, cloud layer; `options.ts` 'Weather: on / off' via `registerOption`, `?weather=`). Tests: `weather/options.test.ts`, `schedule.test.ts`, `render.test.ts`. Rain bed in `sound/ambience.test.ts:44`.
- Deferred per tracker: puddles and snow cover on the ground, synced clock. Not part of the item text.

## L07 ad plane stuck in cutscene, banner moves - met
- E03 table L07/L08: `cutsceneSkyFrame` steps the sky, syncs aircraft meshes, steps flocks. Test: `skyTraffic/runtime.test.ts:109` "positions move between frames (cutscenes step them too)".

## L08 birds stuck in cutscenes - met
- Same fix as L07 (`cutsceneSkyFrame`, flocks stepped with a paused HUD). Birding gates in `birding/birding.ts:55-70`.
- Missing: no dedicated flock-in-cutscene test seen (only the aircraft one). VC.

## L09 vehicle spawns near the quest - met
- `quests/ensureRide.ts` (+ test); `quests/quests.ts:846` calls `deps.ensureRideNear` on quest start; `app.ts:889` wiring (Lock-Up Sling-Lift for the last stored car, else a loaner ride-on). E03 1-9.

## L10 sprinklers glitchy, tall water cone - met (VC)
- `encounters.ts:156` builds the `lawn-sprinkler` prefab head; 24-droplet spray capped at 1.5 m, wobble telegraph (E03 table). Missing: VC of the look.

## L11 time-lapse transition into cutscenes at another time of day - met
- `atmosphere.ts:695-704, 974-980` `timeLapseTo`, `releaseLapse`, `advanceWorldTime` (the last only for deliberate world-time changes). `cutscene/director.ts` holds the lapse (E06 2G). Badge plus sky race, world time untouched.

## L12 construction sites, gnome themed - met
- `country/estates.ts` + `estatesLife.ts`: three Levelright / Thorne Even-Estates sites (hoardings, show-homes, half-built house in scaffolding, bucket crane, yard, caravan, gate sign); sites `construction-1..3` in `country/types.ts:5-59`. Test: `country/estates.test.ts`. Story stages follow (FX07). Epic: E16.

## L13 less screenshake - met
- `camera.ts:150-152, 435` `SHAKE_SCALE = 0.4`, `SHAKE_CAP = 0.3`, plus an Options level (`viewPrefs.ts` `SHAKE_FACTOR`). E02.

## L14 slow backing up in planes - met
- `planeReverse.test.ts` ("backs up slowly on the floor and turns", "never goes below 0 in the air"); logic in `craft/flight.ts` / `vehicles.ts`. E02 1-3.

## L15 insurance to reclaim a vehicle - met
- `lockup/insurance.ts`: "Kiln-Shield" Gnomlet app, Insure buttons and Reclaim buttons for insured write-offs; `ownership.ts` policy map + `ownership.test.ts`. E08 A01/A09.

## L16 jump over the wall into the sandpit - met
- Cause was a ground-height vehicle sweep (E03 table L16); `simdrive.ts` sweeps at chassis height. Test: `sandpitJump.test.ts`.

## L17 toadstool forest - met
- `capwood/forest.ts` (+ `forestPlan.ts`): ~140 giant toadstools, glow caps at night, spores, Great Ring, Warden hut, signs. Test: `capwood/forest.test.ts`. E14; FX13 polish.

## L18 gnome stays put in a fast vehicle - met (VC)
- `player.ts:371` `reseat()` called after the per-frame vehicle sync (E02 roadmap line 18). Missing: VC at speed.

## L19 bird flight path variety - met
- `birding/flock.ts:154-167, 303-304` per-flock wander heading and altitude re-rolled every few seconds; test `birding/flock.test.ts` (E06 2F).

## L20 world stuff (planes) not always present - met
- `skyTraffic/presence.ts` (`presenceUntil`, start-of-session spread) with `presence.test.ts`; wired in `skyTraffic/runtime.ts` / `behaviours.ts`. E06 2E.

## L21 own home, early quest, loaned, adds to debt - met
- Quest `quests/story/02-roof-on-credit.ts` (m02) sends the player to the First Kiln Bank; `home/runtime.ts` signs a 1,500 Acorn loan for Flat 3B, shown on the ledger beside Kiln-Debt (R-169, R-181). Tests: `home/runtime.test.ts`, `quests/flow.test.ts`.
- Note: the loan sits "beside" Kiln-Debt, not inside it (ruling R-169). That reads as adding to the debt load.

## L22 customise it, downtown apartment - met
- `home/decorUi.ts` (touch floor-plan editor), `home/layout.ts`, furniture shop, sleep spot, Home app, save `gta-home-v1`; room built by `interiors/showcase/flat3b.ts`. Tests: `home/decorUi.test.ts`, `home/flat.test.ts`, `home/runtime.test.ts`. E10.
- Not built (the item said "future options"): field homes. `registerHome` exists for them.

## L23 bridges reach the canal bottom - met (VC)
- `waterworks.ts:42, 153` low `canal-road-bridge` prefab and arches scaled to bed depth; `waterworks.test.ts`. Missing: VC.

## L24 room around the raft - met
- Raft moved to the north bank with a deck-sized collider, ~6 m of open channel; `canalCruise.test.ts:86` "sails the real world with every collider".

## L25 garage, per-vehicle identity, multiples, map marker - met
- `lockup/store.ts` unique `uid` per stored vehicle (test `store.test.ts:61`), capacity 5 ground / 3 air / 3 water (`lockup/config.ts:11`), many of one type allowed; per-uid look (`glazeShop` `ownLook`, E08 roadmap line 29). Map markers `mapIcons.ts:25-27` ('hangar', 'lockup', 'boathouse' under "yours"), `mapPois.ts:52-54`; painted bay `lockup/marking.ts`.

## L26 map zoom and navigate, bonus 3D buildings - partly
- Met: `bigMapView.ts` (`zoomAt`, pan, pinch) + `bigMapView.test.ts`; prefs.
- Missing: the 3D building view (bonus). `E07/01-big-map.md:63` specs a "Raised" option, but no `raised` code exists in src. Tracker lists it as deferred.

## L27 map key covers the whole map on mobile - met (VC)
- `hud.ts:142, 1346, 1655`: on a phone the Legend is a button with a bottom sheet, off by default unless both screen sides >= 700 px; `mapLegend.ts` + test. FX19 / R2-FX03 (phone HUD, map). Missing: VC at 390x844.

## L28 society under the highway, quests - met
- `societies/underspan/` (`build.ts`, `life.ts`, `workshop.ts`): the Underspan, Hogweed Sprocket, workshop, Updraft to the Roost; quests `quests/story/10-under-the-span.ts` and side quests. E17. Tests alongside.

## L29 shops for cars, boats, aircraft - met
- `dealers/config.ts:48,80,89`: Burl's Forecourt (ground), Driftwood's Boat Yard (water), Wally's Wing Lot (air); `dealers/ui.ts`, `dealers/runtime.ts`; `dealers/config.test.ts`. E08. Deferred: 3D showroom.

## L30 chef job, cook dishes - met
- `workplaces/chef/` (kitchen, runtime): Chef at the Acorn Diner, 8 dishes, touch steps, rushes, dishes heal (tracker E24). Tests under `workplaces/` (`shiftCard.test.ts`, `sounds*.test.ts`). VC of "fun".

## L31 quieter footsteps - met (VC: listen)
- E09 01-footsteps: `sound/recipes/world.ts`, `sound/watchLife.ts`. Level is a listening call.

## L32 rebalance money - met
- `economyCurve.test.ts` pins the grind curve (equipment costs more, jobs pay a bit more, big buys take a few hours); E08 A15.

## L33 snack inventory - met
- `inventory.ts` (bag, STACK_MAX 9, saved `gta-inventory-v1`), `bag/` (UI, runtime, `pickups.ts` snack pickups), tablet app; `inventory.test.ts`. Snacks heal, fun items and tools included.

## L34 option to hide bird popup sound - met
- `birdPrefs.ts` `getBirdAlerts/setBirdAlerts`, `getBirdSounds/setBirdSounds`; `birdPrefs.test.ts`; wired in `birding/birding.ts`, `sound/ambience.ts`.

## L35 ocean region: skiing, tubing, quests, boardwalk, ferris wheel - met
- `coast/` (`config.ts`, `boardwalk.ts`, `pier.ts`, `spokewheel.ts`, `stalls.ts`); `tubing/` (tow, water-skiing, slalom, ramp, Last Tube rentals); coast quests (4) and achievements. Tests: `coast/boardwalk.test.ts`, `spokewheel.test.ts`, `tubing/*.test.ts`. E11, FX11. HB1 fixed a Ferris wheel crash. Not hand-played (tracker).

## L36 start developing building interiors - met
- `interiors/` engine (`defineInterior`, 26 non-test call sites), showcase rooms (`bodega`, `mulchClub`, `flat3b`, `doublePot`), plus clubhouse, manor, observatory, mole halls, workplaces. E05, FX02.

## L37 vineyard and mansion - met
- `country/vineyard.ts`, `trellisLife.ts`, `manor.ts`, `manorInterior.ts` (Trellisdown Vineyard, Brassknock Manor with tasting hall). `country/manorInterior.test.ts`. E16.

## L38 polar bears, really chill - met
- `critters/fells.ts` (bears sit in deck chairs and only shrug, R-021/R-049), `critters/snowcap.ts:1,192` (four napping/tubing polar bears); tests `fells.test.ts`, `snowcap.test.ts`. Decisions.md D-entry on bears ("nothing dies").

## L39 more fauna and deer - met
- `country/camps.ts` herds; tracker E16: 6 deer herds + 2 goat flocks; E31: 8 bird species, 8 small animals; `critters/` (`bands`, `countryside`, `unmown`, `cloverfield`). Decisions.md line ~459: bigger deer not requested.

## L40 a cult somewhere - met
- `societies/flock/` (`build.ts`, `sermon.ts`, `tent.ts`, `spit.ts`, `life.ts`): Wader's Rest, the Flock of the One Leg. Tests alongside. E17.

## L41 million gnomes in one area - met
- `npcs.ts` `pickNear` least-crowded or none; `CROWD_CAP` 6 idle per 12 m cell; `crowds.test.ts`. E03 1-6 (E03 table L41).

## L42 sledding - met
- `winter/slideRider.ts` tea-tray sled + skis; `winter/course.ts`, `hill.ts`, `tow.ts`; tests `winter/slideRider.test.ts`, `course.test.ts`. E12 (Wool Run, Tea-Tray Run).

## L43 ski hill and skiing - met
- Snowdrop Slope: `winter/hill.ts`, rope tow `winter/tow.ts`, `winterApp.ts`, snow paint (JS + Wasm). Slope ~280 m, runs 15-20 s. FX12 follow-ups.

## L44 ice fishing - met
- `winter/iceFishing.ts` (+ test), `fishing/waterKind.ts` ice holes, 4 species at Pail Pond; `fishing/ice.test.ts`.

## L45 more main-story quests tied to new areas, same quality - met (editorial)
- 70-row story built: `quests/story/` (73 files incl. `previously.ts`), E20 (#1-35), E21 (#36-53 visiting coast, campus, winter, country), E22 (#54-70). Stage sets `quests/stages/story/`.
- Quality parity is R1's editorial question (G10-G12, FX22-FX24), not a code check.

## L46 more sound in cutscenes - met (VC: listen)
- `cutscene/cueBeds.ts` (8 batch-3 beds, `cueBeds.test.ts`), `cutscene/cueFoley.ts`; scene pass E09 15; `cutscene/pacing.ts` audit. Not listened to in a real browser (tracker).

## L47 character voices, radio text read at text speed, gnome voice but radio sounding - partly (VC)
- Met: `radio/radioVoice.ts` (+ test) reads talk/caller/traffic/bulletin lines in the host's own gnome voice via `voice/speech.ts`, option `gta.radioVoice`; mutter `radio` filter (`packages/mutter`, E09 02); comms voiced in `briefing/briefing.ts` (E09 04). Caps line length at a word boundary.
- Unverified: "read out at text speed" (sync of speech to the on-screen text) and "a little bit more on the screen" (more text visible). Needs visual and audio check. The bulletin does not use a news voice, as asked.

## L48 lower quest markers, option for higher - met
- `questMarkerPrefs.ts` (`MarkerHeight` 'low' | 'tall', low 0.35 of full) + test; Options row; applied in `quests/quests.ts`, `objectivesAction.ts`, `objectivesCity.ts`, `objectivesTessie.ts`. E07 03.

## L49 Big Lou's car loses mods after cutscene - met
- `steal-deliver.loadout` objective option fixes the stock car spawn after the dressed scene car (E03 table L49; `E03/epic-2/2-1`).

## L50 underground mole society, DJ Moleman - met
- `societies/loamdeep/` (`folk.ts`, `moleman.ts`, `jobs.ts`, `door.ts`, `earth.ts`, `digUi.ts`, 6 halls): Loamdeep, 4 mole jobs, DJ Moleman at the Under-Chorus decks. Tests alongside (`moleman.test.ts`, `jobs.test.ts`, `runtime.test.ts`). E17. Deferred: moles on the surface (world change W13).

## L51 pirate ship - met
- `coast/pirateShip.ts` (+ `pirateShip.test.ts`): the Bathtub Queen, Captain Samphire Bilge's toy ship moored south of Long Spoon Pier, walkable deck, cabin interior, treasure quest. E11.

## L52 research university, observatory on a giant hill with a drive-off ramp - met (VC)
- `campus/` (13 buildings in `buildings.ts`, quad, field, car park, windfarm, 3 walk-in rooms); `campus/mound.test.ts`, `observatory.ts` + `observatoryInterior.ts` (the Anthill, spiral road, dome, telescope room); Dean's Leap drive-off jump (`mound.test.ts:99` `leapClear`, ~47 m at 24 m/s). Map extension: worldHalf 1400 (E01). E13. Deferred: `sq-pinwheel-linemen`. Jump feel is VC.

## L53 more ways for vehicles to break / lose parts - met
- `debris.ts` loose-part detach and burst (`LOOSE_NAME`, `looseParts`, `hideLostParts`), `partsKnock.test.ts`, `bail.ts`; `debris.test.ts` ("knocks the part on the hit side off", "burst removes two wheels"). FX17 (G7#4) widened parts to the oldest vehicles. E02 1-6.
- Caveat: whether every old prefab now has loose parts depends on FX17's outcome (see `review/fix/FX17-*`, `round2/G7-vehicles.md`).

## L54 bubble-boy vehicle quest, roll hamster style - met
- `dewdrop/` (`runtime.ts` with `hamsterStep`, config; achievement hamsterHour), `config.ts:413` `bubble-mobile` kind "The Dewdrop"; quests `quests/dewdropQuests.ts`, story row `quests/stages/story/s56-mortar-for-a-mower.ts`; `dewdrop/runtime.test.ts`. E18 (E18 roadmap line 3). VC of rolling.

## L55 floaty off ramps, bouncy landings - met (VC)
- `simdrive.ts:169, 191` `SIM_AIR` pull and landing settle; `airtime.test.ts` ("lands sooner ... does not bounce back up", "launched vy 6 lands in under 0.45 s", "still flies long enough to be a stunt jump"). E02 1-3; FX04 (decisions.md ~993-1000: Casual mode answers it, legacy mode left alone). VC of feel.

## L56 bumpy dirt track with big banked turns, dirt-bike - met (VC)
- `rutbottom/` (`plan.ts`, `index.ts`): Rutbottom Dirt Bowl 1.22 km banked circuit (bank values in `raceTrack/defs`, tyre stacks on banked corners `plan.ts:191-194`); `raceTrack/rutbottom.test.ts`, `rutbottomAir.test.ts`; `dirt-bike` Knobbly Dirt-Mower (dealer 650). Also the Capwood Run rally. E14.
- VC: "rather bumpy" surface roughness not confirmed from code. Deferred: glaze for the Knobbly.

## L57 acorn shells on the ground when firing - met
- `casings.ts` ejects an `acorn-shell` prefab casing per shot (pooled, fades); `casings.test.ts`; prefab in `gta-fleet.ts`. Local only (not online). E02 1-5.

## L58 homes and workplaces for characters, pickups and drop-offs - met
- `homes/data.ts` `homeOf` / `workOf` table (every character has a home; some `hidden`, `acknowledged: false`), `homes/outerHomes.ts`, `townHomes.ts`, `saucerCourt.ts`, `interiors.ts`, `visits.ts`; test `homes/homes.test.ts` ("every character has a home and a workplace"). Objective kinds `passenger` and `inspect` used by story rows (`quests/story/07-even-estates.ts`, `22-off-air.ts`, `26-the-knot-hole.ts`). E04, E10, E20, FX08.
- Deferred (tracker E10): home-08..12 in area sites rely on each area calling `registerHome`. 7 homes built, 2 walk-in. Count of walk-in homes is smaller than "all characters" implies, which is intended ("some may never be acknowledged").

## L59 public basketball court - met
- `court/build.ts` (Drainpipe Court: asphalt, chalk lines, hoops, scoreboard, bench), `court/render.ts`, `view.ts`; `court/build.test.ts`, `render.test.ts`. E19. Landscape phone buttons may overlap (tracker; VC).

## L60 play basketball using GBA GJAM mechanics - met
- `court/game.ts` runs GJAM's `JamSimulation` 2v2 via the new shared package `packages/jam` (`@lawn/jam`, GJAM golden unchanged); `court/shootaround.ts`; tests `court/game.test.ts`, `shootaround.test.ts`, `runtime.test.ts`.

## L61 public skate park - met
- `skate/park.ts`, `build.ts` (the Gutter Bowls: half-pipe, bowl, street); `skate/park.test.ts`, `build.test.ts`. E19.

## L62 skateboarding, board tie-in - met
- `skate/board.ts` (ollie, vert, grinds, bails; uses winter slide rider), `skate/score.ts` over `packages/trickboard` (`@lawn/trickboard`, Aether Board tie-in); `skateboard` vehicle kind; 4 skate lines (`skate/lines.ts`); tests `board.test.ts`, `score.test.ts`, `lines.test.ts`. Local only online.

## L63 more variation in high-usage animations - met
- `anim/variants.ts` (15 variants), `anim/persona.ts`, `anim/playerIdle.ts`, `npcs.ts` pickers; tests `anim/variety.test.ts` ("at least three different styles over ids 0..199", flee/startle/cheer lists), `animStride.test.ts`. E09 10/11. Deferred: mount, aim and jump variants (`mount.ts`, gnome package). Partly in the sense that the player-side mount/aim/jump animations were not varied.

---

## Summary table

| Item | Status |
|---|---|
| L01 | met (VC feel) |
| L02 | met |
| L03 | met (caveat: proven by sim/fuzz) |
| L04 | met |
| L05 | met |
| L06 | met |
| L07 | met |
| L08 | met |
| L09 | met |
| L10 | met (VC) |
| L11 | met |
| L12 | met |
| L13 | met |
| L14 | met |
| L15 | met |
| L16 | met |
| L17 | met |
| L18 | met (VC) |
| L19 | met |
| L20 | met |
| L21 | met |
| L22 | met |
| L23 | met (VC) |
| L24 | met |
| L25 | met |
| L26 | partly (no 3D bonus) |
| L27 | met (VC) |
| L28 | met |
| L29 | met |
| L30 | met |
| L31 | met (VC listen) |
| L32 | met |
| L33 | met |
| L34 | met |
| L35 | met |
| L36 | met |
| L37 | met |
| L38 | met |
| L39 | met |
| L40 | met |
| L41 | met |
| L42 | met |
| L43 | met |
| L44 | met |
| L45 | met (editorial) |
| L46 | met (VC listen) |
| L47 | partly (VC: text-speed sync, more on screen) |
| L48 | met |
| L49 | met |
| L50 | met |
| L51 | met |
| L52 | met (VC) |
| L53 | met (caveat) |
| L54 | met (VC) |
| L55 | met (VC) |
| L56 | met (VC bumpiness) |
| L57 | met |
| L58 | met |
| L59 | met |
| L60 | met |
| L61 | met |
| L62 | met |
| L63 | met (mount/aim/jump variants deferred) |
