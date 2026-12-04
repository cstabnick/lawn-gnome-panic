# R1 round 2: fix plan

The second fix round of the editorial review of Gnome Theft Auto batch 3. Inputs: the twelve round-2 findings files in
[`round2/`](round2/), the rulings in [`decisions.md`](decisions.md) (GR1–GR10, D1–D59, and round 2's D60–D68), and the
carried-over notes at the end of [`fix-plan.md`](fix-plan.md). Briefs: [`fix/R2-FX*.md`](fix/). Process:
[big-batch-orchestration.md](../../../process/big-batch-orchestration.md), "Editorial review" step 4. The user's words
for this round (L117): "keep this going. I want to make sure it's really polished and clean."

**9 fix epics in 4 waves. 122 items: 120 assigned to an epic (6 must, 69 should, 45 could), 2 handed to CX1.
Findings closed or deferred by a ruling, and sound items that cannot be checked headless, are listed at the end of
"Every item"; nothing is unplaced.**

An *item* is one thing to fix: a round-1 finding the round-2 editor marked **partly**, **open** or **regressed**; a
round-2 finding (`G<n> N<k>`; G1 numbers its new findings 1–8, written here as G1 N1–N8); a round-2 ruling (D60–D68);
or a carried-over note from `fix-plan.md`. Where one fix closes several of them (for example G4 N2 also closes G5#3), they
are one item and the row names all of them.

## How the cut works

- **Shared foundations first, done once (GR8).** Wave 1 lands the three things several regions need: soft ground-paint
  edges in the terrain material (R2-FX01, which also paints the north's scoured crest, the coast strand and the west's
  unmown ground), soft round points and the water and weather finish (R2-FX02), and the phone driving camera, the drive
  cluster layout and the HUD, map and Gnomlet (R2-FX03, the only owner of `hud.ts` this round).
- **Then the places** (wave 2): Pardonlin (R2-FX04), the other regions' dressing and night (R2-FX05), and vehicles,
  jobs and racing (R2-FX06).
- **Then the coast and the story** (wave 3). The coast waits for CX1, which owns the Spokewheel platform (G3 N1);
  D61 then yaws the fixed stand once. The story epic runs with it.
- **Hygiene last** (wave 4), because its "Tuesday" audit and its renames touch strings in files the other epics own.
- **Collision is excluded.** CX1 (the collision audit) is running now. Walking or driving through things, colliders,
  footprints and standing inside platforms are its work; the two such items are listed under "Handed to CX1". Every
  epic rebases on CX1 once it merges and must keep its coverage test and walk probe green.
- **File ownership.** Each brief lists the files it may edit. No two epics in one wave own the same file. Hot files
  (`config.ts`, `app.ts`, the prefab catalog index, `rulings.md`, `AGENT_INDEX.md`) take small additive edits only.
  `hud.ts` is R2-FX03's alone; `assembly/kernel.ts` (the Wasm paint mirror) is R2-FX01's alone.
- **Load.** At most ~25 items per epic, sized for one Opus lead and haiku-worker issues (nits bundled). Musts first.
- **GR9** applies to all: no new systems, no new online modes, density passes within +15% phone frame time
  (`node tools/gta-perf.mjs --cpu 4` at 390x844, before and after, at the densest spot).

## Fix epics

| Epic | Name | Wave | Depends on | Owns (main file areas) | Items | Musts | Decisions |
|---|---|---|---|---|---|---|---|
| [R2-FX01](fix/R2-FX01-ground-paint-soft-edges.md) | Ground paint: soft edges, the scoured crest, the strand and the unmown west (foundation) | 1 | — | terrainMesh.ts, textures.ts (ground), terrainPaint.ts, assembly/kernel.ts; landforms/northHighlands.ts, theUnmown.ts paint; mountainRoutes high tarn shore; raceTrack/trackMesh.ts; coast/dunes.ts + south-shore dune stamps; campus/windFarm.ts tufts | 11 | 2 | D12, D16, D58, D68 |
| [R2-FX02](fix/R2-FX02-points-water-weather-skyline.md) | Shared render: soft points, sea, foam, wake, ford, weather sky and the far skyline | 1 | — | weather/**, atmosphere.ts; wake.ts; waterMesh.ts, `WATER`; cull.ts / skyline materials; pardonlin/nightGlow.ts; capwood/forest.ts spores, golf/life.ts spray; capwood/run.ts ford | 9 | 0 | D58 |
| [R2-FX03](fix/R2-FX03-phone-camera-hud-map-gnomlet.md) | Phone driving camera, drive cluster, HUD, map, Gnomlet and UI sound | 1 | — | hud.ts (sole owner), camera.ts, input.ts (measure only), ui/**, bubbleClamp.ts, mapIcons.ts, bigMapView.ts, birding scope UI, gnomlet/**, sound/**, options.ts, winter/runtime.ts run pill, interior `floor` tag, tools/gta-touch-check.mjs | 17 | 1 | D37, D39, D40, D58 |
| [R2-FX04](fix/R2-FX04-pardonlin-backyards-edges-forecourt.md) | Pardonlin: backyards and courtyards, edges to the fronts, the Jardin canal, the Opera forecourt, the Platz at night | 2 | R2-FX01, R2-FX02 | pardonlin/** (not nightGlow.ts, not streetRace), pardonlin.level.json, `WATER.courses.thymes`, euro-* prefabs, Pardonlin lore | 12 | 0 | D9, D60, D62 |
| [R2-FX05](fix/R2-FX05-regions-dressing-and-night.md) | Regions: the Double Pot, Turfton details, the east at night, the lodge, the west's walls and fields | 2 | R2-FX01, R2-FX02 | city/megaBlock.ts, Double Pot tower dressing, interiors/showcase/doublePot.ts + flat3b.ts, districts.ts park, rampSkins.ts, underspan/build.ts, homes/townHomes.ts, saucerCourt row; campus/** (not windFarm tufts); winter/slopeLife.ts; loamdeep/moleman.ts; country/westCountry.ts, croft.ts; flock/build.ts reeds; prefabs (lodge, drystone wall, grandstand) | 22 | 0 | D16, D21 |
| [R2-FX06](fix/R2-FX06-vehicles-jobs-racing.md) | Vehicles, jobs and racing: the wager cap, the meet off the forecourt, cabs, the chef's phone view | 2 | R2-FX03 | streetRace/**, raceTrack/defs/streets.ts; workplaces/**; driveGrips.ts + vehicle prefabs; ramps.test.ts, `RAMP_LAUNCH` | 10 | 0 | D15, D27, D62, D65, D66, D67 |
| [R2-FX07](fix/R2-FX07-coast-bucket-wheel-pier.md) | The coast: the bucket, the Spokewheel turned, the pier, the Queen and the stalls | 3 | CX1, R2-FX01, R2-FX02 | coast/** (not dunes.ts), prefabs gta-coast.ts, quests/coastQuests.ts, quests/story/43 row (bells only), living/hamletDunelow.ts sign, boatTraffic.ts, coast lore | 11 | 1 | D14, D61, D63 |
| [R2-FX08](fix/R2-FX08-story-cards-faces-cam-state.md) | Story: ACT cards, faces in the side scenes, Cam's looks and the epilogue, the flight's hand-back, world state | 3 | R2-FX03, R2-FX05 | cutscene/** (scenes, director.ts, pacing test, cast.ts); quests/journal.ts; quests/story/** (not row 43); quests.ts disguise hook; questSave.ts; previously.ts; stages/turftonB.ts; radio/content.ts; worldChanges defs W14 + rows/epilogue.ts; flock/build.ts Standing Lady; tracking docs | 20 | 2 | D7, D48, D49, D53, D64, D67 |
| [R2-FX09](fix/R2-FX09-hygiene-names-tuesdays-lore.md) | Hygiene: the race-sim timeout, duplicate names, the Tuesdays, the lore's draft status | 4 | all | race sim test timeout; name strings (row 62, country/camps.ts, court/life.ts); every "Tuesday" string outside the planted ones; docs/lore/** status fields, tools/lore.mjs | 8 | 0 | D25, GR1 |

## Waves

At most three epics at once, chosen so their owned files do not overlap. A wave starts when the previous one has merged
and the batch branch builds and tests green (and, for wave 3, when CX1 has merged).

| Wave | Epics | Depends on | Why these run together |
|---|---|---|---|
| 1 | R2-FX01 Ground paint, R2-FX02 Shared render, R2-FX03 Phone camera, HUD, map, Gnomlet | — | The three shared foundations: the terrain material and paint (with the Wasm mirror), the particle/water/weather renderers, and the HUD/camera/input. Disjoint modules. |
| 2 | R2-FX04 Pardonlin, R2-FX05 Regions, R2-FX06 Vehicles, jobs and racing | wave 1 | The places, dressed on top of the soft paint edges and soft points. Pardonlin dresses the Opera forecourt's middle while R2-FX06 moves the race meet to its Boulevard edge (positions fixed in both briefs). Prefab edits sit in different catalog files. |
| 3 | R2-FX07 The coast, R2-FX08 Story | wave 2, **CX1 merged** | The coast after CX1 has fixed the Spokewheel platform (D61 yaws it once); the story after the regions it stages in. Row 43 belongs to R2-FX07; R2-FX08 owns the other rows. |
| 4 | R2-FX09 Hygiene | waves 1–3 | Cross-cutting string edits (Tuesdays, renames) and the lore status pass, after every other epic has merged, so it owns those lines alone. |

## Shared fixes and their single owner (GR8)

| Shared defect | Owner | Consumers |
|---|---|---|
| Ground paint drawn in hard 2 m cells (staircase edges, binary frost band) | R2-FX01 (blend in the ground shader + Wasm mirror parity) | every region; R2-FX04 (Left Bank rectangle), R2-FX05 (west fields), R2-FX07 (strand) |
| Untextured square `PointsMaterial` outside the weather | R2-FX02 (`softPointsMaterial` exported from `weather/render.ts`) | Capwood spores, Hedgeworth sprinklers, any later point cloud |
| Portrait drive framing and the taller drive cluster (#400 pedals) | R2-FX03 | every vehicle; R2-FX06 (chef camera uses the same safe-area numbers) |
| Speech bubbles under the toast column | R2-FX03 (`bubbleClamp.ts`) | every region with bubbles |
| Floor surface for footsteps (`floor` tag per interior; paved ground) | R2-FX03 | interiors added later |
| One look per Cam per beat (preset, vest, epilogue prop) | R2-FX08 | worldChanges epilogue |
| "Tuesday" allow-list test (D25) | R2-FX09 | every writer after it |

## Every item

Priority: the decision's priority where one applies; otherwise blocker → must, polish → should, nit → could. A few
polish items are raised to must because they are shared foundations or the editor's top item (reason given in the
brief). "Split" means two epics each do one named part.

| Item | Status / sev / type | Title | Epic | Priority | Decision |
|---|---|---|---|---|---|
| G1#10 + G1 N1 | partly; polish (high) / craft | The Double Pot's outer streets are blank 9 m pot walls, with shop awnings over nothing | R2-FX05 | should | D8 |
| G1 N2 | polish / craft | The Thorne Helipad sits at the bottom of a slot between two pot walls | R2-FX05 | should | — |
| G1#16 + G1 N4 | partly; polish / craft | The park ramp still reads as dirt, not timber and turf | R2-FX05 | should | D21 |
| G1#18 | partly / craft | The W09 hammock reads as a red table | R2-FX05 | should | — |
| G1 N3 | nit / craft | Gnorwin Clayfoot Park's flower beds are flat pink mats | R2-FX05 | could | — |
| G1 N5 | nit / craft | The Underspan's oil stains read as holes | R2-FX05 | could | — |
| G1 N6 | nit / craft | The kerb painter reads as a fallen gnome | R2-FX05 | could | — |
| G1 N7 | nit / craft | Portrait interiors spend the top third on a flat ceiling | R2-FX03 | could | — |
| G1 N8 | nit / craft | The Double Pot tunnel's lamps do not light the road | R2-FX05 | could | — |
| G1#4 (nit left) | resolved, nit / craft | Flat 3B's sticky note sits under the HUD buttons on entry | R2-FX05 | could | — |
| G1#5 (carried) | resolved, could / craft | Skyway column posters (FX01 carried) | R2-FX05 | could | — |
| G2#2 + D60 + G2 N2 | partly; polish / spirit; nit | Lawn block interiors become courtyards and backyards; the two-tone rectangle goes | R2-FX04 | should (N2 could, done with it) | D60 |
| G2 N1 | polish / craft | Lawn margins between paving and fronts (Bean Tower, Platz, Groan alley, quays, Wicket, lane mouths) | R2-FX04 | should | D9 |
| G2#3 | partly / spirit | The Platz's west half and the spawn view are bare | R2-FX04 | should | D9 |
| G2#4 + G2#9 + D62 | partly | The Thymes in the Jardin: a formal canal; the Jardin from the river side | R2-FX04 | should | D62 |
| G2#8 | partly / craft | Basin Quay: the plank fence ends both axes; lawn either side of the allée | R2-FX04 | should | — |
| G2#19 | partly / craft | The Grand Platz is the darkest place in town at night | R2-FX04 | should | — |
| G2#25 | partly / craft | Phone perf of the densest districts (triangles +40–135%) | R2-FX04 | should | D9, GR9 |
| G2 N6 + D62 | polish / craft | The Opera forecourt is paved but bare: dress it | R2-FX04 | should | D62 |
| G2 N4 + D62 | polish / spirit | The race meet's board and regulars stand on the Opera forecourt | R2-FX06 | should | D62 |
| G2 N3 | nit / craft | The folly is still described as a post booth | R2-FX04 | could | GR1 |
| G2#21 (nit left) | resolved, nit | The Place du Pot plaque cannot be read from the road | R2-FX04 | could | — |
| G2#14 (carried) | resolved, could | New Pardonlin kit pieces (FX10 carried) | R2-FX04 | could | D11 |
| G2#22 (unframed) | resolved in code | The Grand Wicket's welcome board, stamp and kepi were never framed in a shot | R2-FX04 | could | D11 |
| G2 N5 | polish / craft | On the phone, toasts cover the speech bubble | R2-FX03 | should | D58 |
| G2 N7 | nit / craft | Night window glow reads as paper cut-outs up close | R2-FX02 | could | — |
| G1/G2 cross note (G9#26) | regressed (seen in G1, G2) / craft | Rain streaks and "Overcast" toasts under a clear blue sky at the default start | R2-FX02 | should | — |
| G2 cross note | polish / craft | "A contract is waiting at Pip Potsworth." sits at the top of every shot | R2-FX03 | could | — |
| G3#5 + D63 | partly / spirit | The Saltbucket bucket: galvanised wall, rolled lip, road cut, lugs, spade blade | R2-FX07 | **must** | D63, D14 |
| G3 N10 + D61 | polish / spirit | Yaw the Spokewheel about 45° (after CX1's platform fix) | R2-FX07 | should | D61 |
| G3#8 | partly / craft | Long Spoon Pier still reads as a walkway, not a spoon | R2-FX07 | should | — |
| G3#9 | partly / craft | The Bathtub Queen's sails edge-on, flat red hull | R2-FX07 | should | — |
| G3#10 + G3 N4 | partly; polish / craft | Big beige "sandbar" patches on the sea out on the water | R2-FX02 | should | — |
| G3#11 | partly / craft | The shore foam is an even grey band by day | R2-FX02 | should | — |
| G3#17 (b) | partly / craft | m43's three bells are not wired | R2-FX07 | should | — |
| G3#17 (a) | partly / craft | The set-down puts the rider inside the platform slab | **CX1** | must | — |
| G3#27 | partly / spirit | The Saltbucket Dash ends 36 m short of the deck | R2-FX06 | should | D15 |
| G3#31 | partly / craft | The pier tour's patrol never appears | R2-FX07 | could | — |
| G3 N1 | **blocker** / craft | The Spokewheel platform is a solid 0.72 m slab people stand inside | **CX1** | must | D58 |
| G3 N2 | polish / craft | Outside the town the beach backs onto lawn along a ruler-straight seam | R2-FX01 | should | D14 |
| G3 N3 | polish / craft | The ski and tube wake is a trail of hard-edged squares | R2-FX02 | should | — |
| G3 N5 | nit / craft | The Saltcut's green water meets the sea in a hard seam | R2-FX02 | could | — |
| G3 N6 | nit / craft | Stall keepers stand beside their booths | R2-FX07 | could | — |
| G3 N7 | nit / craft | At night the stalls and the pier handle are dark | R2-FX07 | could | — |
| G3 N8 | nit / craft | Winkle ×2 and Pennant on one beach | R2-FX07 | could | — |
| G3 N9 | nit / craft | The treasure outro still says "under" the bed | R2-FX07 | could | — |
| G3 N11 | nit / craft | Dunelow has two deckchair hire signs | R2-FX07 | could | — |
| G4 N2 + G5#3 + G6#11 rest | polish / craft; partly | Paint edges are 2 m staircases everywhere (frost band, tarn shore, fills, Anthill, Pinwheel flank) | R2-FX01 | **must** (GR8 foundation) | D12, D58 |
| G4#27 | partly / craft | The Brim Gap fills' snow edge is a saw-tooth | R2-FX01 | should | D58 |
| G4#22 | partly / craft | The Capwood Run's dark road-edge band | R2-FX01 | could | — |
| G4#4 | open (could, carried) / spirit | Falling snow never settles | R2-FX01 | could | D12 |
| G4#21 + G4 N3 | partly; polish / craft | The Gill Ford still reads as a dirty patch | R2-FX02 | should | — |
| G4 N1 + G6#29 rest | polish / craft | Capwood's spores and Hedgeworth's sprinklers are square points | R2-FX02 | should | D58 |
| G4 N4 | nit / craft | The lodge's sock reads as a candy-cane chimney | R2-FX05 | could | — |
| G4 N5 | nit / craft | The lodge's lit windows are flat yellow at noon | R2-FX05 | could | — |
| G4 N6 + G8 N4 | polish; nit / craft | The Wool Run pill runs under the minimap on a phone | R2-FX03 | should | — |
| G5 N1 + D68 | polish / spirit | Pinwheel Ridge: a wind-scoured snowy crest, not a green rectangle | R2-FX01 | should | D68 |
| G5#13 + G5 N4 | partly / craft | Rootwell's quad is black at night | R2-FX05 | should | — |
| G5#24 | partly / craft | The Rootwell Field apron is still a grey plain | R2-FX05 | should | — |
| G5#25 | partly / craft | The runway edge lights are pinpricks | R2-FX05 | should | — |
| G5#33 | partly / craft | The m42 quest car spawns untaped | R2-FX08 | should | — |
| G5 N3 | polish / craft | Dean's Leap is a blank 6 m slab from the landing side | R2-FX05 | should | D21 |
| G5 N5 | nit / craft | The Clod's back is olive grey at noon | R2-FX05 | could | — |
| G5 N2 + G6 N2 | nit / craft | Eyebright and Knapweed are both students and hunter camps | R2-FX09 | should | — |
| G6#8 | partly / craft | Wader's Rest: a thin reed wall, a uniform beige spit | split: paint R2-FX01, reeds R2-FX05 | should | D16 |
| G6#22 | partly / spirit | The open west is still evenly mown lawn | split: paint R2-FX01, dressing R2-FX05 | should | D16 |
| G6#23 | partly / craft | Windfall Croft has crisp mow stripes inside the fence | split: paint R2-FX01, dressing R2-FX05 | should | — |
| G6#26 | open (carried) / craft | See-through towers over Windfall Croft | R2-FX02 | could | — |
| G6 N1 | polish / craft | The west's dry-stone walls read as stacked painted boxes | R2-FX05 | should | — |
| G6 N3 + G12 N5 | nit / craft | "Tuesday" back as a throwaway gag (west, east, act IV, everywhere) | R2-FX09 | should | D25 |
| G6 N4 | nit / craft | Two signs in Moleman's burrow are cut by the round wall | R2-FX05 | could | — |
| G6 cross note | nit / craft | Achievement toasts stack over the Gnomlet buttons on first interior entry (desktop) | R2-FX03 | could | — |
| G7#14 + D65 | open / spirit | Airtime gravity: no change; one arcade ramp test | R2-FX06 | should (test), could (squash) | D65 |
| G7 N1 | polish / craft | Portrait: the boost bar sits on Horn and Boost | R2-FX03 | should | — |
| G7 N2 | polish / craft | Portrait: a small car sits behind the touch buttons | R2-FX03 | **must** | — |
| G7 N3 | nit / craft | Taxi, HOA van and Snail-Coach drive with hands on nothing | R2-FX06 | could | — |
| G7 N4 | nit / craft | The Petit Pois's passenger hat goes through the roof | R2-FX06 | could | — |
| G8#5 + G8 N1 | partly; polish / craft | The chef shift on a portrait phone looks into a dark void | R2-FX06 | should | D27 |
| G8#6 + G8#29 | partly / craft | Interior crowds cannot react: the lines carry it; comedy front row on a phone | R2-FX06 | should | D27, D67 |
| G8#8 + D66 | partly / craft | Cap the 250 street-race stake: one per meet per in-game day | R2-FX06 | should | D66 |
| G8#30 | partly / spirit | The Cult Disappointment boo crowd is unseen | R2-FX06 | could | D29 |
| G8 N2 | nit / craft | The crosshair stays on screen in holstered activities | R2-FX03 | could | — |
| G8 N3 | nit / craft | Skateboard, skis and sled show the vehicle boost bar | R2-FX03 | could | — |
| G8 N5 | nit / craft | The comedy title has two colons | R2-FX06 | could | — |
| G9#2 + G9 N1 | partly; polish / craft | Big map: badges over names; region tints as straight wedges | R2-FX03 | should | — |
| G9#15 | partly / craft | The minimap carries ~14 badges at the spawn | R2-FX03 | should | — |
| G9#21 | partly / craft | The Sound note draws after the bird toggles | R2-FX03 | could | — |
| G9#24 | partly / craft | Footsteps call every interior "wood" and pavements "grass" | R2-FX03 | should | — |
| G9#7 (left) | resolved claim, nit | The Exchange's empty Active/Open read only "None right now." | R2-FX03 | could | — |
| G9 N2 | polish / craft | The Gnomlet's pinned row eats the tablet's height (landscape) | R2-FX03 | should | D37 |
| G9 N3 | nit / craft | The bird-call arrow floats over activities | R2-FX03 | could | D39 |
| G9 N4 | nit / craft | UI sounds go to the World slider | R2-FX03 | could | D40 |
| G10#11 + G10 N2 + G12 N7 | partly; polish; nit / craft | Cam's looks: the W19 prop in porcelain white, the m62 apron, dead `TURNCOAT_LOOK` | R2-FX08 | should | D48 |
| G10#27 (Old Burdock) | partly / craft | Old Burdock vs Head Ranger Burdock | R2-FX09 | should | — |
| G10#28 + G10 N4 | partly; nit / craft | Radio's "thirty-foot" boot; the #15 stage's getaway Combine | R2-FX08 | could | — |
| G10 N1 | nit / craft | Two HOA heavies called Grommet | R2-FX09 | should | — |
| G10 N3 | polish / craft | Act I–II side scenes show the backs of heads (8 scenes) | R2-FX08 | should | D49 |
| G10 N5 | nit / craft | #22's journal says the player refused the penthouse | R2-FX08 | could | — |
| G11 N1 + G12 N1 + D64 | polish / craft | "ACT" on every card and in the journal chip | R2-FX08 | **must** | D64 |
| G11 N2 | polish / craft | #46's plane falls out of the sky at the hand-back | R2-FX08 | should | D53 |
| G11 N3 + G11#21 | polish; partly / craft | Tessie and hose-revolt side scenes fail the face rule; Tessie still at the loch | R2-FX08 | should | D49 |
| G11#6 | partly / craft | The four disguises are not worn in play | R2-FX08 | should | — |
| G11#22 | partly / craft | The Standing Lady stays at Wader's Rest after #51; W14 `where` | R2-FX08 | should | — |
| G11#17 (carried) | resolved, could | The Test Cut deck's blades do not turn | R2-FX08 | could | — |
| G12#3 + G12 N2 | partly; polish / craft | The epilogue's Cam beat shows no Cam unless W19 built him | R2-FX08 | should | D48 |
| G12#4 | partly / craft | A mid-finale save resumes without the act IV setups | R2-FX08 | should | D7 |
| G12#16 | partly / craft | 367 lore entries used by the game are still `draft` | R2-FX09 | should | GR1 |
| G12 N3 | polish / craft | #58's barn outro framed on the old barn position | R2-FX08 | should | — |
| G12 N4 | polish / craft | Clara's porcelain-support scene is all backs of heads | R2-FX08 | should | D49 |
| G12 N6 | nit / craft | The two ending images (B's grid at dusk, A's clover on a phone) | R2-FX08 | could | D48 |
| D67 | ruling | Mark the two outline side quests "deferred (batch 4)"; list the deferrals in the PR | R2-FX08 | **must** (docs) | D67 |
| Carried FX24 | carried | The #68 roof post over Pip; the p2 copter climb | R2-FX08 | could | — |
| Carried FX24 | carried | Touch check at the All Hats camp after the crate swap (with a save past W16) | R2-FX08 | should | — |
| Carried FX23 | carried | #44 patrol-boat chase untested headless | R2-FX08 | could | — |
| Carried FX24 | carried | Re-audit the 223 lore entries flipped to canon on a loose match | R2-FX09 | should | GR1 |
| Carried FX22 | carried | `race-fizz-cup-final` times out at 60 s in the full suite | R2-FX09 | should | — |
| Hygiene | new | A check that fails on a character name used twice | R2-FX09 | could | — |

### Handed to CX1 (collision audit, running now)

| Item | What | CX1 note |
|---|---|---|
| G3 N1 (blocker) | The `spokewheel-stand` platform is a 10 x 8.6 x 0.72 m solid box (`packages/prefabs/src/catalog/gta-coast.ts:100`); Marram, the boarding player and every set-down rider stand inside it (`coast/spokewheel.ts`, `coast/life.ts:205`). | Make it a walkable deck (rooftop at the platform top, Marram `surface: 'rooftop'`, step on the queue side) or flatten it to a ~0.15 m kerb; test like `boardwalk.test.ts`. R2-FX07 then yaws the whole stand 45° (D61) and must keep CX1's fix and test. |
| G3#17 (a) | The ride's set-down (`spokewheelSetDown`, ~line 272) puts the rider at terrain height inside the slab. | Same fix: set down on the deck top. |

### Closed, deferred or not checkable here

| Item | Outcome |
|---|---|
| G6#28 gnome-sized deer | Closed by D20 (no change). |
| G7#14 airtime gravity | Closed "by design" by D65; R2-FX06 adds the arcade ramp test. |
| G7#16 second ground lock-up | Deferred by D67 (stays a could, not in this round); listed in the batch PR. |
| G8#6 / G8#29 react handle on interior NPCs | Deferred by D67 (new system, GR9); the lines carry it (R2-FX06). |
| `sq-pinwheel-linemen`, `sq-trellisdown-pickers` | Deferred to batch 4 by D67 (R2-FX08 marks the docs). |
| G8#24 activities online | Documentation only (D28); the batch PR text must carry FX18's "Online" list. |
| Not checkable headless | Sound resolved in code but never heard: G2#17 (bell), G2#18 (district sound), G3#24 (coast ambience), G9#22 (music volume), G9#23 (radio duck), G9#25 (UI sounds). A real phone (every group). These go into the batch PR as "not tested on a device / not listened to". |

## Checks each brief runs

Every epic: `npm run build -w games/gnome-theft-auto`, `npm test -w games/gnome-theft-auto` (rerun a timing-sensitive
file alone before calling it a regression), and `bash tools/smoke.sh <url> #ui canvas` with the dev server up, plus:

| Check | Who |
|---|---|
| `npm run zfight -- <url>` at each changed spot (G1, G3 and G4 still owe one on a quiet machine) | R2-FX01, 02, 04, 05, 07 |
| `node tools/gta-perf.mjs --cpu 4` at 390x844 before/after at the densest spot (GR9, +15% max) | R2-FX01 (the shader is global: three spots), R2-FX04 (Platz, market, a backyard block), R2-FX05 (Double Pot, the west fields), R2-FX07 (the boardwalk) |
| `node tools/gta-touch-check.mjs` at 390x844 and 844x390 | R2-FX03 (every UI item, and the extended check), R2-FX06 (chef, comedy, meet offer), R2-FX08 (All Hats camp) |
| `npm test -w packages/prefabs` | any prefab added or changed: R2-FX04, 05, 06, 07 |
| `npm run lore` | any change under `docs/lore/`: R2-FX01, 04, 07, 08, 09 |
| `node tools/quest-sim.mjs --headless --suite story` and `node tools/quest-fuzz.mjs` | R2-FX08 (story rows), R2-FX07 (row 43, coast quests), R2-FX06 (race meets), R2-FX09 (renames in row 62) |
| `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts` (0 faults; the re-blocked scenes leave the "Key frames" list and join `KEY_FRAME_STRICT`) | R2-FX08 |
| `node tools/gta-shots.mjs` re-shoots of the editors' spots at 960x600 and 390x844 into `review/shots/R2-FXnn/` (local, not committed) | every epic |

## Counts

| Epic | Items | must | should | could |
|---|---|---|---|---|
| R2-FX01 | 11 | 2 | 7 | 2 |
| R2-FX02 | 9 | 0 | 6 | 3 |
| R2-FX03 | 17 | 1 | 7 | 9 |
| R2-FX04 | 12 | 0 | 8 | 4 |
| R2-FX05 | 22 | 0 | 12 | 10 |
| R2-FX06 | 10 | 0 | 6 | 4 |
| R2-FX07 | 11 | 1 | 4 | 6 |
| R2-FX08 | 20 | 2 | 12 | 6 |
| R2-FX09 | 8 | 0 | 7 | 1 |
| **total assigned** | **120** | **6** | **69** | **45** |
| Handed to CX1 | 2 | | | |

The split items (G6#8, G6#22, G6#23) are counted once per epic that does a part. Every round-2 *partly*, *open* and
*regressed* row of the twelve findings files, every new blocker and polish finding, every nit, D60–D68 and every
carried-over note in `fix-plan.md` is placed above, closed by a ruling, or listed as not checkable here. Nothing is
unplaced.

## Added after R2-FX03 (orchestrator)

- At 844x390 near the spawn, the #401 lock-on talk buttons (Compliment / Taunt) overlap the pinned-app button beside the menu button: move them (whoever owns the talk UI; R2-FX09 if nobody else).
- R2-FX03 exports `touchClusterTop()` (input.ts) and `portraitLift`: R2-FX06 uses them for the chef camera on a portrait phone.
- Not re-shot after the last tweak: interior portrait pitch 0.18, desktop achievement toasts, the Exchange in landscape.

- R2-FX01: golden layout taken from R2-FX01 at merge; regenerate it with the combined checks (CX1 also changed it). Owed on a quiet machine: smoke (an out-of-memory banner showed in worker shots while four ran at once), zfight at the brief's six spots, gta-perf at Beetle Market, Capwood core and the spawn, settling snow and the Capwood Run edge band by eye.
