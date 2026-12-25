# Requirements audit, part B: source items L64 to L126

Read-only audit of `games/gnome-theft-auto` on `gta-next`: code and tests read, nothing run, no browser. Item text is verbatim from `docs/roadmaps/gta-batch-3.md`. "Needs visual check" marks claims no test can settle. Decisions: `docs/roadmaps/gta-batch-3/review/decisions.md`; epic results: `E*` and `review/fix/`. No `review/shots/` folder exists, so no screenshot is cited.

## L64
> start exploring the sonic deisgn some more. build sound design bible. start adding more sound content.
- **met**. Evidence: `docs/design/gnome-theft-auto/sound-design.md` (320 lines) is the bible. New content: `src/sound/recipes/`, `sound/ids.ts`, `golf/sounds.ts`, `workplaces/sounds*.ts`, `living/sounds.recipes.ts`, `birding/sounds.ts`, cutscene beds and foley.
- Missing or caveat: Rain sound deferred (E06 note). Nothing was listened to in a browser (E09 note).. Covered by: E09 (`E09/roadmap.md`).
## L65
> add option to disable bird sounds in additon to disabling bird sound icon.
- **met**. Evidence: `src/birdPrefs.ts`: two Options rows via `registerOption` (`gta.birdAlerts` = call arrow and chime, `gta.birdSounds` = flock calls, flush whoosh, birdsong beds); `sound/ambience.ts` skips `BIRD_AMBIENCE_IDS`. Test `birdPrefs.test.ts`.
- Missing or caveat: none found. Covered by: E07 `02-bird-toggles.md`.
## L66
> add quests to introduce player to birding, hunting, fihsing
- **met**. Evidence: Newcomers' Card quests `nc-bent-pin` (fishing), `nc-sky-spotting` and `nc-reedwatch` (birding), `nc-tuft-and-tally` (hunting): `side-quest-schedule.md` lines 134-154, `quests/commsNewcomers.ts`, `quests/newcomerQuests.ts`; teacher intro cards in `src/hobbyIntros.ts` (+ test).
- Missing or caveat: none found. Covered by: E18, E20.
## L67
> rework the side quests available to player so that they aren't overwhelemd. unlock some as game progresses and other characters make sense to appear
- **met** (needs visual check). Evidence: `quests/pacing.ts` (offer caps 3/4/6 by act, offer window, Later shelf), `quests/unlocks.ts` (each side quest tied to a story row), journal Active/Open/Later/Done.
- Missing or caveat: Journal tabs not seen at 390x844 in a real browser.. Covered by: E18 (`E18/contracts.md`), `side-quest-schedule.md`.
## L68
> when completing a series of quests, make some change in the world so the player can feel the world devloping
- **met** (needs visual check). Evidence: `src/worldChanges/` (`defs.ts`, `rows/`, `runtime.ts`, `worldChanges.test.ts`): W01-W18 wired in E18, E20-E22. D1 and GR2 in `decisions.md` (lines 14-60) set before/after states; `quests/foundersGreenNames.test.ts` greps before-beat text.
- Missing or caveat: Wader's Rest side of the mown scar not built (E21 note). Visual change of each world change not eyeballed.. Covered by: E18, `design/gnome-theft-auto/world-changes.md`.
## L69
> add the ability to buy a farm and start growing produce/farming/whatever as a way to make money. player can farm and sell stuff or just straightu p grow an oak tree and get acorns (though it takes awhile)
- **met**. Evidence: `src/farm/` (`state.ts`, `runtime.ts`, `farmApp.ts`, tests): Windfall Croft bought on a loan, crops radish/carrot/cabbage/pumpkin and `oak` (acorns), stall, offline growth capped at 2 h.
- Missing or caveat: none found. Covered by: E16.
## L70
> remember where player is when logging in/out
- **met**. Evidence: `src/positionSave.ts` (`gta-position-v1`, mirrored by `cloudSave.ts:132`), written every 5 s and on pagehide/hidden (`app.ts:3168-3183`), restored on foot except dev start or room join. Tests `positionSave.test.ts`, `saveIO.test.ts`.
- Missing or caveat: none found. Covered by: E07 `04-position-save.md`.
## L71
> make the world events slightly less frequent
- **met**. Evidence: `worldEvents.ts:23` `EVENT_INTERVAL = 160` s; street events 45-90 s (E06 note). Test `worldEvents.test.ts`.
- Missing or caveat: none found. Covered by: E06.
## L72
> add like little random hunter shacks and tents and other stuff to the more sparse parts of the map so they are less sparse.
- **met** (needs visual check). Evidence: `src/country/camps.ts` + `campsBuild.ts` (26 `CAMPS`; `camps.test.ts`, `westCountry.test.ts`); E31 hamlets `living/hamlet*.ts`, `living/roadside.ts`, `living/highTarn.ts`.
- Missing or caveat: No camps in the Fells or Mossy Wood (E16 note). Whether sparse areas now read full is a visual call.. Covered by: E16, E31.
## L73
> I really like the intent and angles with the directed shots, but review them and add a bit more variation. I like what we are expressing, but want a bit more variety.
- **met** (needs visual check). Evidence: `src/cutscene/direct.ts` shot-variety helpers, `cutscene/pacing.ts` report (`npm run cutscene-report`, `pacing.test.ts`, 0 faults per E09), bible `direction/bible.md`, 263 notes in `direction/scenes/`.
- Missing or caveat: Whether the variety reads right on screen is subjective.. Covered by: E09 `12-direct-helpers.md`, `13-shot-audit.md`; R1 GR6.
## L74
> in one of hte new areas added, make an ew runway.
- **met**. Evidence: `ROOTWELL_AIRFIELD` in `config.ts` (420 m runway, Rootwell Field), `campus/field.ts` + `field.test.ts`, `campus.test.ts:157` plane spots, spawned at `app.ts:1042`; site `runway-2` in `sites.ts`.
- Missing or caveat: Aircraft storage is still desert-only (E13 note).. Covered by: E13.
## L75
> allow landing on top of buildings in helicopter and letting me run around.
- **partly** (needs visual check). Evidence: `interiors/rooftopsBuild.ts` (walkable roofs with parapet colliders, helipads), `towers/crowns.ts`, `craft/aircraft.ts floorUnder` counts roofs, `craft/exitGuard.ts` lets the gnome out over a roof.
- Missing or caveat: E05 note: "live copter landing not yet flown". No test or shot of a copter touching down on a roof and the gnome walking off.. Covered by: E05 (`E05/screenshot-pass.md`), HB1.
## L76
> add first person mode
- **met**. Evidence: `keys.ts:68` `firstPerson: 'F5'`; `camera.ts`; `ui/actions.ts:87` action with a touch route in the More menu; `gnomlet/registry.ts:59`; `viewPrefs.ts`; `cameraCorner.test.ts` runs the mode.
- Missing or caveat: none found. Covered by: E02 (`chase.setFirstPerson`).
## L77
> fix camera sometimes jumping and turning randomly. I think due to when I turn my camera near close objects or edges/corners
- **met** (needs visual check). Evidence: `src/cameraCorner.test.ts` sweeps the camera round a box corner in every mode; `camera.portrait.test.ts`, `camera.size.test.ts`, `camera.slope.test.ts`; FX04 vehicle-size framing.
- Missing or caveat: A feel bug, not checked by eye.. Covered by: E02, FX02 `FX02-interiors-and-cameras.md`, FX04.
## L78
> allow me to crack gnomes who are driving
- **met**. Evidence: `traffic.crackDriver` (`traffic.ts:1198`); a head shot at an NPC driver calls it (`app.ts:1815-1822`), spawns a fleeing gnome, increments `gta-driver-down`. Tests `traffic.test.ts:413-420`.
- Missing or caveat: none found. Covered by: E02.
## L79
> the parade float quest foot float is not on orange marker. the whole quest seems bugged.
- **met**. Evidence: Cause in `E03/roadmap.md` line 61: float not `questOwned` and spawned 2.5 m off the staged mark. Fix in `quests/objectivesDrive.ts` (`questOwned` at lines 151, 239, 279, 495). Tests `quests/sceneHandover.test.ts`, `handling.test.ts`.
- Missing or caveat: `ch1-founders-boot` not replayed in a browser by this audit.. Covered by: E03 `E03/epic-2/2-1-scene-vehicles-to-objectives.md`.
## L80
> golden acorn near spawn near hospital is not accessible
- **met**. Evidence: `acorn-city-2` moved out of the hospital collider (`E03/roadmap.md` line 62). Test `easterEggs.reach.test.ts`.
- Missing or caveat: none found. Covered by: E03 `E03/epic-1/1-7-golden-acorn.md`.
## L81
> add a rally race track that goes up and down mountain through toadstool stuff and also has some water crossing parts (but also special water that cannot fully wtaerlog car).
- **met**. Evidence: Capwood Run 2.73 km rally (`raceTrack/defs/`, `src/capwood/`, `dirtCountry/`), ~140 toadstools, fords capped by `WATERLOG.fordCap` 0.3 (`waterlog.ts`, `waterlog.test.ts`); `quests/dirtRaces.ts`.
- Missing or caveat: Shorter than the 3-4 km planned (E14 note); the item gives no length.. Covered by: E14.
## L82
> add wind turbines somewhere
- **met**. Evidence: `src/campus/windFarm.ts`: Pinwheel Ridge, ten giant garden pinwheels as the wind farm, control hut, substation, `turbine-whoosh` sound; site `wind-farm`.
- Missing or caveat: They are pinwheels by lore design; vanes boxy up close (E13 note).. Covered by: E13.
## L83
> in general, make it so quests explore the world some and not just the main city.
- **met**. Evidence: Main rows span regions (`quests/stages/story/s41-pinwheel-ridge.ts`, `s22-off-air.ts`, `s07-even-estates.ts`), side quests in `coastQuests.ts`, `countryQuests.ts`, `golfQuests.ts`, `winterQuests.ts`, `loamdeepQuests.ts`; map markers `quests/storyMarks.ts`.
- Missing or caveat: none found. Covered by: E04 bible, E11-E17, E20-E22.
## L84
> add more quests to the main questline. I think we need some more character development. write out the docs, write out the direction, the characters, then start developing. I'm looking for 70 main quests, with a few extended quests at pivotal moments.
- **met**. Evidence: `quests/storyRows.ts` maps 70 rows (`ch5-even-cut` = 70); one file per row in `quests/story/`; extended rows #15, #35, #46, #52, #64, #70. Docs: `design/gnome-theft-auto/story.md`, `story-outline.md`, `characters.md`, `direction/bible.md`, `E04/spine.md`.
- Missing or caveat: R1 editors G10-G12 reviewed voice; FX22-FX24 landed.. Covered by: E04, E20, E21, E22.
## L85
> add a golf course. should have a club house interior. player can actually play golf using improted mechanics from gnome golf. will need a lot of new land space. add by breaking through a fence into someone elses yard. with big hedges and tall grass and large plants that line the course. still letp layer drive through it. add some quests and make owenr and pro and groundskeeper fun people with interesting stuff going on.
- **met** (needs visual check). Evidence: `src/golf/` (`course.ts`, `clubhouse.ts`, `round.ts`, `runtime.ts`, tests), shared `@lawn/golf`, Kicked Board fence break, hedge arches to drive through, `quests/golfQuests.ts` (Peony, Basil, Thrift), 6 achievements. HB2 fixed play (see L124).
- Missing or caveat: Hedge and tall-grass look and drive-through feel need a look. Hedges ~2.8 m thick (E15 note).. Covered by: E15, E32, HB2.
## L86
> take another pass writing out menial lore for the new extended world.
- **met**. Evidence: E22 lore pass (~110 entries added, ~90 corrected, R-234..R-236); rulings later up to R-281. Check is `npm run lore`.
- Missing or caveat: `npm run lore` not run in this read-only audit.. Covered by: E04, E22, R1 GR1.
## L87
> loading takes a while. figure out a way to show a loaidng screen with some fun faccts and little concept-art like menu pages.
- **met** (needs visual check). Evidence: `src/loading/loader.ts`, `facts.ts` (48 facts), `pages.ts` (9 pages), `loader.test.ts`; HB1 made the world build in steps (`buildWorldAsync`, `loadingBreath`).
- Missing or caveat: Postcard art not seen. Slow steps remain (Pardonlin ~3.9 s in software GL).. Covered by: E07 `05-loading-screen.md`, HB1.
## L88
> profiler always attempts to route user to port :8080 which doesn't work (i think is internal pod port but not exteranl)
- **met**. Evidence: `deploy/nginx.conf:16` `absolute_redirect off;`; profiler kept reachable (`decisions.md` line 660).
- Missing or caveat: Takes effect on the next deploy; no live check.. Covered by: E03 (L88 row of `E03/roadmap.md`).
## L89
> TALKING HEAD chat pop ups on mobile take up most of the screen
- **met** (needs visual check). Evidence: `briefing/briefing.ts` lines 93-131: portrait phone `max-height:28vh`, landscape `40vh`, width cap, safe-area insets.
- Missing or caveat: Not seen at 390x844 and 844x390 by this audit.. Covered by: E07 `06-comms-mobile.md`, FX19, R2-FX03.
## L90
> add repair option to pay and glaze
- **met**. Evidence: `src/glazePanelRepair.ts` (Repair tab, `repairQuote`, `repairVehicle`), registered in `glazePanels.ts`, also at the Wingwright's Slipway. Test `glazePanelRepair.test.ts`.
- Missing or caveat: none found. Covered by: E08.
## L91
> make civilian cars ocassionaly have a mod or two.
- **met**. Evidence: `src/civilianMods.ts` (about 1 in 7 traffic cars, 1-2 cosmetic mods, seeded by vehicle id); `civilianMods.test.ts`.
- Missing or caveat: none found. Covered by: E02.
## L92
> take out 3 of the blocks in the main square and make a contiguous park. then make one mega 2x1 with a tunnel underneath somewhere else.
- **met** (needs visual check). Evidence: Park: Founders' Green (`sites.ts:23`, `court/`, `skate/`, `quests/foundersGreenNames.test.ts`). Mega block: the Double Pot (`city/megaBlock.ts`, `city/potsRoad.test.ts`, site `double-pot` over x = 120, `interiors/showcase/doublePot.ts`). D1: before #15 the park reads as a squat.
- Missing or caveat: Park and tunnel not seen in a browser.. Covered by: E01, E19, FX07 `FX07-turfton-landmarks-green-estates.md`.
## L93
> (added later) also, fix the npc driving. its pretty shite. they turn like its arcade mode still but we have been liking the casual mode a lot. but they should be able ot drive on all ideally.
- **met**. Evidence: `src/npcChassis.ts` (NPC cars on the Casual sim chassis whatever mode the player picks); `traffic.corners.test.ts` pins overshoot (HB3: 23.7-35.9 m down to 1.5-1.8 m, same on every preset). `decisions.md` ~line 992 keeps Casual.
- Missing or caveat: HB3 left race rivals on old steering and police aiming straight at the player.. Covered by: E02, HB3 `review/fix/HB3/result.md`.
## L94
> (added later) i am unable to click the optisno on the tab menu, add a phone/tab menu redeisgn where we introduce a gnomlet that is a tablet with apps that give the different optiosn serviced by the phone and tab menu today. this will be more real gta like and is a good way of solving the problem. also include one fun app that is just gnomey bird.
- **met**. Evidence: `src/gnomlet/` (`gnomlet.ts`, `registry.ts` `registerGnomletApp`, 14 call sites), `gnomlet/apps/gnomeyBird.ts` + `gnomeyBirdSim.ts`; Tab/View/P open it; Options/More tap bug fixed. D-ruling `decisions.md` 618-624.
- Missing or caveat: No real touch device (E07 note).. Covered by: E07 `07-gnomey-bird.md`, FX20, R2-FX03.
## L95
> (added in session 2) I want the story to have more environmental elements. make new vehicles for cutscenes new buildginsn ew people special scripted stuff. I want players to feel connected to he world as they pay through it.
- **partly**. Evidence: `quests/stages/` set per region, `stageSets.ts`, cutscene vehicles (`oddRides.ts`, `euroRides.ts`, Boot Float), 28 cast intro cards, FX05 quest-scoped stage sets.
- Missing or caveat: E20-E22 gaps: Tattler building missing, Vesper has no bare-headed model, nobody can stand on the moving Combine in scenes, scenes cannot play inside interiors, several beats cut to dialogue only (lodge save, Ragwort's shop, student badge, dirt-bike keep, waiter outfit).. Covered by: E04, E20-E22, FX05, FX22-FX24.
## L96
> mobile players cannot enter building. the enter button isn't available but the popup is present
- **met**. Evidence: `src/ui/enterLabel.ts` + `enterLabel.test.ts`: touch label chain matches `app.ts` `inp.enterExit` priority (hunt, bird, fish, job, town, portal, interactable).
- Missing or caveat: No real device.. Covered by: E03 (Mobile enter row).
## L97
> traffic algorithm seems busted on skyway vs the lower level
- **met** (needs visual check). Evidence: `npcChassis.ts:98-107 keepOnDeck`, placement cast from 1.5 m (E03 note), `highways/deck.ts pushOutOfDecks`; `traffic.corners.test.ts` has a Skyway case.
- Missing or caveat: Mixed deck and street traffic not watched in a browser.. Covered by: E03, HB3.
## L98
> resolve merge conflcits in the pr too (done by the orchestrator)
- **met**. Evidence: Process item. No conflict markers in `games/gnome-theft-auto/src` or the batch docs. PR #372 merged; follow-up PR #404 on `gta-batch-3b`.
- Missing or caveat: PR #404 mergeability not queried (read-only, no network).. Covered by: Orchestrator.
## L99
> add anotehr world expansion too, push into another yard. make it a whole kit and deal and just keep designing it out. The world should feel alive, the player should have the experience to visit a lot of areas. include a nature preserve too somewhere. continuing pushign existing environments out. may need to reslot a bit but yeah just keep it going non-stop. i think that the next yard should have a more european style city with closer buildings and ambling paths and make them a bit stereotypical in the satirical way we are already doing. kind of a parondonlin type of deal. it's a lot moree scope but i think the world will be better for it. adapt whatever we have planned to accomodate this. be ambitious and make sure to spend a lot of time detailing and environmentally story telling (add success criteira for that as part of AC for that task). more birds and animals too. more veicles as well. especially if we can start adopting european type vehicles. this will require another new set of prefabs, so make sure to build those. eorpean platns and backyard styling too. and include a new radio station for them that is just classical music or something. add trafic directing hats and roundabouts too
- **partly** (needs visual check). Evidence: Pardonlin (`src/pardonlin/`, `outskirts/`, 51 `euro-*` prefabs in `eurokit/`, Radio Adagio), the Unmown preserve (`src/unmown/`, ranger station, Reedmere), worldHalf 1800, roundabouts, `living/` hamlets, existing edges pushed out.
- Missing or caveat: `decisions.md` 278-289: shipped Pardonlin was a wide grid with lawn gaps, not "closer buildings and ambling paths"; D9 ruled lanes, pavements, backyards. FX09/FX10 landed; R2-FX04 (backyards, edges) and R2-FX05 (region dressing) not run yet. Left Bank 848 buildings unchecked on low-end phones.. Covered by: E28-E31, FX09, FX10, R2-FX04 (planned).
## L100
> the boot on the drive the boot parade float into the ampitheater is still missing. restart step makes it show up though
- **met**. Evidence: Same root cause as L79: `questOwned` float no longer cleaned up by `traffic.ts`, spawn on the staged mark (`objectivesDrive.ts`); `quests/sceneHandover.test.ts`.
- Missing or caveat: Not replayed in a browser.. Covered by: E03 epic-2, E23.
## L101
> if i fail a step stuff despawns. I think we need a way to pin certain vehicle to not depsawn during quests. or way to recover it or reset progress to last checkpoint in quest. just so I don't ahve to manually clcik restart step
- **met**. Evidence: `questOwned` pins; checkpoint on step start and `retryActive` restarts at it after 1.5 s (`quests/quests.retry.test.ts:43-66`); `quests/ensureRide.ts` + test.
- Missing or caveat: none found. Covered by: E23.
## L102
> do some fuzzing or add fuzzing tool for quests. so that we test out what happens if vehicle is destroyed, or player teleports away, or things like that so we can handle edge cases either through the framework or via one-off fixes in code.
- **met**. Evidence: `npm run quest-fuzz` (`package.json:17`, `tools/quest-fuzz.mjs`, `design/gnome-theft-auto/quest-fuzz.md`, `src/questSim/`): 10 disruptions, 0 open bugs on seeds 1-2.
- Missing or caveat: E22 saw 1/24 fuzz runs where Granny does not board in #68 after the car is destroyed. Sim 57/58 (`nc-party` needs relay).. Covered by: E23.
## L103
> audit and make sure that hat can sometimes be disabled on quests that require a lot of shooting as fighting the hat right now is effectively impossible. either that or rebalacne the hat if you think thati s better game design. they currently teleport in really quick and player has no visual aid to see how to lose levels.
- **met** (needs visual check). Evidence: `quests/hoaPolicy.ts` (`SHOOTOUT_KINDS`, cap 1 hat, `QuestDef.hoa` override; `quests.ts:622` `setCap`), `police.rebalance.test.ts` (delayed arrival, LOS cooling), evade meter and search circle (`hud.evade.test.ts`, `evadeLabel`).
- Missing or caveat: Evade meter not checked at 390x844 (E23 note).. Covered by: E23.
## L104
> one thing I have to say is that the game is pretty fun already. So don't lose all its charm but grow it and improve it where growing pains appear. (standing decision for every epic)
- **met**. Evidence: Standing decision: `decisions.md` opening, GR10 keep list (sign voice, Casual handling, Gnomey Bird, Radio Adagio, Spine Cut). Rewrites add a clause, not replace a scene.
- Missing or caveat: Not code-testable; reviewers must keep applying it.. Covered by: R1 decisions.
## L105
> also add main character intros at appropriate timings. so players know who they are and what they are doing. keep it fairly short but enough to intro them
- **met**. Evidence: `cutscene/castIntros.ts` (28 cast), `cutscene/introCard.ts` (`showCharacterIntro`, `{ do: 'intro', who }`), placed in E20-E22 scenes at first appearances.
- Missing or caveat: Intro card covered the top HUD on 390 px portrait outside cutscenes (E09 open note); R2-FX03/R2-FX08 not checked for that.. Covered by: E09, E20-E22.
## L106
> make an early quest that makes it free to repair at pay and galze.
- **met**. Evidence: `sq-on-the-house` (`quests/glazeQuests.ts:28`, unlock after `first-contract`, `unlocks.ts:37`) grants perk `glaze-on-the-house` (`perks.ts:108`); `glazePanelRepair.ts:75` makes repair free with it.
- Missing or caveat: none found. Covered by: E20, E08.
## L107
> add garbage truck job
- **met** (needs visual check). Evidence: `src/workplaces/garbage/` (Bin Depot, Mags Wheelie, `bin-lorry`, lift minigame, `?binround`), shift card `workplaces/shift.ts`.
- Missing or caveat: No shift played to the end in a browser (E25 note).. Covered by: E25.
## L108
> add firefighting job
- **met** (needs visual check). Evidence: `src/workplaces/firefighter/`, `src/fire/` (`sim.test.ts`), Fire Station No. 1, Chief Pumpwell, `fire-engine`, hose, hydrants, ladder rescues, `?firecall`.
- Missing or caveat: Station house prefab has no back wall; no full shift played (E25 notes).. Covered by: E25.
## L109
> add warehouse gnomazon worker packing minigame job
- **met** (needs visual check). Evidence: `src/workplaces/gnomazon/` (FC-1 packing minigame, KPI-9, `?gnomazonshift`).
- Missing or caveat: No full shift played in a browser.. Covered by: E25.
## L110
> add comedy actor job where the entire thing is to just sit there while your character goes through something rather unfunny and gets grilled by the crowd
- **met** (needs visual check). Evidence: `src/workplaces/comedy/` (Le Petit Groan, 5 awful sets, Double Down, tomatoes).
- Missing or caveat: Crowd mostly off camera; no shift played in a browser (E24 notes).. Covered by: E24.
## L111
> add a mechanic job whre you customize a clients car
- **met**. Evidence: `src/workplaces/mechanic/` (Pay 'n' Glaze, 16 briefs, client mode, scored) using the Glaze editor (`glazeStage.ts`, `glazePanels.ts`).
- Missing or caveat: Client driving off deferred (E24 note).. Covered by: E24.
## L112
> add street races. add street race quests and modes f or players to race (as well as racing on the tracks).
- **met**. Evidence: `src/streetRace/` (5 routes, 3 meets, `meets.ts`, `raceApp.ts`, wagers, ghosts, online `tools/gta-race-e2e.mjs`), 5 `sr-*` quests vs Sable Throttlewick, track modes in `raceTrack/tracks.ts`.
- Missing or caveat: Spectating and AI in online races deferred (E26).. Covered by: E26.
## L113
> idk if covered already but make little bushes able to be ran over
- **met** (needs visual check). Evidence: E27: bushes <= 1.8 m flatten (mowable flora, `flora/kinds.ts`, `kinds.test.ts`, R-179); hedges and trees stay solid. CX1 `solidProps.ts` skips mowable plants on purpose.
- Missing or caveat: Not driven over in a browser.. Covered by: E27.
## L114
> allow player to drive over water on jumps
- **met** (needs visual check). Evidence: `src/skim.ts` (skim at >= 13 m/s on >= 0.6 m water, used by both drive models), `sandpitJump.test.ts`, `sinkSim.test.ts`, `waterlog.test.ts`.
- Missing or caveat: E27: never driven in a browser.. Covered by: E27.
## L115
> (added in session 3) add 5 more holes to the course. make it 9 hole.
- **met**. Evidence: `golf/nine.test.ts` plays all nine holes (par 34); `golf/bottomGarden.ts` holes 4-8 (Peony's Promise, The Maze, The Drip, The Potting Shed, The Rhubarb Patch).
- Missing or caveat: none found. Covered by: E32.
## L116
> Add a few different routes on the mountains and such.
- **met**. Evidence: `src/mountainRoutes/` (`defs/brimGapRoad.ts` 1.77 km, `hatband.ts` 0.49 km, `brimWalk.ts` 1.65 km, `spineCut.ts`); `*Plan.test.ts`, `rails.test.ts`, `graph.test.ts`.
- Missing or caveat: No clifftop coast road or real tunnels (E33 note).. Covered by: E33.
## L117
> once all work is done. make an spawn subagents to act as editors and review all of this and provide feedback. spawn them by group of content. then proceed with addressing feedback. if somethign cuts against hte spirit, send it to a decider agent to evaluate the pros/cons of both and hte lore and make a decision. I want this to come back really polished and clean. I want the world to feel hand crafted and that requires spending a lot of time on the details making iterative adjustments until it all feels just right. otherwise good work keep going
- **partly** (needs visual check). Evidence: R1: editor groups `review/G1`-`G12`, `review/decisions.md` (1091 lines, D1-D68, GR1-GR10), fix epics FX01-FX24, HB1-HB3, CX1, round 2 `review/round2/`, plan `fix-plan-r2.md`.
- Missing or caveat: Round 2 unfinished: R2-FX02 and R2-FX06 paused mid-run (unverified local branches); R2-FX04, FX05, FX07, FX08, FX09 not started; round 3 not run. "Hand crafted" is a visual judgement.. Covered by: `gta-batch-3.md` Next session notes.
## L118
> (added in session 4) once editorial review is done. make a final pass to make sure we met all requirements listed
- **partly**. Evidence: This audit (`review/requirements/`); tracker row R2 (`gta-batch-3.md` line 79) is still `planned`.
- Missing or caveat: The final pass only counts once R2-FX* finish; this file is a first draft of it.. Covered by: R2.
## L119
> (added after PR #372 merged) some traffic collision doesn't work. gnomes continue to regularly overshoot on turns
- **met**. Evidence: HB3: overshoot max 1.5-1.8 m on every preset (`traffic.corners.test.ts`), 4 collision pairs fixed (`traffic.collide.test.ts`).
- Missing or caveat: Race rivals still on old steering; police aim straight at the player (HB3 note).. Covered by: HB3.
## L120
> it crashes on mobile — mobile is ok on android firefox mobile but not safari iphone
- **partly**. Evidence: HB1: static batches indexed and compact (heap 1.8 GB to 0.93 GB), Wasm SIMD fallback (`wasm/simdProbe.test.ts`), crash panel (`crashReport.ts`), stepped world build, W4-25 canvas guard, W4-24 fog.
- Missing or caveat: No real iPhone run (tracker: W4-25 partial). 929 MB may still be too much for older iPhones; terrain chunks (~200 MB) and Pardonlin cells (145 MB) are the next cuts.. Covered by: HB1 `review/fix/HB1/result.md`.
## L121
> ferris wheel causes game crash
- **met**. Evidence: Cause: 0/0 = NaN speed for `spoke-gondola` into `AudioParam`. Fix `speedFraction()` in `sound/engineModel.ts`, guards in `engineVoice.ts`, `frame()` survives a throw. Test `sound/speedFraction.test.ts`; full ride run in headless Edge.
- Missing or caveat: none found. Covered by: HB1.
## L122
> the loading postcards on loading screen are not clickable
- **met**. Evidence: World build is a generator (`buildWorldAsync`, `loadingBreath` in `loading/loader.ts`); 18 of 19 taps flipped a card during the build (HB1 result).
- Missing or caveat: A tap during one slow step waits a few seconds in software GL.. Covered by: HB1.
## L123
> walking down a sloped ledge makes camera in distance seem like its shaking
- **met** (needs visual check). Evidence: `camera.ts` eased vertical follow (`FOLLOW_Y`), wanted spot lifted over ground behind; `camera.slope.test.ts` pitch wobble 5/7/3 before, 0 after.
- Missing or caveat: Not looked at by eye (HB1 note).. Covered by: HB1.
## L124
> the fairways seem to be offset wrong. they are just squares. I also see them clip through my club. my characters animation is wrong. I don't see a cursor trail for showing me where the ball will go. its hard to find my ball as well. include golf cart for driving. I also cannot tell what club I'm using and the ball is invisible. fix it all
- **met** (needs visual check). Evidence: HB2 8 of 8: `golf/fairway.ts` + test, draw-layer lift for ground, `golf/swingPose.ts` + test, flight preview dots and landing ring (`golf/view.ts`, `view.test.ts`), unlit ball with ring and beacon, HUD ball marker and minimap blip (`golf/hud.ts`), club badge, two extra carts and "Drive to ball".
- Missing or caveat: Beacon column and entering a cart were not shot. HB2 flagged the same culling bug may hit court, skate, winter views (FX18).. Covered by: HB2 `review/fix/HB2/result.md`.
## L125
> cant get out of crashed plane says too close to ground
- **met**. Evidence: `craft/exitGuard.ts` (height over the floor under the flyer; a stopped or wrecked flyer always lets the gnome out) + `exitGuard.test.ts`; landmine trigger uses `aboveGround`.
- Missing or caveat: none found. Covered by: HB1.
## L126
> I also want you to make sure that collisison and such work in all the new areas. I don't want to walk through objects. (CX1, `review/fix/CX1-collision-audit.md`)
- **met**. Evidence: CX1: `solidProps.ts` builds colliders from prop geometry; `collisionCoverage.test.ts`, `collisionWalk.test.ts` (664 things, 2,180 walks, 893 mower drives, 0 failures), `interiors/collision.test.ts` (21 interiors). Colliders 14,405 to 53,870; 0 uncovered; 639 allowed with reasons (489 trees).
- Missing or caveat: No by-eye walk-through. Perf checked on the outer route only (8-9 ms avg).. Covered by: CX1 `review/fix/CX1/result.md`.

## Table

| item | status |
|---|---|
| L64 | met |
| L65 | met |
| L66 | met |
| L67 | met, needs visual check |
| L68 | met, needs visual check |
| L69 | met |
| L70 | met |
| L71 | met |
| L72 | met, needs visual check |
| L73 | met, needs visual check |
| L74 | met |
| L75 | partly, needs visual check |
| L76 | met |
| L77 | met, needs visual check |
| L78 | met |
| L79 | met |
| L80 | met |
| L81 | met |
| L82 | met |
| L83 | met |
| L84 | met |
| L85 | met, needs visual check |
| L86 | met |
| L87 | met, needs visual check |
| L88 | met |
| L89 | met, needs visual check |
| L90 | met |
| L91 | met |
| L92 | met, needs visual check |
| L93 | met |
| L94 | met |
| L95 | partly |
| L96 | met |
| L97 | met, needs visual check |
| L98 | met |
| L99 | partly, needs visual check |
| L100 | met |
| L101 | met |
| L102 | met |
| L103 | met, needs visual check |
| L104 | met |
| L105 | met |
| L106 | met |
| L107 | met, needs visual check |
| L108 | met, needs visual check |
| L109 | met, needs visual check |
| L110 | met, needs visual check |
| L111 | met |
| L112 | met |
| L113 | met, needs visual check |
| L114 | met, needs visual check |
| L115 | met |
| L116 | met |
| L117 | partly, needs visual check |
| L118 | partly |
| L119 | met |
| L120 | partly |
| L121 | met |
| L122 | met |
| L123 | met, needs visual check |
| L124 | met, needs visual check |
| L125 | met |
| L126 | met |
