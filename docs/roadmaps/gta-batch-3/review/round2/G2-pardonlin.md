# R1 editorial review, round 2, G2: Pardonlin

- **Editor:** G2 (Opus), round 2.
- **Branch:** `review/R2-A`, based on `upstream/gta-batch-3b` at 2271ad7a (all fix epics merged).
- **Method:** I re-shot the round-1 spots with `node tools/gta-shots.mjs` on the shared dev server (port 5531). That
  covers desktop 960x600 at noon, `?time=night`, and phone 390x844. I added extra spots in the lanes, inside the blocks,
  under the Pont Neuf, in the Platz core, at the Opera, at the Wicket and at the Basin. I ran
  `tools/gta-touch-check.mjs` at 390x844 (Platz) and 844x390 (Beetle Market). Both reported no overlaps. I read the code
  behind every "fixed" claim in FX09, FX10, FX01, FX06 and FX18. I ran
  `npx vitest run src/pardonlin src/bubbleClamp.test.ts src/streetRace/meetScene.test.ts src/trafficDirectorsView.test.ts`
  (16 files, 167 tests, all pass) and `npm run lore` (OK, 856 entries).
- **Shots:** in `shots/R2-A/G2/<name>.png`.
- **Not done:**
  - Collision (CX1 owns it).
  - No perf run, because the machine is shared and loaded.
  - No sound: headless runs are silent.
  - Nobody drove "Queued for Nothing" in a browser to watch the queue move.
  - Interiors (Café Pardon, Radio Adagio) were not re-shot, because no fix touched them.
  - The welcome board at the Grand Wicket and the warden's gloves and kepi were not framed close enough to see. I
    checked them in code and tests only.
- **Coordinates:** the round-1 coordinates are world coordinates. The level document's origin is (-1600, 100), so lane
  points in `pardonlin.level.json` must be shifted by that origin.

## Verdict

The town has crossed the line from "kit houses on a lawn" to a place:
- The streets have flagged pavements and kerbs right up to the façades (`ot3`, `rueouest2`, `tq2`, `potfountain`).
- The cobbled lanes are the best new thing in the game (`lane-violons`, `lane-bouchons`), and they look even better at
  night (`night-lane`).
- The Thymes now sits between stone quays with railings (`pontneuf-s`).
- The Beetle Market is a real market with canopies, goods and haggling stallholders (`lb2`, `touch-market-l`).
- The queues are full (`towerqueue`, `ot1`).
- The Hatwheel has its bronze hat (`hatwheel`).

The charm survived: Anatole's fourth tune, Mireille "first in the queue for the queue", Madame Rabais, and Berthe
Caniveau sweeping. The keep list is intact.

What is left is the *edges*:
- Lawn strips still lie between the paving and the façades around the squares.
- Lawn interiors remain in the blocks that no lane cuts.
- In the Jardin the river still reads as a flat painted strip.
- The Platz is the darkest place in town at night.

None of these is a blocker. The remaining work is a finishing pass on the ground plan, not another rebuild.

## Status of round-1 findings

| # | Title | Status | Evidence |
|---|---|---|---|
| 1 | Lawn verges, not pavements | resolved | Every street now has a flag pavement from the kerb to the fronts: `ot3`, `rueouest2`, `tq2`, `lb1`, `hatwheel`, `potfountain`; `groundPlan.test.ts`. Some lawn is left around the squares and the quays: see N1. |
| 2 | No ambling paths: lawn inside the blocks | **partly** | The 8 lanes are excellent: crooked, cobbled, built up on both sides, with pots and lamps (`lane-violons`, `lane-bouchons`, `night-lane`). But D9 asked for 1–3 lanes *per block* in the Old Town and the Left Bank, and got 3 lanes per district. Blocks without a lane are still open lawn, e.g. the Left Bank block between the Rue E and the Ruelle des Violons (`block-lb`, (-1757,-157)). |
| 3 | The Grand Platz huge and bare | **partly** | The north and east of the core are now dense: carousel, flower market, news kiosks, terraces, a bandstand with chairs, the toy boats (`ot2`, `platzc`, `platz-core`). The west half of the setts court is still an empty sheet with a few distant umbrellas (`boules-back`, (-1545,-240) facing south). The spawn view still opens on 15 m of bare gravel (`ot2`, as FX09 noted). |
| 4 | The Thymes reads as a painted road | **partly** | In town it is fixed: sunk channel, dressed quay walls, railings, lamps, a swan (`pontneuf-s`). In the Jardin it still reads as a flat teal strip at lawn level, with the "low mossy bank" barely visible (`jardinfountain`, near-identical to round 1). |
| 5 | Nobody in the queues | resolved | The Bean Tower switchback is full along its length, with the picnic and the dachshund (`towerqueue`, `ot1`). The queue for the queue has its head, Mireille Attente (`platzqueue`). The bakery queue is clock-gated (`queues.ts:100`). The moving Platz queue has passing tests (`queueSlots`), but nobody has driven it in a browser. |
| 6 | Thin population, no cyclists | resolved | A cyclist on the Hatwheel (`hatwheel`), the sweeper Berthe Caniveau (`potfountain`), Isidore Brosse at the Opera (`adagio-close`), stallholders and shoppers at the market (`lb2`); `life.test.ts`, `townsfolk.test.ts`. |
| 7 | Beetle Market bare frames | resolved | Striped canopies, goods by trade, bunting, haggling residents (`lb2`, `phone-market`, `touch-market-l`). |
| 8 | Basin Quay and the Basin empty | **partly** | There is now a setts quay and a plane allée with lamps (`basin`, `gd3`). The town's plank fence still closes the view at the end of both axes (`basin`, `gd3`). The quay either side of the allée is open lawn. |
| 9 | The Jardin stops past the parterre | **partly** | A gravel walk and a tree avenue now run past the parterre (`jardinfountain`, right). From the river side (`jardinfountain`) the Jardin still reads as lawn, tree rows and a flat river. The rill court and the rose walk exist in code (`gardens.ts:209`, `:259`) but are not visible from the round-1 spot. |
| 10 | Seams, timber-look tiles, slab edges | resolved | One draped decal per area on stone textures. No seams and no steps: `ot2`, `platzc`, `lb1`, `lane-*`. |
| 11 | Poster boards blank from behind | resolved | Not re-shot. Every Pardonlin board prints its back face (`town.ts:218-221`); FX01 `poster-back.png`. |
| 12 | Long signs unreadable; the Adagio banner | resolved | The roof banner "RADIO ADAGIO 96.1" is readable from the Boulevard, and the long joke is on an eye-level poster (`lb1`, `adagio-close`). The market board text is readable (`lb2`, `platzc`). |
| 13 | Shop names repeat | resolved | Plain trade lettering with every third shop a joke (`rueouest2`, `ot3`); `districts/shops.test.ts`. |
| 14 | Too many shops in the wrong places | resolved | Side rows are homes with doors, shutters and pots (`lane-*`, `tq2`). New kit pieces (could) are carried over per FX10. |
| 15 | Le Petit Groan a grey hole | resolved | Red cellar door under an arch, the banner "LE PETIT GROAN. Laughter by appointment.", a menu board (`groan`). The approach strip is lawn: see N1. |
| 16 | Race crowd on the Opera forecourt, Turfton lines | resolved | No crowd outside a race (`lb1`); `crowdOnlyWhenRacing` (`streetRace/meets.ts:25`, `meetScene.ts:205`). Pardonlin has its own Continental cheers, and Wick's line stays with the Skyway Foot (`streetRace/cast.ts`). The race board and regulars still stand: see N4. |
| 17 | Steeple bell in the wrong place, every 90 s | resolved (unheard) | `sound.ts:55` puts the bell at the steeple on the in-game hour; `bellTolls` is covered by `sound.test.ts`. |
| 18 | Whole districts silent | resolved in code (unheard) | 10 new spots and recipes in `sound.ts` / `sounds.recipes.ts`. Nobody has listened to them, so this is open for an in-browser listen. |
| 19 | Flat and unlit at night | **partly** | Teacup Row and the lanes now glow well (`night-teacup`, `night-lane`). The Grand Platz, the town's heart, is still the darkest view: one lamp pool, the bandstand barely lit, no lit windows across the square (`night-platz`). |
| 20 | Speech bubbles off screen | resolved | Bubbles are clamped and capped on the phone (`phone-market`, `touch-market-l`); `bubbleClamp.test.ts`. A new overlap with toasts: see N5. |
| 21 | Generic roundabout islands | resolved | The bronze hat on its plinth with a cobbled belt (`hatwheel`). The empty plinth at Place du Pot (`potfountain`). Its plaque cannot be read from the road camera (FX10 noted this too). |
| 22 | Empty customs hut, no joke at the entrance | resolved | Travellers, suitcases and two cars at the boom, and gnomes at the hut (`wicket`). The board, stamp and kepi are in `wickets.ts:140-151` but were not framed in a shot (`welcome` missed it). |
| 23 | Lore disagrees with the game | resolved | `odile-easelby.md`, `brigitte-levains-bakery.md`, `the-hatwheel.md`, `place-du-pot.md` and `le-petit-groan.md` all match the build; `npm run lore` OK. One leftover: see N3. |
| 24 | Post-booth sheds and folly | resolved | A tinted lean-to shed is visible in `gd2`, and `pl-folly` is in `gardens.ts`. The texts still say "post booth": see N3. |
| 25 | Low-end phone perf never checked | **partly** | Measured under CPU throttle (FX09 and FX10 tables, within +15%), but on a loaded machine where frame times were noise. Triangles rose 40–135% (market 760k to 1781k), which a real phone GPU may feel. No real device has been tried. |
| 26 | Lawn strip at the Opera Hall | resolved | Setts from the kerb to the steps, with a kiosk, posters and a scooter (`lb1`, `adagio-close`). See N6 for how bare it still is. |
| 27 | Wilhelmina inside a bed | resolved | Not re-shot: the move to the path is in `gardens.ts` residents, and FX10 shows `marrow`. Her sign reads well (`gd2`). |
| 28 | Brigitte's joke not told | resolved | `pardonlin/activities.ts:218`: "Here are your N acorns. Why did the roll stop? It was on a go-slow. ...It is a bread joke." |
| 29 | Warden in HOA green | resolved | Navy uniform, kepi and gloves in `trafficDirectorsView.ts:75-90` and its test. In `warden2` he is too far off to read the colour. |
| 30 | White squares in the sky | resolved | None in any of the 30+ shots. The streaks seen are rain. |

## New findings

### N1. Lawn margins inside the paved core: the squares, the Groan alley, the quays
- **What:** The pavements reach the street fronts, but wherever a paved area is not a street, a band of lawn 3–10 m wide
  is left between the paving and the walls:
  - between the Bean Tower's setts and the Rue Haute pavement (`ot1`, a full lawn band across the view);
  - along the Platz's east façades behind the bench walk (`platzqueue`, `ot2` right edge);
  - the alley up to Le Petit Groan's door (`groan`, lawn in the foreground and beside the setts apron);
  - beside the Thymes Walk quay (`thymes`);
  - at the town side of the Grand Wicket (`welcome`);
  - and slivers between the houses at the lane mouths (`lane-violons`, `lane-bouchons`).
- **Where:** `pardonlin/groundPlan.ts`, which lays road-relative bands plus named patches. Nothing fills between a patch
  and the building fronts around it.
- **Why:** D9 says grass stays only in the Jardin, the gardens and the backyards. These strips sit at the town's most
  photographed spots, the Bean Tower and the Platz, and the eye goes straight to them. They are the last trace of
  round 1's "kit houses on a lawn".
- **Fix:**
  - Add a `fill-to-fronts` pass to `groundPlan`: for every square, quay and courtyard patch, extend it to the nearest
    building row or quay line (or lay a flag band along every row's front face, the full row length, on 'area').
  - Pave the Groan alley in setts to the door.
  - Check with the same spots.
- **Severity:** polish. **Type:** craft (and spirit, because it is the D9 brief).

### N2. A hard-edged two-tone grass rectangle inside a Left Bank block
- **What:** Inside the block at (-1757,-157) the ground shows a bright yellow-green rectangle with a dark-green rectangle
  beside it. The two meet in a hard straight edge, like a misplaced paint patch (`block-lb`).
- **Where:** the terrain paint, or a garden patch left in a block interior after the FX09 / FX10 row changes.
- **Fix:** Find the patch (probably a backyard or garden rect whose rows were moved) and remove it or feather it. If
  the block gets a lane (finding 2), pave it.
- **Severity:** nit. **Type:** craft.

### N3. The folly is still described as a post booth
- **What:** The prop is now `pl-folly`, a broken arch with columns. Its vignette story still reads "A romantic ruin made
  of one post-booth, two stretches of ivy wall and a headless statue" (`pardonlin/districts/gardens.ts:449`). The lore
  entry says the same: "a post booth, two stretches of ivy wall" (`docs/lore/entries/apocrypha/the-folly.md:15`).
- **Why:** The build is the fixed point under GR1. The text describes the thing round 1 asked to remove.
- **Fix:** Rewrite both lines to "a nine-stone arch with one stone missing, two broken columns and a fallen drum",
  keeping "built on Tuesday and ruined on Wednesday". Run `npm run lore`.
- **Severity:** nit. **Type:** craft.

### N4. The race meet's board and regulars still stand on the Opera forecourt
- **What:** The crowd is now race-only, but a large "LA BOUCLE DE PARDONLIN / Route fermee. Closed road." board stands
  on the forecourt paving and fills a third of the frame from the Opera's own approach (`lb1`). The organiser, the
  bookie, the flagger and the two meet residents always stand there too (`meetScene.ts:195-203`: `regulars` are always
  built).
- **Why:** D10's aim was "the Opera forecourt belongs to the Opera". At the moment it shares the forecourt with a
  permanent race-meet stand.
- **Fix:** Apply `crowdOnlyWhenRacing` to the meet's signs and vignettes as well, or move them 20–30 m south along the
  Boulevard, off the forecourt axis. Keep the organiser (who offers the race) and gate the rest.
- **Severity:** polish. **Type:** spirit (Radio Adagio is on the keep list).

### N5. On the phone, toasts cover the speech bubble
- **What:** At 390x844 the clamped bubble lands in the upper-middle band, where the toast stack also sits ("Overcast.
  Perfect light for a getaway." / "A contract is waiting..."). The toasts draw over the bubble and hide its text
  (`phone-market`: Madame Rabais' line is unreadable).
- **Where:** `bubbleClamp.ts hudCorners()` avoids only the two top corners. It does not avoid the toast column.
- **Fix:** Add the toast stack's rect (the centre top band, measured from the DOM) to the rects the clamp keeps clear
  of. Or push bubbles below it on phones. Flag this to G9.
- **Severity:** polish. **Type:** craft.

### N6. The Opera forecourt is now paved but still bare
- **What:** The setts reach the kerb, but the forecourt is about 60 m wide and holds a kiosk, two posters, a chalkboard,
  a speaker horn, two trough planters and one sweeper. Most of the paving is empty (`adagio-close`, `lb1`). From the
  Boulevard the Opera stands at the back of an empty plaza, the same "car park" read that round 1 gave the Platz.
- **Why:** This is Radio Adagio's home and a keep-list item. A slow, lovely station deserves a lingering forecourt.
- **Fix:**
  - Narrow the paved forecourt to the portico's width plus steps, and give the sides to plane trees on gravel, as the
    Platz ring was done.
  - Or dress it: a queue at the ticket kiosk, café chairs facing the steps "for the interval", music stands, a poster
    column.
- **Severity:** polish. **Type:** craft.

### N7. The night window glow reads as flat paper cut-outs up close
- **What:** In the lanes, the lit panes nearest the camera are uniform full-bright rectangles with no frame, mullion or
  falloff. On the right-hand wall of `night-lane` they read as pasted paper, not as windows. At a distance (`night-teacup`)
  they look right.
- **Where:** `nightGlow.ts`, the emissive pane quads.
- **Fix:** Give the glow material a soft vertical gradient or a mullion cross texture, and keep its intensity below the
  lamp heads. Or fade it out within 6–8 m of the camera.
- **Severity:** nit. **Type:** craft.

### Seen, but outside G2 (for the other groups)
- The toast "A contract is waiting at Pip Potsworth." sits at the top of every shot in every district (G9 / G10).
- "Overcast" weather toasts and rain streaks play under a clear blue sky (`phone-teacup`, every day shot) (G9).

## Counts

- **Round 1 (30):**
  - resolved: 23. Three of them are resolved in code only and still need a check: #17 and #18 (unheard) and #22 (the
    board was not framed).
  - partly: 7 (#2, #3, #4, #8, #9, #19, #25).
  - open: 0.
  - regressed: 0.
- **New (7):**
  - blockers: 0;
  - polish: 4 (N1, N4, N5, N6);
  - nits: 3 (N2, N3, N7).

**Spirit questions for the decider:**
1. **Lanes per block (#2).** D9 said 1–3 lanes per block in the Old Town and the Left Bank. FX09 built 3 per district,
   and they are excellent. Should the rest of the blocks get lanes, or should the remaining lawn interiors be ruled
   "backyards", allowed under D9, and screened with garden walls and trees so they read as private gardens and not as
   fields?
2. **The Thymes in the Jardin (#4, #9).** Keep FX09's low mossy bank, which still reads as a painted strip at lawn
   level, or give the Jardin stretch the same stone edge and drop as in town, with a balustrade, as a formal garden
   canal?
3. **The Opera forecourt (N4, N6).** Does the Quai de la Boucle meet keep a permanent stand on Radio Adagio's
   forecourt, or does the whole meet (signs and regulars) appear only while the book is open?
