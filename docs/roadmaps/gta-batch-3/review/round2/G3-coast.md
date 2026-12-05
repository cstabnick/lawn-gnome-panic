# G3 The coast: editorial review, round 2

Editor: G3 round 2 (Saltbucket Shore, the boardwalk, Long Spoon Pier, the Spokewheel, the Bathtub Queen, the Saltwater
and the Saltcut, tubing and water-skiing, the Lay-By, Dunelow).
Branch: `review/R2-A`, based on `upstream/gta-batch-3b` (HEAD 2271ad7a, all fix epics merged).
Method: read SOUL.md, the review README, decisions GR1–GR10, D14, D15 and D58, round-1 `G3-coast.md`, `fix-plan.md`
(rows G3#1–#32 and "Carried over"), and the result.md of FX11, FX06, FX01, FX18 and FX19. Checked each claim in code.
Took 35 screenshots with `tools/gta-shots.mjs` against the shared dev server on :5531 (desktop 960x600, `?time=night`,
phone 390x844 and 844x390), at the round-1 spots where possible. Three small puppeteer scripts (in my scratchpad, not
committed) drove real play:
- renting skis at the Last Tube and riding Driftwood's tow (`d01-ski-*`);
- one full Spokewheel ride from the E prompt to the set-down (`e01`–`e04`);
- walking onto the wheel's boarding platform (`e05`).

Also ran:
- `gta-touch-check` at the boardwalk and the Last Tube, 390x844 and 844x390: no overlaps.
- The headless quest sim for the four coast quests: 4/4 pass, no findings.
- `vitest run src/coast src/tubing src/boatTraffic.test.ts`: 19 files, 117 tests pass.

Not done:
- Collision (CX1 audits it).
- Listening to the ambience (headless).
- Standing on the Queen's deck: both tools spawn at terrain height, so the deck crew is checked only by `life.test.ts`.
- The m43 scene.
- Perf.
- zfight (the machine is loaded).

The weather schedule was rain during most day shots, so the light is flatter than round 1's.
Shots: `shots/R2-A/G3/` (git-ignored, local).

## Verdict

The fix round did a great deal and the coast now reads as a seaside town:
- sand under the boardwalk, dunes, marram grass and a fence;
- a 30 m promenade with 0.3 m boards, bunting, rides and strollers;
- dressed stalls with keepers;
- a daymark at the Saltcut, the X on the treasure beach, and beach scenes along the strand;
- lit bunting and light pools at night;
- a standing skier;
- a Spokewheel ride that runs end to end, rings the bell and unlocks Full Circle.

The charm is still there: the signs' voice, and new lines like "Two acorns to see the sea. I live next to it."

The one new blocker is the Spokewheel's boarding platform. It is a 0.72 m solid slab, and Marram, the boarding
player and every rider set down after a ride stand inside it up to the hat. The other remaining problems are pieces of
the landmark joke that still do not read:
- the bucket is a floating hoop over two kerbs;
- the pier is a railed walkway from the beach, not a spoon;
- out on the water the sea still shows big beige "sandbar" patches.

---

## Round-1 findings: status

| ID | Title | Status | Evidence |
|---|---|---|---|
| G3#1 | Everyone walks 22 cm inside the boardwalk planks | **resolved** | `a02-bwmid`, `b02-pickle`, `b04-office`, `p01-phone-bw`, `p02-land-bw`: boots on the planks. Sal and the keepers stand on the deck. `boardwalk.test.ts`. |
| G3#2 | Reel Ruth buried under the spur; deck residents cannot stand on decks | **resolved** | `g01-ruth-bilge`: Ruth stands on the handle at the west rail, with her mustard sou'wester. The Queen's crew (Mopsy, Pru) is checked only by `life.test.ts` (the tools cannot spawn on the deck). The same defect is now at the Spokewheel platform, see **N1**. |
| G3#3 | Driftwood, Marram, Bilge in 2–3 outfits; Ruth in Driftwood's | **resolved** | `castLooks.test.ts`. `life.ts` uses `CAST.*.look`. Marram's yellow hat in `e05`, Driftwood's teal hat in `a09b`. Ruth is mustard and navy. |
| G3#4 | Bilge loiters on the dunes, 100 m from her ship | **resolved** | `g01-ruth-bilge`: Bilge at the head of the handle (300, 1168) beside the chalk A-board. `life.ts:197` (`surface: 'rooftop'`). |
| G3#5 | No bucket, no dunes, no marram grass; boardwalk on lawn | **partly** | Sand, dunes, marram tufts and the weathered fence are in (`a01-entr`, `b02-pickle`, `h01-bucket-fromdunes`). **The bucket does not read as a bucket.** (a) From the road (`a01-entr`, `h01`), the handle is a grey hoop whose ring ends hang about 1–2 m above two low grey slabs. (b) From the side (`h02-bucket-side`), the handle is a tall grey pole and the spade is a red pole beside it. No wall, lip or round shape says "a giant sunk bucket". FX11 noted the same ("read more as tin wall pieces"). |
| G3#6 | The promenade is a 420 x 46 m empty plank field | **resolved** | `a02-bwmid`, `a04-bwwest`, `p01`, `p02`: 30 m deck, fine boards, bunting on both lamp rows, the helter-skelter and carousel, strollers. |
| G3#7 | Six stalls are one empty booth in six tints | **resolved** | `b02-pickle` ("Ask about the brine. Do not ask what is in the brine."), `b04-office` (LOST PROPERTY, hats). Each stall has a keeper (`stalls.ts`). Keeper placement, see N6. |
| G3#8 | Long Spoon Pier does not read as a spoon | **partly** | `b01b-shipbeach`, `g01-ruth-bilge`, `a07-pierbeach`: from the beach the handle is a pale grey walkway with rails on piles, and the bowl cannot be told apart from it. Close up it is silver (FX11 says the same: "from far out it reads as a pale strip"). |
| G3#9 | The Bathtub Queen reads as a red box barge, dark at night | **partly** | The duck figurehead with its bandana, the Jolly Roger and the dressing lights read well (`b01b-shipbeach`, `c02-night-pier`). From the beach the sails are still nearly edge-on and grey, and the hull side is a flat red slab with one stripe. The roll-top rim does not show from shore height. |
| G3#10 | The sea looks like the loch; streaks read as sandbars | **partly** | From the beach the Saltwater is a deep blue-teal, and no bed shows through the shallows (`b01b`, `a10-beachW`, `a11-headlandE`). **Out on the water** (`d01-ski-1`, `-2`, `-3`) large flat beige patches cover the sea and still read as sandbars or sand flats, at a size you see on every ski or boat run. |
| G3#11 | The shore foam glows at night; constant-width ribbon | **partly** | It is dark at night now (`c02-night-pier`: lit Lambert). By day there is still an even, pale grey band of nearly constant width along the whole shore (`b01b`, `a07`, `a11`). The width noise in `waterMesh.ts:229` is about ±0.7 % of the body radius. |
| G3#12 | The seaside is dead at night | **resolved** | `c01-night-bw` (bunting bulbs, lamp pools), `c02-night-pier` (the Queen's mast lights, lanterns, stern windows), `c03-night-wheel` (rim bulbs). Stalls and the pier are still dark, see N7. |
| G3#13 | Two kilometres of empty beach; quest spots bare | **resolved** | `a11-headlandE` (upturned boat, oars, daymark), `f01-chartx` (X, hole, post, boot), `f02-saltcut`. The west strand past Dunelow is still sparse (`a10-beachW`), which is acceptable. |
| G3#14 | The Queen's Treasure contradicts itself | **resolved** | `f01-chartx`. The chest is at the foot of the bed (`config.ts treasureLocal [-3.8, 2.8]`). The tourists line is only for non-quest steps (`pirateShip.ts:270`). One text leftover, see N9. |
| G3#15 | Plank & Pickle is Sal's in quest text; free ride missing | **resolved** | `coastQuests.ts:90,103` (Gil Brinewater). `spokewheel.ts:208` (free after the gondola quest). |
| G3#16 | "Tubing the Long Spoon" nowhere near the pier | **resolved** | `coastQuests.ts:110` "The Buoy Run". |
| G3#17 | The Spokewheel has no bell, ejects the rider, no leg colliders | **partly** | A full ride runs: E at the platform, the top at 40 s, set down at (−258.5, 1108) facing the boardwalk, "The bell. You may get out now.", Full Circle unlocked (`e02`–`e04`). The bell, queue rope, stool, fare tin and signs are in (`e01`, `e05`). Still open: (a) the set-down puts the rider inside the platform slab (**N1**); (b) m43's three bells are not wired (`ringSpokewheelBell` is only ever called with no argument, `spokewheel.ts:210,277`; carried from FX11). |
| G3#18 | The player water-skis sitting down | **resolved** | `d01-ski-1`/`-2`/`-3`: the player stands on the skis behind Driftwood's boat (kind `tow-ski`). |
| G3#19 | The Last Tube turns a blank wall and board to the sea | **resolved** | `a09-lasttube`, `a09b-lasttube-near`: the door faces the sea, the shark fin is on the roof, the price board, "Refunds: stories only.", "I TOW. YOU HOLD ON.", the net and the oars. The hut is still the stock `beach-hut` shape tinted grey (nit, not reopened). |
| G3#20 | Speech bubbles repeat the sign beside the speaker | **resolved** | `life.ts` lines changed. Marram: "Six stalls, six prices, one change-counter. I count it twice." (`e01`). |
| G3#21 | Vignettes use the wrong props | **resolved** | `life.ts:68–188` (dropped candyfloss and gulls, souvenir rack, rope stanchions, wellies). `a04-bwwest` (gulls on the candyfloss). |
| G3#22 | Lost-property sign and hats 20 m apart | **resolved** | `b04-office`: the plate on the counter with the hats in front of it. |
| G3#23 | Lore notices missing | **resolved** | `e01`, `e05` (MARRAM'S WHEEL, THE TOP IS FOR LOOKING, Children free. Gulls not.). Pier and tide-table notices in code (`pier.ts`, `boardwalk.ts:104–112`). |
| G3#24 | Ambient sound thin and patchy | **resolved (not heard)** | `ambience.ts` (surf bed by shore distance, murmur, calliope, creaks). `ambience.test.ts` passes. Not listened to (headless). |
| G3#25 | Minimap sand over lawn | **resolved** | The minimap follows the paint: `a01-entr` (lawn north of the dunes), `a13-dunelow` (Dunelow green). |
| G3#26 | The Saltcut is a straight ditch with a bare mouth | **resolved** | `f02-saltcut`: the bend, reeds, the red-and-white daymark and "Where the Puddle Sea learned to run downhill". Colour seam at the mouth, see N5. |
| G3#27 | The Lay-By is neither at Saltbucket nor a lay-by | **partly** | Tarmac pad and signs ("MIND THE GULLS", "CHIPS") in `f03-layby`. The Dash ends at (0, 1066), the end of the road graph, about 36 m short of the deck and 6 m short of the sign FX18 aimed for (FX18 carried this over). It now runs under the bucket handle, which is a nice touch. |
| G3#28 | Dunelow prices in pence; unreadable board | **resolved** | `hamletDunelow.ts:169` "HIRE 1 ACORN". Notice spot per FX01. A second hire sign stands on the beach, see N11. |
| G3#29 | Beach dressing looks stamped | **resolved** | `a04-bwwest`, `c03` (huts at different spacing and yaw, one set back). `boardwalk.ts` hand-placed groups. |
| G3#30 | Sea traffic is inland boats; the Saltcut cruiser runs at the Queen | **resolved (test)** | `boatTraffic.test.ts` (the Saltcut run ends at (450, 1330); the smack on z 1560). The smack was not caught in a shot. |
| G3#31 | Pier tour text and spot disagree; no patrol | **partly** | The spot and text agree: (300, 1250) on the bowl by the gangplank (`coastQuests.ts:164`). The step still says "Draw the Hat Watch patrol off", but no patrol boat or gnome appears (FX11 carried the dinghy over, "could"). |
| G3#32 | Stale placeholder constant | **resolved** | `grep COAST_UNLOCK_AFTER` finds nothing. |

---

## New findings

### N1. The Spokewheel's boarding platform is a solid 0.72 m slab, and Marram, the boarding player and every set-down rider stand inside it — **blocker**, *craft*
- **What:**
  - The `spokewheel-stand` prefab has a platform box (`d [0.7, 0.05, 0.6]` at z +0.55, scaled by S = 14.4). That makes a 10 x 8.6 x 0.72 m block in front of the wheel, centred at about (−260, 1108). It is not a walkable deck.
  - Marram Teaspoon (`life.ts:205`, (−256, 1110), no `surface`) is buried to her hat (`e05-walk-onto-platform`).
  - A player who walks onto it from the east stays at terrain height inside the slab (y −3.57 before and after, `e05`). The camera sits at deck level, and the bell, stool and front stanchions stand on the sand below the deck edge.
  - After a full ride, `player.respawn` sets the rider down at `heightAt` = inside the slab, so only the hat shows (`e04-wheel-setdown`). This is the end of every ride, right under the "Full Circle" toast.
- **Where:** `packages/prefabs/src/catalog/gta-coast.ts:100` (the platform box). `games/gnome-theft-auto/src/coast/spokewheel.ts` (`installSpokewheel`, `spokewheelSetDown`, ride end at about line 272). `coast/life.ts:205` (Marram). The dressing (`prop(...)` rope, stool, fare tin, bell) in `spokewheel.ts`.
- **Why:** G3#1 and G3#2 (D58), the same "people sunk into the deck" blocker, moved to the coast's second showpiece. Every rider sees it.
- **Fix:** Pick one:
  - (a) Register the platform top as a walkable rooftop (`addRooftop`, like the boardwalk, at `groundY + 0.05 * S`). Give Marram `surface: 'rooftop'`. Put the bell, stool, fare tin and rope queue on the deck top. Set the rider down with `groundAt`, or by teleporting to the deck y. Add a step or ramp on the queue side.
  - (b) Cheaper: flatten the prefab's platform to about 0.15 m so it is a kerb you step over.

  Add a test like `boardwalk.test.ts` (groundAt at the board = platform top). CX1 audits walking *through* things; this one is standing height, as in G3#1.

### N2. Outside the town the beach backs onto mown lawn along a ruler-straight seam — **polish**, *craft*
- **What:** Sand is painted for |x| ≤ 460 from z 1000. Past that, the strand is a narrow sand strip with bright lawn behind it on a straight east-west line. The minimap shows the same hard band. There are no dunes or marram at the west strand (`a10-beachW`). At the east end (`a11-headlandE`) marram stands on the lawn edge. D14's dune band is specced for x −1000..1000, but the stamps are not visible past the town.
- **Where:** terrain paint for `south-shore` (`terrainPaint.ts` plus the Wasm kernel), the dune stamps in `south-shore.level.json`, `coast/dunes.ts`.
- **Why:** The first thing you see walking or driving along the coast past Dunelow. A straight paint line is the "unfinished" read that the round-1 fixes removed from the town.
- **Fix:** Feather the sand edge with noise (FX06's `finishPaint` feather already exists), and widen the sand by 20–40 m in a wavy band. Carry low dune stamps and marram tufts along the strand at a lower density. Or end the lawn at a weathered fence line, as in the town.

### N3. The ski and tube wake is a trail of hard-edged translucent squares — **polish**, *craft*
- **What:** Behind the skier, the wake is drawn as a row of flat pale quads with sharp corners (`d01-ski-1`, `d01-ski-2`). It reads as tiles laid on the water.
- **Where:** `src/wake.ts` (shared with boats; G7 owns vehicles). Most visible on the coast, where the headline activity puts it at the centre of the screen.
- **Fix:** A soft-edged texture (a radial or V gradient) on each wake quad, alpha faded by age, and overlapping quads blended into a ribbon.

### N4. Out on the water the Saltwater is covered in big beige patches — **polish**, *craft* (this is G3#10 left over, listed so it is owned)
- **What:** In every ski shot the sea is mottled with large flat sand-coloured blotches 10–40 m across (`d01-ski-1..3`). From the beach they are less obvious. They look like the "white crests" band of the Saltwater texture tinted by the sky.
- **Where:** `src/waterMesh.ts` (Saltwater texture, crest band), `config.ts` `WATER.bodies['water/saltwater']`.
- **Fix:** Make crests white or blue-white, at most about 3 m wide, and broken. Or drive them from wave height (only on crests) instead of a static texture.

### N5. The Saltcut's green water meets the blue sea with a hard rectangular seam — **nit**, *craft*
- **What:** At the mouth, the Saltcut ribbon's pale loch-green water overlaps the Saltwater's blue as a flat, sharp-edged quad (`a11-headlandE`, right of the daymark; `f02-saltcut`).
- **Where:** `waterMesh.ts` (path ribbon versus body colour), water path `saltcut`.
- **Fix:** Fade the ribbon's alpha over its last 30 m into the sea, or give the Saltcut the Saltwater colour from the bridge south.

### N6. Stall keepers stand beside their booths, not behind the counters — **nit**, *craft*
- **What:** Gil Brinewater stands to the left of Plank & Pickle (`b02-pickle`), and Penny Stubbs beside Marram's Office under the lamp (`b04-office`). The counters are empty of people, and the wares (barrel, cone buckets) are small at walking distance.
- **Where:** `coast/stalls.ts` keeper positions.
- **Fix:** Stand each keeper inside the booth behind the counter (on the deck surface), facing the promenade. Scale the counter wares up by about 1.5.

### N7. At night the stalls and the pier handle are dark — **nit**, *craft*
- **What:** The bunting and lamp pools light the deck centre, but the six booth fronts and name boards are black (`c01-night-bw`). The 116 m silver handle has no lights (`c02-night-pier`), so the lit Queen floats on its own.
- **Where:** `coast/stalls.ts`, `coast/pier.ts`, `coast/nightLights.ts`.
- **Fix:** An emissive counter bulb or lit name board per stall (night material from `nightLights.ts`). Low bollard or lamp glows every 20 m along the handle and a ring of bulbs round the bowl lip. No real lights needed.

### N8. Name clashes among the new coast residents — **nit**, *craft*
- **What:** **Winkle** Pennant (beach, `beachScenes.ts:36`), **Winkle** Dunmore (telescope, `promenade.ts:40`) and **Pennant** Pru (the Queen's lookout, `life.ts:253`) all live on one stretch of beach. "Little Pip" at the carousel shares a first name with the story's Pip Potsworth.
- **Fix:** Rename Winkle Pennant (and her lore entry `winkle-pennant.md`), for example to "Cockle ...". Optionally rename Little Pip.

### N9. The treasure finale still says "under" the bed — **nit**, *craft*
- **What:** The step now says "Open the sea chest at the foot of Bilge's bed", but the outro says "Under my own bed, the whole time" (`coastQuests.ts` outro).
- **Fix:** "At the foot of my own bed, the whole time."

### N10. The Spokewheel turns edge-on to the promenade and the road — **polish**, *spirit*
- **What:** The wheel turns in the x-y plane, so its face looks south to the sea and north to the dunes. From the boardwalk, where most players stand, and from the spur road it is a thin dark line on a stand (`a04-bwwest`, `c03-night-wheel`). The night bulbs then read as a vertical stripe. Face on, it shows only from the beach and the water.
- **Why:** A seaside wheel is the town's postcard. It now reads best from the sea, which may be the intent (the gondola view is over the water).
- **Fix (decider):** (a) Keep it as it is (best gondola view, faces the sea). (b) Turn the wheel about 45° (yaw on the stand and `gondolaPos`) so it shows three-quarter to both the promenade and the sea. The angle stays a pure function of `waveTime`, so online sync is unchanged.

### N11. Dunelow has two deckchair hire signs with different jokes — **nit**, *craft*
- **What:** "DECKCHAIRS / HIRE 1 ACORN / Falling over included" in the village (`hamletDunelow.ts:169`, (−566, 1058)), and "... (Chairs not responsible for gulls)" on the beach (`beachScenes.ts:218`, (−619, 1160)), 100 m apart.
- **Fix:** Keep the beach stand (it has the attendant and chairs). Change the village sign to point to it ("DECKCHAIRS: ON THE BEACH. Falling over included.").

---

## Counts

Round-1 findings (32):

| Status | Count | Findings |
|---|---|---|
| resolved | 24 | |
| partly | 8 | #5, #8, #9, #10, #11, #17, #27, #31 |
| open | 0 | |
| regressed | 0 | |

N1 is the same defect class as G3#1 and G3#2, but on a new surface. G3#1 and G3#2 themselves stay fixed.

New findings (11):

| Severity | craft | spirit | total |
|---|---|---|---|
| blocker | 1 (N1) | 0 | 1 |
| polish | 3 (N2, N3, N4) | 1 (N10) | 4 |
| nit | 6 (N5, N6, N7, N8, N9, N11) | 0 | 6 |
| **total** | 10 | 1 | 11 |

For the decider:
- **N10**: whether to turn the Spokewheel so it shows to the promenade, or keep it facing the sea.
- Under G3#5, how far to take the bucket. Recommended: a continuous galvanised wall about 2–3 m proud with a rolled lip all round, the road passing through a cut in it, the handle's feet in lugs on the rim, and the spade showing its blade and D-grip. Without these, D14's "the town's name is the object" is not met.

Most important next: N1 (blocker), the bucket (G3#5), and the sea's beige patches out on the water (G3#10 / N4).
