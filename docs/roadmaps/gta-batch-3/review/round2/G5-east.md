# G5 The east: editorial review, round 2

Editor: R2-B. Branch `review/R2-B` = `upstream/gta-batch-3b` (after FX04, FX06, FX14, FX23 and the hotfixes). Checked
against `review/G5-east.md`, the G5 rows of `fix-plan.md`, `fix/FX14/result.md`, the G5 rows of FX04/FX06 and the
carried notes at the end of `fix-plan.md`. Dev server on :5532; screenshots under `review/shots/R2-B/g5/` (git-ignored;
desktop 960x600, two at `?time=night`, one `?interior=uni-lecture`). Collision was not reviewed (CX1 owns it). Not done:
a lap of Rutbottom, a drive off Dean's Leap, m41/m42/m45/m46 played through, a real phone.

## Verdict

The east got the biggest lift of the three groups. Rootwell now has a front door (the lettered iron arch), a quad with
trees, a Clod with a face, a domed observatory that reads from the campus, folded pinwheel sails, a Field Station where
there was nothing, and a Rutbottom whose pits show the HOA's tape. The Anthill lost its grey crown. What is left is
night lighting (the quad and the runway are still dim), the hard-edged ground paint that shows on every slope, and two
small things the parallel fix epics did to each other: the Pinwheel Ridge crest is now a green rectangle in the white
north, and two quad students share names with two hunter camps.

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G5#1 Anthill grey crown (blocker) | resolved | `mound.png` (1180, 20): earth flank rising to a rounded shoulder, no rock band; `leapside.png`: the summit is gravel and earth; `mound.test.ts`, `terrainPaint.test.ts` |
| G5#2 Rutbottom rock walls | resolved | `stands.png` (1215, -560): the raised corner is a grassed bank with bales on top, no rock |
| G5#3 blocky dirt and gravel edges | partly | FX06's feather wobbles borders by a cell, but they are still 2 m stairs: the Anthill's foot (`mound.png`, `leapfront.png`), the summit (`leapside.png`), the Pinwheel flank (`pinwheel.png`, `pinfar.png`). Shared fix proposed in G4 round 2 N2 |
| G5#4 featureless Anthill flanks | resolved | `mound.png`: tufts across the flank, a worn ant path climbing it; `moundDressing.test.ts` |
| G5#5 Dust Flats seam | resolved | `flats.png` (850, 60): ragged sand-to-grass band, cacti and dry grass, the IRRIGATED sign |
| G5#6 Field Station (D17) | resolved | `fstation.png`: hut, weather mast, plots, sign on two legs; `eastEdge.test.ts` |
| G5#7 quad too big and empty | resolved | `quad.png`: avenues and shade trees break the lawn up; `quad.test.ts`, `life.test.ts` (11 students at `QUAD_SPOTS`) |
| G5#8 Clod black wall | resolved | `clodback.png`: pilasters, "THE CLOD" fascia, gateway, posters, hatches. Still a dull olive grey at noon (nit, N5) |
| G5#9 blank backs and edges | resolved | `gate.png`: railings run both ways from the gate; `grounds.test.ts`, `buildings.test.ts` |
| G5#10 plain gate | resolved | `gate.png`: wrought-iron arch lettered ROOTWELL UNIVERSITY, stone plates, the centre line stops at the gate |
| G5#11 Tilth Hall unreadable | resolved | `intlecture.png`: from the door you look down the aisle to the lectern and the lit board "THE PHYSICS OF GNOMES" |
| G5#12 the bell (D23) | resolved (code) | `bellPause` in `campus/life.ts`; `life.test.ts`. Not seen live |
| G5#13 dark campus at night | partly | `nquad.png`: a few warm windows and lamp heads, but the quad is still a black field with no light pools. FX14 said the same |
| G5#14 Bedstraw door | resolved (FX14 worker shot) | not re-shot |
| G5#15 sugar store hard to find | resolved (code) | finger sign and trail; `story.test.ts` |
| G5#16 empty car park | resolved (code) | `carPark.test.ts` (five cars, the Dean's in the DEAN bay). Not re-shot |
| G5#17 lodge plate, small cheque | resolved | `campus/types.ts` role "residence and apologies"; `presentation-cheque` 2.4 x 1.1 m |
| G5#18 sundial witch's hat | resolved (FX14 worker shot) | not re-shot |
| G5#19 grey observatory drum | resolved | `obs.png`, `leapside.png`: verdigris dome, dark slit, telescope out of it, door canopy |
| G5#20 Dean's Leap generic (D21) | resolved | `leapside.png`: dark plank ramp on an earth body with yellow chevrons, no cyan; brass plate in `rampSkins.ts`. Its lip end: see N3 |
| G5#21 rent changes nothing | resolved (code) | `observatory.ts:253,325` re-reads the quest save once a second (`campus/questFlags.ts`), so the door opens without a reload; `observatory.test.ts` |
| G5#22 mound lore details | resolved | `observatory.test.ts`; R-267 |
| G5#23 plates float above signposts | resolved | `fstation.png`, `apron.png`: signs on two-leg boards, flush |
| G5#24 bare apron | partly | `apron.png` (1238, 500 facing the apron): from 20 m it is still a grey plain with one plane and a few posts; chocks, lines and carts are too small or too sparse to change the picture |
| G5#25 dim runway at night | partly | `nfield.png`: the edge lights are still pinpricks with no halo; the tower cab is lit. FX14 said the same |
| G5#26 pinwheel rotors (blocker) | resolved | `pinfar.png`: ten pinwheels with four folded triangular sails each, colours alternating |
| G5#27 grey scree, grey masts | resolved | `pinfar.png`: white masts with red bands, grassed crest. The crest is now green inside the white north: see N1 |
| G5#28 sign texts and pronouns | resolved | `windFarm.test.ts`; grep: "PROPERTY OF THE ASSOCIATION", "(IT IS MY CABLE. - R.C.)" |
| G5#29 pinwheel names (D22) | resolved | `windFarm.test.ts` (BIG RED on red); R-266 |
| G5#30 jumps don't throw | resolved (test) | `rutbottomAir.test.ts`: 0.83 s / 0.88 s of air at full Knobbly speed |
| G5#31 smooth track | resolved (test) | `surface.test.ts`, `plan.test.ts`. Not re-shot |
| G5#32 corner names | resolved (test) | `plan.test.ts` |
| G5#33 Impound tape | partly | `impound.png`: six taped lowriders in two rows in the pits. Still open: the m42 quest car itself spawns untaped (`quests/story/42-rutbottom-impound.ts:62`), although Lulu's banter says "Taped up like a parcel. Tear it off"; carried from FX14 and FX23. The s42 stage marks now match the Impound (`s42-rutbottom-impound.ts`) |
| G5#34 gate and empty infield | resolved | `plan.test.ts`; FX14 shot `b-gate` |
| G5#35 pink bike wash | resolved | `plan.test.ts` (tin pail, hose reel, chalkboard) |

Round 1: **30 resolved, 5 partly, 0 open, 0 regressed** (35 findings).

## New findings

### N1. Pinwheel Ridge is a green rectangle inside the white north
- **What:** From the north band road below the ridge (`pinfar.png`, 850, -1060) the ground is snow, and the crest is
  bright grass and meadow with dirt patches, cut off in hard stepped edges. FX12 made Snowcap Rise white (D12), and
  FX14 answered G5#27 ("the ridge is grey scree") by painting the whole wind-farm site plus 10 m grass, "never gravel,
  snow or ice" (`terrainPaint.ts:119-120,155`). The two fixes met on the ridge and left a lawn on top of a snowfield.
- **Where:** `terrainPaint.ts` `eastGroundRules` (Pinwheel crest); `landforms/northHighlands.ts` (the Rise paint).
- **Why:** G5#27 was about grey scree, not about snow. A green strip across the white skyline reads as a paint error
  from the whole north, and it breaks D12's rule that only Capwood and Mittenholt are thawed (each with a reason).
- **Fix (decider):** (a) snow on the crest like the rest of the Rise, wind-scoured: thinner snow with grass tufts and
  the bent-grass props poking through, bare ground only round the plinths and along the cable trench; or (b) keep the
  green and give it a reason in the lore (the pinwheels' wind blows the crest clear), with a frost ring like Capwood's
  instead of a hard edge. I lean to (a): it keeps the north one picture.
- **Severity:** polish · **Type:** spirit

### N2. Two quad students share names with two hunter camps
- **What:** FX14 named the quad students Eyebright and Knapweed (`campus/life.ts:108,114`). FX15, running at the same
  time, renamed two hunter camps to "Eyebright's Shack" and "Knapweed's Tent" (`country/camps.ts:24,66`) to remove other
  clashes. Both are in the lore (`rootwell-quad-students.md`, `hunters-camps.md`).
- **Why:** the same class of defect as G6#27 and G10#27, created by the fix for it. Raised once, in the G6 file
  (N2), because FX15 made the later rename; counted there.
- **Severity:** see G6 round 2 N2.

### N3. Dean's Leap is a blank 6 m slab from the landing side
- **What:** From the north (`leapnorth.png`, 1238, 100, looking back up at the summit), the ramp's lip end is a flat dark
  brown rectangle standing over the summit edge, taller than the observatory drum. Nothing shows it is a ramp: no
  trestle, no planks, no underside. Seen from the side (`leapside.png`) it reads well.
- **Where:** `rampSkins.ts` (the `deans` skin's end faces); the ramp body.
- **Why:** this is the face the campus sees: the Anthill is the east's skyline, and the leap launches toward the quad.
- **Fix:** open the underside under the lip: two timber trestles and cross-bracing instead of a solid end, and plank
  ends on the lip face. A small "LANDING: OPTIONAL" board already exists; hang it on the trestle.
- **Severity:** polish · **Type:** craft

### N4. Rootwell's night is still the darkest place on the map
- **What:** G5#13 and G5#25 are both still partly done (`nquad.png`, `nfield.png`). Taken together: arriving at night,
  the campus and the field read as black fields with a few dots. The m46 night flight and the observatory quest both
  play here. Kept as one note rather than new findings; see those rows.
- **Severity:** counted under G5#13 and G5#25 (polish).

### N5. The Clod's new back is olive grey at noon
- **What:** the "pale stone" back with pilasters (`clodback.png`) renders as a flat khaki grey with no stone texture,
  even in noon light. FX14 noted "in north light it still reads darkish".
- **Where:** `rootwell-grandstand` back material.
- **Fix:** a warmer, lighter stone (like the gate pillars), a stone-course texture or block lines, and a lighter cornice.
- **Severity:** nit · **Type:** craft

## Counts

- Round 1: 30 resolved, 5 partly (#3, #13, #24, #25, #33), 0 open, 0 regressed. #27 is resolved; N1 is its follow-on.
- New: **0 blockers, 2 polish (N1, N3), 1 nit (N5)**. N2 is counted in G6; N4 is a note.
- Spirit questions for the decider: **N1** (Pinwheel Ridge: snow-scoured crest or a green crest with a reason).
