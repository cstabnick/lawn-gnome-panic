# G10 Story acts I–II: editorial review, round 2

Editor: R2-D. Branch `review/R2-D` = `upstream/gta-batch-3b` (after FX05, FX07, FX08, FX21, FX22). Checked against
`review/G10-story-1-2.md`, `fix/FX22/result.md`, the G10 rows of FX05/FX07/FX08 and the carried notes in `fix-plan.md`.
Evidence: source greps (file:line below), `npm run cutscene-report` (`CUTSCENE_REPORT=1`, Story A 97 scenes / Story B 120
scenes, 0 faults), `comms.test.ts` + `unlocks.test.ts` + `foundersGreenNames.test.ts` + `quests/story/*.test.ts`
(5 files, 37 tests pass), the story quest-sim suite (see G12 file, "Checks"), and scene frames from `?cutscene=<id>` on
:5534 in `review/shots/R2-D/` (git-ignored). Not done: a playthrough on a real save, a real phone.

## Verdict

The round-1 fix pass landed. All four blockers are gone: #15 is told in order (plan, then keys, then rehearsal), the
Green is "the condemned blocks by Gnorwin Park" until #15, Pip's bench line is a lit golden-hour close-up of his face,
and #35's reveal is spent once. Almost every polish item is visible in the text. What is left is small: one carried
name clash (Old Burdock), a new clash the two rename passes created between them (Grommet), side-quest scenes on these
beats that were never put under the GR6 face rule, and a few stale strings outside the story files (radio, stage
metadata, the W19 prop).

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G10#1 #15 told backwards | resolved | `m15-founders-boot.ts` parade-permits-intro: Tattler, "three blocks by Gnorwin Park", "Okay, hear me out." / "...Yes.", then Hedda and the keys; doneText `quests/story/15-founders-boot.ts:155` "Tribunal adjourned. Three blocks saved as a park, and Vesper knows your hat." |
| G10#2 Founders' Green before #15 | resolved | `foundersGreenNames.test.ts` passes; no "Founders' Green" in any pre-#15 scene (grep of `m0*`, `m1[0-4]*`, `ch1*`: only ch1d's #15 outro); #9 "behind the HOA hoarding" + "They want the bowls flat by Trim Day.", #14 "Last season, chief." |
| G10#3 #14 sincere beat behind the hat | resolved | `shots/R2-D/drainpipe-court-outro-15.5.png`: Pip's face fills the close-up at golden hour; `-28.5.png` the two on the bench from the front, no ambient double (they sit on the seat's front edge, legs clear of it: not raised) |
| G10#4 #35 reveal spent twice | resolved | "Two of us had the number" gone; `m35-salvage-raid.ts` p2-mid ends on "Nobody else had it."; #33's "The code is mine" stands |
| G10#5 Vesper "does not negotiate twice" | resolved | `ch2b.ts` "Porcelain does not ask twice. It invites."; `21-penthouse-viewing.ts` Granny's "Count the guards. Touch nothing." |
| G10#6 no penthouse / key prop | resolved | roof garden (FX05), `interiors/showcase/flat3b.ts:58 keyHangs()` hangs the key on choice A (FX08) |
| G10#7 "Okay, hear me out" x7 | resolved | grep: m15 (act I), m22 (act II), m46 (act III), m54, ch4b "Okay, okay." (#57, D56), ch5 Tansy: exactly D57 |
| G10#8 spoken "Previously:" | resolved | `PREVIOUSLY_ALLOW` empty (`comms.test.ts:58`); journal lines in `quests/story/previously.ts`; #32 points at #25 |
| G10#9 every briefing ends on a fee | resolved | `FEE_ALLOW` empty; grep of rows 02-35: spoken sums only in #2, #11 (Brenda's toll is story), #21 "for your time", #13 "pays in meals" |
| G10#10 jammer never paid off | resolved | `15-founders-boot.ts:184` "Hat Watch band is jammed! I did not jam it. Birds!"; #33 line rewritten |
| G10#11 Cam in HOA colours | partly | cast preset olive cap + apron (`cutscene/cast.ts:64`), `CAM_VEST_LOOK` at #21 and #35. Still pale: the W19 freed-Cam prop (`worldChanges/rows/epilogue.ts:12 CAM = { hat: 0xf4f4f8, shirt: 0xc9b99b }`, porcelain white and beige, matches neither look); a dead `TURNCOAT_LOOK` with the old colours in `ch2c.ts:29`; the m62 cell scenes use the apron although R-280 says the vest "in every scene from #35 on" (carried by FX22). See new finding N2 |
| G10#12 nobody remarks Cam works for the HOA | resolved | `m30-cams-big-night.ts` "Tips. For the entry."; `30-cams-big-night.ts` "Tips are tips." |
| G10#13 #12 vs #6, the photograph | resolved | `m12-quarter-inch-at-home.ts` "spoke properly at a funeral"; `12-quarter-inch-at-home.ts` "The taller holds the ruler" |
| G10#14 "Eleven permits, ten signatures" | resolved | "Three permits. Three signatures." in `m28-sibling-rivalry.ts` and `28-sibling-rivalry.ts` |
| G10#15 Granny's silo | resolved | `m31-granny-cracks.ts` "Not the one in the yard, sugar. His." |
| G10#16 #34 party 19 quests late | resolved | `m34-forty-seven-wrenches.ts` "The Tattler printed it!"; "The Green is open" gone |
| G10#17 act II taxi service | resolved | #33 barrow-buggy checkpoints tow, #34 one passenger leg + cab + HOA van crack + chase-follow, #10 at the Underspan heaps; story quest-sim (G12 file) |
| G10#18 combine as every job's vehicle | resolved | #15 getaway `vehicleKind: 'zero-turn'` (`15-founders-boot.ts:147`); #25 barrow buggy to the canal mooring. Stale stage data, see N4 |
| G10#19 Grand Combine forgotten | resolved | `m13-diner-on-route-south.ts` "low-loader"; `m10-under-the-span.ts` "Somebody's ordering blades by the thousand." |
| G10#20 #5 why can't Cam deliver it | resolved | `m05-sweepers-wages.ts`, `05-sweepers-wages.ts:60` "I cannot hand it to her. You do it." |
| G10#21 #30 relay | resolved | `30-cams-big-night.ts:106,109` |
| G10#22 three bikes vs two | resolved | `ch1.ts` "Two Cloverfield farmers. Two bikes" |
| G10#23 chapter cards vs acts | resolved for acts I–II | `ch1d.ts:199` "END OF ACT I", `ch2.ts:55` "ACT II — TURF & DEW", `ch3.ts:184` "ACT III — COLD CLAY, FAR EDGES". The later cards were not brought in line (G12 round-2 N1) |
| G10#24 side quests unlock out of order | resolved | `unlocks.ts:43` embargo after m11, `:72` fugitive after #23, croft deed after #32; `unlocks.test.ts` passes |
| G10#25 act I last image in the rain | resolved | `shots/R2-D/founders-boot-outro-2.png`: dry dusk, ten extras on the arena floor and tiers, bunting over the ribbon |
| G10#26 Pip never says "Fescue" | resolved | `m14-drainpipe-court.ts` "Back in Fescue, everything is already built." |
| G10#27 generic names clash | partly | renames landed (`chapter1.ts:85,154`, `chapter2.ts:58,77`, `07-even-estates.ts:19`, `28-sibling-rivalry.ts:35`; NPC pools cleaned). "Old Burdock" (court regular, `court/life.ts`) vs Head Ranger Burdock Haybright still stands (carried). New clash from the fixes, see N1 |
| G10#28 units and scale | partly | quest and scene text fixed ("a boot the size of a shed"); Turfton FM still says "thirty-foot papier-mache Boot Float" twice (`radio/content.ts:323,364`), the bulletin of this very beat |
| G10#29 small context slips | resolved | #9 step 1 John's; `22-off-air.ts` "The Elder asked for him."; `24-the-burrow-door.ts:71` "he carries the Burrow's post" |
| G10#30 banter and money formatting | resolved | quoted banter, "Acorns" capitalised in the rows touched (one lowercase "acorns" left in `13-diner-on-route-south.ts:71`, Tansy's "not acorns": nit, not re-raised) |
| G10#31 "Tuesday" | resolved for acts I–II | #9 "one Thursday", #31 "since Thursday". Act IV reintroduces throwaway Tuesdays, see G12 round-2 N5 |

Round 1: **27 resolved, 3 partly, 0 open, 0 regressed** (31 findings; G10#23 and #31 count as resolved for this group's
rows, their act IV echoes are raised in G12).

## New findings

### N1. Two HOA heavies are now both called Grommet
- **What:** FX22 renamed #4's enforcer "HOA Enforcer Grommet" (`quests/chapter1.ts:85`) and FX24 renamed #62's guard
  "Lockup Guard Grommet" (`quests/story/62-cams-cell.ts:46`) to fix G12#27's Rivet clash. Both fixes took the same
  name, so the clash G10#27 and G12#27 removed is back, across acts.
- **Where:** the two lines above.
- **Why it matters:** the round-1 finding was exactly this (generic heavies sharing a name); a player who cracked
  Grommet in act I meets him as a lockup guard in act IV with no reason given.
- **Proposed fix:** rename #62's guard (e.g. "Lockup Guard Shim") or make it a gag on purpose ("Grommet. Transferred.
  Again." on the target hint).
- **Severity:** nit · **Type:** craft

### N2. The freed-Cam prop on Founders' Green wears neither of Cam's looks
- **What:** W19's Cam (`worldChanges/rows/epilogue.ts:12`, used at line 36) is built with `{ hat: 0xf4f4f8, shirt:
  0xc9b99b }`: the porcelain-white cap and beige shirt that G10#11 removed from Cam. R-280 gives him an olive cap and
  an apron, or the beige vest (olive cap) from #35 on. The comment on line 11 still says these are "Cam's colours
  (cutscene/cast.ts 'turncoat cam')", which is no longer true.
- **Where:** `worldChanges/rows/epilogue.ts:11-12`; also the unused `TURNCOAT_LOOK` in `cutscene/scenes/story/ch2c.ts:29`.
- **Why it matters:** the epilogue is the last place the player sees Cam, sweeping the Green after the choice. If he
  is in Vesper's porcelain white there, the costume says the opposite of "freed".
- **Proposed fix:** build the prop from `CAST['turncoat cam'].look` (apron: he is back to sweeping) or `CAM_VEST_LOOK`
  if the ruling wants the vest; delete `TURNCOAT_LOOK` in ch2c. One line in R-280 on which look the epilogue uses.
- **Severity:** polish · **Type:** craft

### N3. Side-quest scenes on these beats still show the backs of heads
- **What:** the GR6 key-frame rule (`KEY_FRAME_STRICT`) was applied to every story scene, but not to the side quests
  unlocked on act I–II beats. The cutscene report's "Key frames" list still has: `sq-castaway-drydock-intro` (4: every
  player line from 78°), `sq-castaway-drydock-outro` (1), `sq-porcelain-blues-intro` (2: Clara's "Do not answer it. It
  knocks once. Then it waits." at 86°), `sq-porcelain-blues-outro` (1), `sq-fescue-fugitive-hollow` (5: every
  Bracken line at 92°, incl. "Sit by the fire and be forgiven."), `sq-big-lou-embargo-intro` (2: the Mayor),
  `sq-grid-truthers-intro` (2), `sq-mulch-pyramid-intro` (1).
- **Where:** `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts`, "Key frames"; `cutscene/scenes/side/*`.
- **Why it matters:** the round-1 rule was "sincere beats need faces" (D49). The fugitive hollow is Bracken's
  forgiveness scene, and Clara's porcelain-blues lines start her thread that pays off in #66: these are not throwaway
  scenes, and the side quests are where the player spends act II's spare time.
- **Proposed fix:** re-block those eight scenes to pass `keyFrameFaults` (swing the singles to the speaker's facing
  side, as FX05 did for m41/m43) and add them to `KEY_FRAME_STRICT`.
- **Severity:** polish · **Type:** craft

### N4. Stale #15 strings outside the story files: the radio's "thirty-foot" boot and a getaway combine in the stage data
- **What:** (a) Turfton FM's two Trim Day bulletins still say "Gnorwin Clayfoot's thirty-foot papier-mache Boot Float"
  and "a thirty-foot papier-mache boot" (`radio/content.ts:323,364`): the unit G10#28 removed from the quest. (b) The
  #15 stage (`quests/stages/turftonB.ts:181,186`) still declares `amphitheater-exit` as a `'combine'` "getaway Combine"
  and an `amphitheater-getaway` path of kind `combine`, while the quest now uses Pip's Zero-Turn.
- **Where:** as listed.
- **Why it matters:** (a) is heard right after the act I climax, the moment the fix was for. (b) is staging data the
  scene and sim tooling read; it documents a vehicle the quest no longer uses.
- **Proposed fix:** "a papier-mache Boot the size of a shed" in both bulletins; stage `kind: 'zero-turn'`, "Pip's
  getaway Zero-Turn".
- **Severity:** nit · **Type:** craft

### N5. #22's journal line says the player refused the penthouse, after a choice that may have pocketed its key
- **What:** `quests/story/previously.ts:31` (m22): "You refused the penthouse and left the city." #21's option A is
  "Pocket the key" ("The key goes in your pocket. A key will hang in flat 3B."), and FX08 now hangs that key in the
  flat. For an A player the recap reads as wrong.
- **Where:** `previously.ts:31`; `quests/story/21-penthouse-viewing.ts:44-53`.
- **Why it matters:** the only choice in act II, and the journal contradicts one of its two answers the next quest.
- **Proposed fix:** a line true for both: "You toured Vesper's penthouse, said no to living in it, and left the city."
- **Severity:** nit · **Type:** craft

## Counts

Round 1: 27 resolved, 3 partly (G10#11, #27, #28), 0 open, 0 regressed.
New: **0 blockers, 2 polish (N2, N3), 3 nits (N1, N4, N5)**. All craft.
Spirit questions for the decider: none.
