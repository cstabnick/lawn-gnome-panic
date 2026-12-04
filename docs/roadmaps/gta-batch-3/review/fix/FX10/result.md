# FX10 result (R1 fix round): Pardonlin's life

Branch `fix/FX10`, based on `gta-batch-3b`. Plan: `roadmap.md`, shared worker context `common.md`, issues in
`issues/`. The lead wrote the foundation: `pardonlin/crowd.ts`, which bakes a posed crowd into one mesh, `clock.ts`,
the stubs and the wiring. Eight Sonnet workers then ran in two waves of four. Shots were taken on port 5510 and are in
`review/shots/FX10/` (git-ignored); `phone/` holds the 390x844 views. Workers' own shots are in
`scratchpad/fx10-{A1,shops,night,d,roundabouts,g}/`.

| Finding | Status | What changed | Evidence |
|---|---|---|---|
| G2#5 nobody in the queues (must, D10) | fixed | `pardonlin/queues.ts` puts baked gnomes in six queues: the Bean Tower switchback (13, with a picnic in the line, a dachshund (`pl-dachshund`), a saved-place stool and newspapers), the carousel, the queue for the queue, Brigitte's bakery (6, from 05:00 to 12:30 only, via `clock.ts`), the Basin Quay kiosk and the Left Bank queue for nothing. Each queue is one mesh plus one props batch. Three talking heads: Évariste Longuet, Apolline Lenteur and Mireille Attente. The Grand Platz queue (`queueLine.ts`) holds 12 live gnomes spread along the rope. `queueSlots()` steps them forward as the activity advances, and the front gnome walks off and rejoins the back. Beyond 40 m, when nobody has joined, the queue is one baked mesh. | `queues.test.ts`, `activityLogic.test.ts`; shots `towerqueue`, `platzqueue2`, `platzqueue3`, `bakery`, `phone/towerqueue` |
| G2#6 thin population, no cyclists (should, D10) | fixed | `life.ts`: 7 cyclists ride one-way routes down a street onto the cycle-path edge. They lap the Hatwheel 1-3 times at r 24.3 and leave by another street. Each bike is baked into one mesh. 15 new strollers walk the Rue Haute and Rue Ouest pavements and 7 lanes, some in pairs. Movers beyond 120 m are hidden. `townsfolk.ts` adds 5 people per district (20 in all): 2 on balconies, 2 in doorways and 1 sweeper. | `life.test.ts`, `townsfolk.test.ts`; shots `hatwheel`, `phone/hatwheel`, `potfountain` (sweeper Berthe Caniveau) |
| G2#13 shop names repeat (should) | fixed | Each shop type in each district has a pool of 8-11 jokes. Most shops show plain lettering (BOULANGERIE, FROMAGERIE, PHARMACIE...), and every third shows a joke. `nameDealer` never repeats a joke within 150 m. | `districts/shops.test.ts`; worker shots `fx10-shops/ruehaute`, `blvd`, `lane` |
| G2#14 too many shops in the wrong places (should, D11) | fixed (new kit pieces carried over) | Side and back rows are residential. Shops stay on the high streets, Teacup Row and the market. Left Bank antiques went from 133 to 12 and bistros from 106 to 16. Old Town antiques went from 62 to 28. Homes went from 224 to 263 (Old Town), 458 to 693 (Left Bank) and 201 to 261 (Teacup). | `shops.test.ts`; shot `bakery` (Teacup Row) |
| G2#17 bell in the wrong place, every 90 s (should) | fixed | The bell rings from the Church of the Second Helping steeple (-1537, 335) at 260 m range, on the in-game hour. It tolls the 12-hour count plus one late "go-slow" toll, and once at the half hour. It is silent from 21:30 to 07:00. The schedule is the pure `bellTolls(prev, phase)`. | `sound.test.ts` (schedule unit tests) |
| G2#18 districts without sound (should) | fixed (unheard) | New spots: market haggling and a stall bell (Beetle Market), a cello practising badly at the stage door, Left Bank café cups, shears and the fountain (Jardin), a watering can and a tinny radio (allotments), rigging and gulls (Basin Quay), and bicycle bells on the Rue Haute and at the Hatwheel. There are 10 new procedural recipes. | `sound.test.ts`; nobody has listened to them |
| G2#19 flat and unlit at night (should) | fixed | `nightGlow.ts`: 30-45% of window panes get warm emissive quads (a stable pick, merged per 96 m cell). There are additive light pools under all 345 lamp posts, plus glows at the café terraces and the bandstand. Three shared materials ease with the night factor. No real lights. | `nightGlow.test.ts`; shots `night-teacup` (lit windows), `night-platz` (pools, bandstand) |
| G2#21 generic roundabout islands (should, D11) | fixed | The Hatwheel has `pl-bronze-hat-monument`, a 4.5 m bronze hat with a flopped tip on a stone plinth, an "ALLOW SEVERAL LAPS" street sign and the plaque "A hat for whoever is not here". Place du Pot has `pl-empty-plinth` with the plaque "PLACE DU POT (Pot Not Included)". Both islands have a cobbled belt on `LAYER.decal`. Turfton is unchanged. | shots `hatwheel`, `phone/hatwheel`, `potfountain`; worker `fx10-roundabouts/hatclose` |
| G2#22 empty customs hut, no welcome (should, D11) | fixed | Ferdinand Cachet stands at the Grand Wicket hut ("Purpose of visit? Lunch? ... Stamp. Stamp again."). The counter ledge holds a kepi and `pl-customs-stamp`. A "PARDONLIN. Pardon?" board (`pl-welcome-board`) faces arrivals. At the boom wait two parked cars, suitcases, 3 baked travellers and 2 live ones (Odo Valise, Lisette Bagage). | shot `wicket`; worker `fx10-g/hutfront`, `boardfront`, `m/hutm` |
| G2#23 lore disagrees with the game (should) | fixed | The lore follows the build (GR1). Odile paints on the Platz. Brigitte's bakery is on Teacup Row. The Hatwheel is asphalt, and Lupin works the Rue Haute crossing. Place du Pot's belt is on the island. Le Petit Groan was already fixed by FX09. Ruling R-265 (next free on this branch; the orchestrator renumbers). The-wickets, pardonlin-queueing and traffic-hat-wardens are updated. | `npm run lore` OK |
| G2#24 post-booth sheds and folly (should) | fixed | The allotment shed slot is now `pl-allotment-shed`, a tinted timber lean-to with a water butt. The other slot keeps `garden-shed`. The folly is `pl-folly`: a nine-stone arch with a missing stone, broken columns and a fallen drum. | shot `gd2`; worker `fx10-g/follyc`, `shedE` |
| G2#27 Wilhelmina in a bed (could) | fixed | She now stands on the path at (-1452.1, 679.5) facing her marrow. | worker `fx10-g/marrow` |
| G2#28 the joke isn't told (could) | fixed | "Here are your N acorns. Why did the roll stop? It was on a go-slow. ...It is a bread joke." | `activities.ts` |
| G2#29 warden in HOA green (should, D11) | fixed | Lupin Pardoux wears navy, `pl-warden-kepi` (crown 0.44 m against the HOA hat's 0.30 m) and white gloves. Turfton wardens are unchanged. | `trafficDirectorsView.test.ts`; worker `fx10-roundabouts/wclose3`, `wclose4` |

Counts: 14 findings: 13 fixed, 1 fixed with its "could" part carried over (G2#14's new kit pieces), 0 carried over
whole.

## Perf (GR9): `node tools/gta-perf.mjs --cpu 4`, 390x844 @2x, 15 m/s

Legs: Platz (-1462,-160 to -1462,-300), Teacup Row (-1530,105 to -1530,260), Market (-1700,100 to -1700,240).

| Leg | before avg / p95 ms | after avg / p95 ms | draw calls avg before / after |
|---|---|---|---|
| Grand Platz | 261.7 / 586.4 | 136.3 / 202.9 | 706 / 743 (+5%) |
| Teacup Row | 139.3 / 217.0 | 83.6 / 113.2 | 443 / 457 (+3%) |
| Beetle Market | 135.5 / 276.8 | 66.6 / 82.4 | 223 / 206 |

The machine was heavily loaded by parallel epics. The "before" run was 2-3x slower than FX09's numbers, so the frame
times are noise. Draw calls are the stable measure: they rose 3-5%, well within +15%. The crowds are baked (one call
per queue), and the cyclists' bikes are baked too. The 20 townsfolk and the strollers are live gnomes (about 7 calls
each, hidden beyond 120 m). If a real phone struggles, they are the first to thin.

## Checks
- `npm run build -w games/gnome-theft-auto`: OK. A worker had saved `pardonlin/town.ts` as Latin-1, which broke the
  vite build. Re-encoded to UTF-8.
- `npm test -w games/gnome-theft-auto`: 553 files and 5745 tests pass, 5 skipped. The golden layout fixture was
  regenerated on purpose, because the row mixes changed the buildings.
- `npm test -w packages/prefabs`: 4330 pass. `npm run lore`: OK.
- `bash tools/smoke.sh "http://localhost:5510/?at=-1500,-220,3.14" gta-gnomlet`: SMOKE OK.
- `npm run zfight`: see "Not done". Every new flat surface is on an @lawn/depth layer (the cobble belts and window
  quads on `decal`, the pools additive with `depthWrite` off). Window quads sit 0.012 m proud of the glass (tested).
- Cutscene report: not run, because no scene changed.

## Not done or carried over
- **G2#14 new kit pieces** (a narrow 2-bay house, a corner turret, an arcade): carried over (could). Also not done:
  a per-row tint shift, because `planStreetRow` takes no palette and `eurokit/street.ts` is outside this brief.
- **zfight**: every worker run timed out on puppeteer `protocolTimeout` on the loaded machine (as in FX06 and FX09).
  The lead's own run at the Hatwheel timed out the same way.
- **The sound recipes are unheard**, since headless runs play nothing. Some spots are estimates: the Jardin shears
  (-1508,-757), the Left Bank café on the Boulevard, and the allotment watering can and radio.
- The Bean Tower queue fills only the first switchback lane. The second and third lanes are still empty rope (15
  gnomes cannot fill 120 m).
- The moving Platz queue is checked by tests (`queueSlots`) and by a static shot. Nobody drove the activity in a
  browser; the worker's own shots were blocked by another worker's mid-edit parse error. The lead made the new
  queue line reachable: each visit starts further into `QUEUE_LINES` (a queue has 7 shuffles and 11 lines), tested.
- The small sign text is hard to read from the third-person camera: the Place du Pot plaque, "Allow Several Laps"
  and the welcome board's second line. Neither the kepi on the customs counter nor the warden's gloves can be seen
  from the default camera distance.
- The night lamp pools on the Platz are sparse, because the Platz has few lamp posts.
- New names are recorded in R-265. Not every townsfolk name has an entry of its own: they are minor residents.
