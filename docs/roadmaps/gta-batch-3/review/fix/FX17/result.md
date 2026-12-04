# FX17 result: vehicles content (parts, glaze, dealers, cabs, police chassis, horns)

Branch `fix/FX17`. Roadmap and issues: `roadmap.md`, `I1.md` .. `I9.md` (9 issues, one epic, at most 4 workers at once;
I7 and I8 on Haiku, the rest on Sonnet). Shots are local only, in `docs/roadmaps/gta-batch-3/review/shots/FX17/`
(git-ignored).

| Finding | Status | Evidence |
|---|---|---|
| G7#3 (must) Pay 'n' Glaze sells parts a vehicle cannot show, forgets them on reload | fixed | `glazeStore.ts` `GLAZE_KINDS` now holds every ground kind the Forecourt sells (14 more: odd rides, golf cart, dirt bike, the European and E31 rides), so each gets a rig, saved loadouts and civilian mods. Hand-tuned mounts for all 14 (`glazeMountsEuro.ts`, `glazeMountsOdd.ts`: lamps on the real headlights, decal panels on flat faces, `steer: null` so the hands keep `driveGrips.ts`). Any other ground kind (taxi, job trucks, Dewdrop, boards) gets the Repair tab only (`glazePanels.ts` `NO_RIG_PANELS`). Test `glazeCoverage.test.ts`: every Forecourt kind is dressed and builds a rig, undressed kinds get Repair only, a loadout for euro-hatch / cone-van / pot-rod / dirt-bike survives a reload. Shots `look2-euro-hatch.png` (shop on the Petit Pois, all tabs), `look-euro-hatch.png`, `look-cone-van.png`, `look-pot-rod.png`, `look-ride-on.png` (picket spoiler and chrome bumper now on the car). Wheels tab: the lawn roller and barrow buggy have 3 wheel pivots, the dirt bike and Wespa 2; only those change. |
| G7#11 (must, D33) the Petit Pois driver pokes through the roof | fixed | Sunroof (option a): the roof is a frame round a hat-sized opening over the driver (x 0..0.30, z -0.23..0.07 prefab, black rim), the pea pod moved to the passenger side; the hat rides out on purpose. Measured over all 144 creator head items: tallest `pointy-hat` 1.38 m above the seat. Other closed cabs: seat lowered where the head clipped (Crepe Van, Cone Van 0.54 -> 0.38; Bin Lorry, Pumper 0.85 -> 0.50; Taxi 0.55 -> 0.36: the Taxi now takes the tallest hat); Shell Camper and HOA van heads fit. A tall hat still brushes the Crepe/Cone/Bin/Pumper/Camper/HOA roofs (lowering further would sink the gnome through the floor; recorded in R-259: "nobody takes it off"). Shots `euro-hatch-960-rest.png`, `euro-hatch-390-rest.png`, `look2-euro-hatch.png`. Lore R-259, `petit-pois.md`. |
| G7#4 (should) old rides lose no parts | fixed | Every drivable ground prefab now has at least 3 loose parts: names added to existing parts (combine canopy/cones/exhaust, boot-float horn, snail-coach sign/headlights, HOA van bumpers/siren/headlights, taxi plate/lamps, golf bag, ride-on chute, crepe-van headlights + flag, camper lamps) and small parts appended at the end of `parts` where nothing loose existed (lamps, a catcher, flags, bells, a bumper). Part order unchanged (steer variants index parts). Test in `debris.test.ts` ("every drivable ground prefab has at least 3 loose parts"). Note: `push-mower-bike`, `ride-on-mower`, `dirt-mower-bike` live in `lawn-prix.ts` (shared with Lawn Prix): additive only (a lamp, a catcher). |
| G7#5 (should) police drive the old model / aim straight at the player | fixed | HB3 already moved pursuits onto the Casual chassis (`npcChassis.ts`, pursuits first, `maxCars` 10, speed target not a clamp). FX17 adds road following: new `pursuitRoute.ts` `pursuitAim` (far from the player and both near a road: the shortest route on the road graph via `planRoute`, aiming 12 m ahead along it, re-planned every 0.75 s; within 35 m or off-road: straight, leading a moving player by 0.6 s). `police.ts` steers by it. Tests `pursuitRoute.test.ts` (6); `police.*.test.ts` and `npm run quest-sim:suites` pass. No in-game shot (no editor shot either). |
| G7#9 (should, D32) Cone Van chime, buggy and camper horns | fixed | `audio.ts`: `CONE_CHIME` (C-E-G, a quarter-tone-flat E, D, C; 1.1 s, music-box square/triangle) is the Cone Van's horn; Ranger Buggy two-tone parp (440/659 Hz); Shell Camper slow low hoot (175 -> 150 Hz, vibrato). Test `coneChime.test.ts` (one note > 30 cents off the grid). Not listened to on a speaker. |
| G7#10 (should) E31 rides not for sale; list order; stats; variant icons | fixed | Forecourt sells Ranger Buggy 1300, Snail-Shell Camper 1600, Cone Van 1900; every dealer's stock in price order; Speed and Handling bars per ground card; variant icons in the variant's colour (Bumblebuzz yellow). Test `dealers/config.test.ts`. Shots `dealer-390.png`, `dealer-390-e31.png` (UI opened directly; the forecourt site is placed by search). |
| G7#12 (should) closed cabs have no steering wheel | fixed | `driveGrips.ts`: the Petit Pois's own `wheel-ring` now turns (pulled 0.06 toward the driver); the Crepe Van, Bin Lorry and Pumper get a small wheel, spoke and column in the cab. All four out of `NO_CONTROL`; reach test passes at every steer angle. |
| G7#13 (should) Quick Respray undercuts Repair | fixed | Respray still repairs (GTA spray shop) but costs `max(90, repairQuote + 40)` (`glazePanelRepair.ts` `resprayQuote`), shown live on the button: undamaged push-bike 90, half-health ride-on 90, wrecked Petit Pois 260, wrecked Combine 380. Repair button reads "Repair, keep the paint". Tests in `glazePanelRepair.test.ts`. |
| G7#16 (could, D34) second ground lock-up | carried over | Needs a new building, site and deed in Pardonlin, which FX09/FX10 rework in parallel; out of this round's room. |
| G7#17 (could, D35) Pot Rod "hot engine" | fixed | Blurb "All flame decals, no engine. No regrets.", price 600 (speed unchanged). |
| G7#18 (could) only the Zero-Turn earns Skipping Stone | fixed (text) | Achievement text: "Skim a fast mower 35 m across deep water before it sinks (hit the water flat out)." Bar and skim feel unchanged (the bar is 35 m in `physicsAchievements.ts`, not 40). |
| G7#21 (could) Repair and Handling share the spanner | fixed | Handling tab is `⚙️ Handling`. |
| G7#24 (could) roundabout tarmac faceted, no kerb | fixed | `roundaboutIslands.ts`: per ring a round tarmac annulus (72 segments, `LAYER.edge` over the faceted ribbon), rounded 2.5 m fillets at each spoke mouth, a kerb on the outer edge broken at the mouths, and a dashed circle (the ring's straight chord dashes are skipped in `world.ts`). All four rings (Anthill, Trellis Cross, Hatwheel, Place du Pot). Shots `traffic-anthill.png`, `traffic-hatwheel.png`. `layout.golden.json` regenerated (deliberate). At the Hatwheel, Pardonlin's own paving still shows a few straight asphalt edges outside the kerb (FX09's ground plan). |
| G7#26 (could, D32) Cone Van errand | fixed | `traffic.ts`: a traffic Cone Van that parks at its errand stop stays twice as long, swings its serving hatch up (new `hatch-flap` pivot on the prefab) and plays the chime from where it stands (distance-attenuated, silent past 45 m), every 4 s. The rangers' gate stop was not added (one behaviour each, D32 names only the van). |

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 562 files / 5827 tests pass (4 files skipped). The first full run failed only
  `layout.golden.test.ts` because of the deliberate roundabout meshes; fixture regenerated (`UPDATE_GOLDEN=1`).
  `npm run quest-sim:suites` (I5 worker): pass.
- `npm test -w packages/prefabs` (4351) and `npm test -w packages/achievements` (22): pass. `npm run lore`: pass (R-259).
- `bash tools/smoke.sh http://localhost:5517/ gta-gnomlet`: SMOKE OK.
- `npm run zfight` at the Anthill ring (and with it every ring in range): no flicker pairs involve the new meshes after
  moving the ring tarmac to `LAYER.edge` at 0.028 m and the dashes to `LAYER.decal`. One "gets buried beyond ~80 m"
  pair remains at Trellis Cross: the round tarmac hides the old faceted ribbon of the same asphalt where the terrain
  drape lifts the ribbon (intended, invisible). The other pairs the tool lists are older (boardwalks etc.).
- Perf (GR9, the rigs on all European / E31 traffic): `node tools/gta-perf.mjs --cpu 4 --speed 15` over Hatwheel (densest
  European traffic) and Turfton, with GLAZE_KINDS temporarily back to the old 9 kinds for the "before" run:
  Hatwheel avg 74.4 -> 75.6 ms (+1.6 %), p50 59.6 -> 60.2, p95 97.3 -> 104.6 (+7.5 %); Turfton avg 42.1 -> 40.9.
  Within +15 %.

## Not done / notes

- G7#16 (D34) carried over: see the table.
- Closed cabs: a very tall hat still pokes through the Crepe Van, Cone Van, Bin Lorry, Pumper, Camper and HOA van roofs
  (heads fit; lowering more would sink the driver through the floor). Ruled in R-259; a sunroof on each is a possible
  follow-up if the decider wants the Petit Pois gag repeated.
- The Petit Pois passenger seat (x -0.27) is not under the sunroof; a passenger's hat clips the roof slab and the pod.
- Legacy prefabs shared with Lawn Prix (`push-mower-bike`, `ride-on-mower`, `dirt-mower-bike`) gained a small lamp /
  catcher there too (additive).
- The forecourt dealer sheet was shot by opening the UI module directly (its site is placed by a search at runtime);
  the in-world walk-up was not re-shot.
- Sounds (chime, parp, hoot) were tested for shape only, not listened to.
