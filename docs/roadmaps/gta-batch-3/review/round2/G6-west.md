# G6 The west and the wild: editorial review, round 2

Editor: R2-B. Branch `review/R2-B` = `upstream/gta-batch-3b` (after FX01, FX02, FX03, FX06, FX15, FX16, FX19 and the
hotfixes HB1-HB3). Checked against `review/G6-west.md`, the G6 rows of `fix-plan.md`, `fix/FX15/result.md`,
`fix/FX16/result.md`, the G6 rows of FX01/FX02/FX03/FX06/FX19, `fix/HB2/result.md` (golf) and the carried notes at the
end of `fix-plan.md`. Dev server on :5532; screenshots under `review/shots/R2-B/g6/` (git-ignored; desktop 960x600, four
`?interior=` shots) and `review/shots/R2-B/touch/` (golf at 390x844 and 844x390). Collision was not reviewed (CX1 owns
it). Not done: a full round of golf, a night pass, quests m25 and m47-m51, the croft's owned state, a real phone.

## Verdict

The west kept its writing and got its places. The Unmown is finally unmown: the Long Meadow is a straw field of
chest-high grass, Oldroot is a wood, Reedmere's hide sits on the water, Brassknock has a back you can go round, and the
moles' rooms are the warm, round, lamp-lit burrows the lore asked for. Hedgeworth lost its mud mounds and you can see
the Drip from the 6th tee. What is left is the open country: between the set pieces it is still mostly mown lawn, the
new dry-stone walls (the most repeated object in the region now) read as stacked painted boxes, and the ghost towers
still hang over Windfall Croft. Two small regressions came from parallel fixes: a name clash and a crowd of
Tuesdays.

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G6#1 the Unmown is mown (blocker, D16) | resolved | `meadow.png` (-600, -1495): straw ground, dense 1.2-2 m grass to the horizon; `wood.png`, `reedmere.png`; `unmown/tallGrass.test.ts` |
| G6#2 long signs unreadable (blocker) | resolved | FX01 shared wrap in `textPlate`, `homes/plates.test.ts` (70-char line), `country/trellisSigns.test.ts`; interior signs wrap too (`interiors/kit.ts`). Signs read in `drip.png`, `reedmere.png`, `inttent.png` |
| G6#3 bubbles fill the screen (blocker) | resolved | `waderscircle.png` (inside the camp, near the ring): no bubble over the camera; FX06 hides a bubble within 3 m, at most two at once; Spoonbill moved off the entry line (FX15) |
| G6#4 manor has no back (blocker) | resolved | `manorback.png` (-1150, 75): two rows of windows, servants' door with plate and step, lean-to, gravel apron |
| G6#5 mud mounds in the rough | resolved | `rough.png`, `drip.png`, `touch/golfL.png`: base-less grasses, no `reed-bed` mounds; `yard.test.ts` "no reed-bed" |
| G6#6 placeholder tees | resolved | `drip.png`, `touch/golfL.png`: striped mat with a darker fringe and small markers |
| G6#7 flat course, thin giants | resolved (code) | `planMounds()` 19 low mounds, giants in stands, 3.4 m perimeter hedges; FX16 notes the mounds read subtly from eye height. Not judged beyond that |
| G6#8 Wader's Rest not reedy | partly | `waders.png` (-1020, -640, from the road): the reed "wall" reads as one row of spaced dark tufts with gaps, and the field outside is mown lawn to it; `waderscircle.png`: inside, the gravel spit is a vast, flat, uniform beige plain (about 100 m across) with the circle as a dark blob in it. Better than round 1, but not yet "the only dry patch for a mile" in a reed bed |
| G6#9 Oldroot not a wood | resolved | `wood.png` (-1700, -1318): the Wood Hide with a wall of trees behind it, tall grass round it |
| G6#10 Reedmere Hide far from water | resolved | `reedmere.png`: hide on the shore over the water, reeds, duckboard spur |
| G6#11 stair-stepped trails | resolved (code) | `unmown/trails.test.ts`; soft ribbon on `LAYER.road`. The same staircase is still on every other paint edge: G4 round 2 N2 |
| G6#12 vineyard gate onto lawn | resolved | `vinegate.png`: 4 m gravel path with verges through the arch, rows starting near the gate on the west side |
| G6#13 plates float off boards | resolved | FX01 `signBoard`; `drip.png` (both tee signs flush on two-leg boards) |
| G6#14 Moleman's burrow (D19) | resolved | `intmole.png`: round room of earth segments, decks and Moleman under a warm lamp, records, hat stand, hanging roots. Clipped wall signs: N4 |
| G6#15 Loamdeep tunnel void | resolved | `intloam.png`: earth ceiling, timber arches, lit lamps, woven runner; no black void |
| G6#16 plain tent | resolved | `inttent.png`: centre pole, sloping canvas panels, reed mats, CUPS OWED board. The pink ribbon is on the west wall, out of the spawn view |
| G6#17 sparse murky hall | resolved | `intmanor.png`: cream walls, chandeliers, curtained windows, laid table with bottles and glasses, dust-sheeted chairs |
| G6#18 sky above low interiors | resolved (code) | FX02 `interiors/ceiling.ts` (camera 0.3 m under the ceiling); no sky in any of my four interior shots |
| G6#19 café parasol as umbrella | resolved (code) | new `golf-umbrella-drying` prefab; not re-shot |
| G6#20 Espalier End (D18) | resolved | FX15 shots `espalier-2`, `E1/*`; `hamletEspalier.ts` twelve jittered houses, pear stand. My own shot (`espalier.png`) stood behind a new field wall and mostly shows the wall (N1) |
| G6#21 Burrow Door on a blob | resolved | `burrow.png` (-972, 300): round door set into the mound with earth cheeks, tufts on the dome, signs and molehills |
| G6#22 empty west country (D16) | partly | `westfields.png` (-1150, 285 facing west): the lone oak and bench stand in a wide, evenly mown lawn to the boundary fence; hedgerows and walls are thin lines at the edge. The mow stripes west of x -1000 were carried by FX15 (no stripe source in the west paint). `deerpond.png` is good |
| G6#23 croft not run down | partly | `croft.png` (100, 565): weeds in the beds, the orchard wall with windfalls, long tufts. But the ground inside the fence is still crisp, regular mow stripes, the opposite of "long grass inside the fence" |
| G6#24 the Drip hidden | resolved | `drip.png` (-1290, 932 facing the green): water carry, birdbath and green visible from the tee, reeds only on the banks |
| G6#25 golf strip across the line of play (phone) | resolved | `touch/golfP.png`, `golfL.png`: compact two-line strip with Card/Quit inside it, club badge, Swing; `gta-touch-check` overlaps none at 390x844 and 844x390; tee camera in `golf/view.ts` (FX16) |
| G6#26 see-through towers from the croft | open (carried) | `croft.png`: pale, half-transparent tower silhouettes in the sky over the farm. Carried by FX01 and FX19; `cull.ts` unchanged |
| G6#27 reused names | resolved, with a new clash | FX15 renames (`country/camps.ts`, R-272). Two of the new names collide with FX14's students: N2 |
| G6#28 gnome-sized deer (D20) | closed (no change) | ruled no change; the deer read well at the new pond (`deerpond.png`) |
| G6#29 blustery motes as squares | resolved for weather | FX01 (`weather/render.ts`). The same square points remain in Hedgeworth's sprinkler spray: G4 round 2 N1 (counted there) |
| G6#30 minimap indoors | resolved | no minimap in `intmole.png`, `intloam.png`, `inttent.png`, `intmanor.png` |

Round 1: **25 resolved, 3 partly, 1 open, 0 regressed, 1 closed by ruling** (30 findings; G6#28 closed by D20; the
G6#27 clash is raised as N2).

## New findings

### N1. The west's dry-stone walls read as stacked painted boxes
- **What:** FX15 laid about 970 wall and hedge pieces across the west, and the croft's orchard got a wall. Up close
  (`croft.png`, `espalier.png`, `deerpond.png`) each wall is three regular courses of square-cut boxes in a checkerboard
  of near-black, slate blue and grey, each course the same height, with no coping, no taper and no gaps. It looks like
  a toy brick wall, not dry stone. It is now the most repeated object in the region.
- **Where:** prefab `drystone-wall` (`packages/prefabs/src/catalog/gta-hamlet-kit.ts:159-182`: eleven boxes, three
  tints in a regular pattern).
- **Why:** the west is "the wild" and the lore's dry-stone walls are the texture of its fields. A regular checkerboard
  repeated a thousand times is the opposite of hand-placed.
- **Fix:** rebuild the prefab: stones of varied length and height (0.3-0.7 m), one warm-grey tint family with small
  variation (no blue, no near-black), a slight batter (narrower at the top), a row of upright coping stones, a tuft or
  two of moss. Keep the part count low; vary the yaw and scale per placement in `westCountry.ts` so no two runs look the
  same.
- **Severity:** polish · **Type:** craft

### N2. Two quad students and two hunter camps share names
- **What:** FX15's rename pass (to fix G6#27) gave two camps the names "Eyebright's Shack" (`country/camps.ts:24`) and
  "Knapweed's Tent" (`country/camps.ts:66`). FX14, running at the same time, had already named two quad students
  Eyebright and Knapweed (`campus/life.ts:108,114`). Both sets are in the lore (`hunters-camps.md`,
  `rootwell-quad-students.md`). G10 round 2 found the same kind of clash from parallel renames (Grommet).
- **Why:** G6#27 asked for unique names, and the fix created two new collisions.
- **Fix:** rename the two camps (they are the later rename) to unused plant names (`npm run lore -- find <name>` first),
  update `hunters-camps.md` and R-272. Consider a lore check that fails on a character name used twice.
- **Severity:** nit · **Type:** craft

### N3. "Tuesday" is back in the west, twice in one hamlet
- **What:** D25 says a running gag appears once per place and about three times per region, except planted ladders.
  The Flock's Tuesday rule is planted canon. Outside it, the west now has: Espalier End's notice board
  "HEDGE MEDIATION TUESDAY" and a resident's bubble "... Mediation Tuesday." (`living/hamletEspalier.ts:255,263`, the same
  place twice), and the Unmown rules board "The HOA may visit on Tuesdays" (`unmown/station.ts:15`). The east added
  "IRRIGATED SINCE TUESDAY" (`campus/eastEdge.ts:135`) and a "since Tuesday" for Figwort in the lore. Across the game
  there are 16 "since Tuesday" lines.
- **Why:** the Flock's Tuesday is one of the west's best jokes; the other Tuesdays round it make it a tic.
- **Fix:** keep the Flock's. Change Espalier End's to a different day or none ("HEDGE MEDIATION: ONGOING"), and give
  the Unmown rule another target ("on the first of never"). Leave the east's sign (one per region) and drop Figwort's.
- **Severity:** nit · **Type:** craft (applies D25)

### N4. Two signs in Moleman's burrow are cut by the round wall
- **What:** In `intmole.png`, the plate on the left wall reads "YOU ... G ON ... KER" and the one on the right "FROM ...
  RM. STILL": the new curved earth segments stand in front of parts of both plates. (The "KICK DRUM" sign over the decks reads
  fine.)
- **Where:** `societies/loamdeep/moleman.ts` (sign positions against the ring of 24 segments, r 4 m).
- **Fix:** hang the signs on the segment faces (offset along each segment's normal) or between the root posts, not on
  the old square room's walls.
- **Severity:** nit · **Type:** craft

## Cross-group notes (not counted)

- G9: on entering any interior for the first time, two achievement toasts ("Home Sweet Hovel", "Through the Hedge")
  stack over the top-right Gnomlet buttons on desktop (`intmole.png`, `intloam.png`, `inttent.png`). FX19 carried the
  phone case to FX20.
- G4 round 2 N1 (square points) covers Hedgeworth's sprinkler spray (`golf/life.ts:314`).
- G4 round 2 N2 (hard 2 m paint edges) covers the west's remaining stepped edges outside the trails.

## Counts

- Round 1: 25 resolved, 3 partly (#8, #22, #23), 1 open (#26, could), 0 regressed; #28 closed by D20 (30 findings).
- New: **0 blockers, 1 polish (N1), 3 nits (N2, N3, N4)**. All craft.
- Spirit questions for the decider: none new. (G6#22's "how wild should the west be" was ruled in D16; it is partly
  done, not re-opened.)
