# G12 Story act IV and the lore: editorial review, round 2

Editor: R2-D. Branch `review/R2-D` = `upstream/gta-batch-3b` (after FX05, FX21, FX24). Checked against
`review/G12-story-4-lore.md`, `fix/FX24/result.md`, `fix/FX21/result.md`, FX05's G12 row and the carried notes in
`fix-plan.md`. Evidence: source greps (file:line below), `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts`
(528 tests pass; Story A 97 scenes / Story B 120 scenes, 0 faults; no act IV story scene in the key-frame list),
`npm run lore` (OK, 856 entries), the story quest-sim suite (Checks below), and scene frames on :5534 in
`review/shots/R2-D/` (git-ignored).

## Verdict

The structure FX24 was asked for is there: the finale runs on from part to part at the crossing, Cam's code goes out
over the Combine's own horns, the two endings and Cam's two fates have their own shots, All Hats has nine caps and a
fire that lights faces, and the lore no longer drowns the Combine in a canal. What remains is mostly about the last
two minutes: Cam's beat in the epilogue depends on a world prop that is not part of the scene (and wears the wrong
colours), the cards still say "chapter", throwaway Tuesdays crept back into act IV, a mid-finale save still resumes
without the act IV setups, and the lore status pass flipped only part of what is in the game.

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G12#1 finale parts start at the overlook | resolved | `70a-even-cut.ts:32,56-59`, `70-even-cut.ts:41-44,68-70`: giver `meridian-crossing`, `continues: true`; `64a-all-hats.ts:88-91` (#64 p2) |
| G12#2 Cam's PA code never used | resolved | `m70a-even-cut.ts:320` "Cam's map says it turns at the top"; `:549` "Visitor on de—"; `m70-even-cut.ts:170` "Cam's code. Your own speakers, Mr Thorne." |
| G12#3 choice B contradicted | **partly** | (a) #63 brief, (b) W19 `bulletinB` (`worldChanges/defs.ts:81-83`) and the camShot variants (`ch5.ts:239-277`) landed. But the scene spawns no Cam and no broom of its own: it frames the W19 world prop at `CAM_AT`. In `?cutscene=even-cut-outro-a` the freed shot has no Cam in it (`shots/R2-D/even-cut-outro-a-35.png`: Juniper walking, bench empty), and the left variant's broom is not there either (`even-cut-outro-b-left-37.8.png`). In a real save it depends on W19 being built before the outro, and that prop wears the old pale look (G10 round-2 N2). See N2 |
| G12#4 veteran saves play act IV after the finale | **partly** | chain queue and "Before the Even Cut" framing (FX21, `questSave.ts:78+`). `migrateFinaleSave` (`questSave.ts:56-76`) still resumes an active old finale in p1 with none of the act IV setups (carried by FX21 and FX24) |
| G12#5 same epilogue for both endings | resolved | four variants; `even-cut-outro-a-31.8.png` (Bracken in the clover on the stripe), `even-cut-outro-b-left-32.8.png` (Lulu's lowrider on the lit stripe). B plays at dusk, so its "neon grid" reads as a faint glow: nit N6 |
| G12#6 Combine turns north then comes south | resolved | `69-the-combine-wakes.ts:101` Ernie "Cuts from the top down. ...Down." |
| G12#7 "across the deck" on the road | resolved | p3 text "alongside the Combine"; p2 outro lands the player behind the tail |
| G12#8 row 59 spends the pie line | resolved | spade-truce-outro: no Bracken, Granny or pie lines (`ch4.ts`; only a comment mentions them) |
| G12#9 All Hats leaves out four | resolved | nine pitches; `shots/R2-D/all-hats-outro-23.5.png` "Eight. Nine." |
| G12#10 count in the dark and rain | resolved | `shots/R2-D/all-hats-outro-11.png`, `-23.5.png`: dry, faces firelit |
| G12#11 downtown carries on | resolved | `shots/R2-D/even-cut-hat-22.png`: no traffic or Hat Watch van in frame (`clearArea`) |
| G12#12 Chicory rides and walked | resolved | by phone on the drive |
| G12#13 "By Road" has no convoy | resolved (fallback) | `64-all-hats.ts` p3 "she rides point, the cars went on ahead" |
| G12#14 passenger runs back to back | resolved | #67 ends on foot |
| G12#15 Combine in a canal | resolved | no "canal" in `the-grand-combine.md` / `the-even-cut-incident.md`; R-273 (1) |
| G12#16 lore status markers stale | **partly** | "Planned (batch 3)": 0 left; R-NEW: 0 left. But 367 entries with `games: gnome-theft-auto` are still `status: draft`, against the README's "not yet used by any game" (`docs/lore/README.md:42`); a sample of 8 found 7 in the code by name, e.g. `bracken-pell`, `chanterelle-stook`, `the-anthill`, `the-dewdrop`, `grand-platz` (FX24 flipped only exact-id matches). Carried note "223 marked canon on a loose match" not re-audited here |
| G12#17 old lore voices | resolved | `commander-diggs.md`: no Brass/diesel/bandolier/warning shots; `vesper-thorne.md` no "escaped the Tall House" |
| G12#18 Fort Sandpit's gate | resolved | `fort-sandpit.md:22` "(374, 34) in the south wall"; #54 "the west wall, from the rail" |
| G12#19 R-235 Yarrow's barn | resolved | R-235 (9) "north-east edge" (corrected by R-273 (5)) |
| G12#20 coordinates in "What gnomes say" | resolved for the cited entries | the four cited are fixed. Two more "1200×1200" remain (`crop-duster.md` "Field Notes & Specs", `snail-coach.md` "Loose threads"), not "What gnomes say": not re-raised |
| G12#21 finale doneText old style | resolved | per-ending doneText/endingText |
| G12#22 Hogweed "now sells" | resolved | "Hogweed says he sells…"; price-list line in the lore |
| G12#23 design docs pre-R-234 | resolved | per FX24 (characters.md, outline notes); spot-checked R-273 (10) |
| G12#24 "Tonight, it cracks" at noon | resolved | `m70-even-cut.ts:163` "today, it cracks" |
| G12#25 the Countess's "Previously" | resolved | brief rewritten; journal line `previously.ts:74` does not place her at the overlook |
| G12#26 Tansy's "Go." undone | resolved | `ch4b.ts:145-152` D56 lines |
| G12#27 small line and name nits | resolved, with a new clash | #62's guard is now "Grommet", the same name FX22 gave #4's enforcer: G10 round-2 N1 |
| G12#28 short "war arrives" intros | resolved | report: m69 intro 30.3 s, m67 intro 32.0 s (aim 30–60) |

Round 1: **25 resolved, 3 partly (G12#3, #4, #16), 0 open, 0 regressed** (28 findings).

Carried items checked: m58's barn cameras (N3); Cam's look in m62 (N7); the touch check at the All Hats camp
(`node tools/gta-touch-check.mjs` at (248, 90), 390x844 and 844x390: no overlaps; without a save, so W16's tents
were not standing: the post-crate-swap layout is still unchecked); the #68 roof post over Pip
and the p2 copter climb not showing the Combine were not re-shot (load).

## New findings

### N1. Act IV's cards still say "CHAPTER", and the journal says "Ch." everywhere
- **What:** after G10#23 the cards are "END OF ACT I", "ACT II — TURF & DEW", "ACT III — COLD CLAY, FAR EDGES". Act IV opens
  on `'CHAPTER 4 — SANDPIT PROTOCOL'` (`cutscene/scenes/story/m54-the-heist-board.ts:58`) and the finale on
  `'CHAPTER 5 — THE EVEN CUT'` (`m70a-even-cut.ts:225`); act III closes on "END OF CHAPTER 3" (G11 round-2 N1). The
  outline has four acts; the four finale parts carry `chapter: 5`, so the journal chip reads "★ Ch.5"
  (`quests/journal.ts:35`) for rows the outline puts in act IV.
- **Why it matters:** the round-1 fix made the act turns consistent, then the last two cards of the game undo it. The
  finale's card is the most-seen title in the story.
- **Proposed fix:** "ACT IV — SANDPIT PROTOCOL" at #54; the finale card "THE EVEN CUT" (no number, a part of act IV, as
  the outline's title "Sandpit Protocol / The Even Cut" says). Either the journal chip shows "Act IV" (map chapter
  numbers to acts in `journal.ts`), or keep "Ch." and accept the mismatch on purpose; decide once for all acts.
- **Severity:** polish · **Type:** craft

### N2. The epilogue's Cam beat shows no Cam unless the world happens to have built him
- **What:** `camShot('freed')` (`ch5.ts:239-258`) frames Juniper and an empty spot at `CAM_AT` with broom squeaks, and
  `camShot('left')` despawns a scene leaf next to a bench; neither spawns Cam or the broom. They rely on the W19 world
  prop (`worldChanges/rows/epilogue.ts`), which exists only once W19 is active (after `ch5-even-cut` is done). In the
  scene preview both shots are empty (`shots/R2-D/even-cut-outro-a-35.png`, `even-cut-outro-b-left-37.8.png`); FX24's
  own result notes "Cam is not clearly seen" and "the broom is hard to read". When the prop is there, the freed Cam
  wears the old porcelain-white cap and beige shirt.
- **Where:** `cutscene/scenes/story/ch5.ts` camShot and its stage props (`:360-361`); `worldChanges/rows/epilogue.ts`.
- **Why it matters:** this is the only on-screen answer to the game's one moral choice and to Juniper's "I will
  notice." (G12#3 c/d, D48). If the player sees Juniper talk to nobody, the payoff is lost.
- **Proposed fix:** make the scene self-contained: spawn a `turncoat cam` actor (preset look, broom, sweeping
  loop) for "freed" and a broom prop leaning on `cam-bench` for "left"; hide the W19 prop while the scene plays
  (`hideWorld`); frame Cam in the "You missed a leaf." reverse.
- **Severity:** polish · **Type:** craft

### N3. #58's barn outro is still framed on the old barn position (carried, re-checked)
- **What:** FX05 moved the Reeve's barn and hay yard (R-240); FX24 re-blocked Yarrow's faces but recorded that the barn
  and yard are not in the background. The outro is "the yard of the hay barn: the Whirligig in the hay".
- **Where:** `cutscene/scenes/story/m58-the-reeves-barn.ts` (outro cameras); shots `shots/R2-D/m58-the-reeves-barn-outro-*.png`.
- **Why it matters:** the scene's picture is the helicopter hidden in the hay; without the barn it is a tarp in a
  field.
- **Proposed fix:** restage the outro's cameras on the barn at about (709, 22) (R-273 (5)).
- **Severity:** polish · **Type:** craft

### N4. Clara's follow-up side scene is all backs of heads, including her thank-you
- **What:** `sq-porcelain-support-intro` (unlocked by #66) has 7 key-frame faults: Clara's "Yes. Nobody is left on the
  porch." and "Thank you for coming for us." are both 111° off her facing.
- **Where:** cutscene report "Key frames"; `cutscene/scenes/side/` porcelain-support;
  `shots/R2-D/sq-porcelain-support-intro-50.5.png` (Clara's "Yes." on the back of her hat, a tractor wheel in frame).
- **Why it matters:** it is the coda to #66, the act's porch beat that round 1 called protected; GR6 was applied to the
  story scenes only.
- **Proposed fix:** re-block to pass `keyFrameFaults`; add to `KEY_FRAME_STRICT` (with the G10/G11 side scenes).
- **Severity:** polish · **Type:** craft

### N5. "Tuesday" is a throwaway gag three times in act IV
- **What:** D25 limits "Tuesday" to the betrayal code and the prologue's "Must be Tuesday". Act IV adds: Diggs "You are
  a Tuesday." (`m61-diggs-medal.ts:87`), Hector "It was ready on Tuesday." (`m63-four-taps.ts:179`), Saxifrage "Since
  Tuesday. So it is stood." (`m64-all-hats.ts:407`). Cam's "Sorry about the Tuesday." (`m62-cams-cell.ts:130`) is the
  code and stays.
- **Why it matters:** the round-1 fix removed exactly this from acts I–II so Cam's Tuesday keeps its weight; three more
  in the act where Cam's apology lands blur it again.
- **Proposed fix:** other days (or no day) in m61, m63 and m64. (R-235 (6) gives the Flock "no sitting on Tuesdays";
  Saxifrage's line can keep the rule without the day: "Since the last sermon.")
- **Severity:** nit · **Type:** craft

### N6. The two ending images are weak: B's neon grid at dusk, A's clover on a phone
- **What:** FX24: "B plays at dusk, not night: a scene cannot change its sky midway." The B ending shot
  (`shots/R2-D/even-cut-outro-b-left-32.8.png`) is Lulu's lowrider and a faint cyan/violet wash on the road under an
  orange sky; the grid is not legible as a grid.
- **Why it matters:** this is the last image that tells a B player which ending they chose.
- **Proposed fix:** a `keyLights`/emissive boost on the grid stripe for that shot, or an `ambience`/sky dim step for
  the last 6 s; failing both, a lower camera along the stripe so the lines converge. Ending A on a portrait phone
  (`shots/R2-D/p-even-cut-outro-a-31.8.png`): Bracken reads, but the clover patches fall out of the 390-wide crop; aim
  the shot so one patch is between him and the camera.
- **Severity:** nit · **Type:** craft

### N7. Cam wears his Side-Valve apron in the HOA cell, against R-280 (carried, re-checked)
- **What:** R-280: the beige vest "in every scene from #35 on". The #62 scenes use the plain preset
  (`m62-cams-cell.ts:54,120,188,249`), so Cam sits in the HOA lockup in the olive cap and rust apron
  (`shots/R2-D/cams-cell-mid-10.png`). FX22 carried this ("Cam's look in m62+ scenes").
- **Why it matters:** small, but the costume is the one place the game shows whose side Cam ended up on; the ruling
  and the scene should agree.
- **Proposed fix:** either `look: CAM_VEST_LOOK` on the four m62 actors (the HOA dumped him in their vest), or amend
  R-280 to "from #35 to #61" and say the apron is him taking the vest off. Decide together with G10 round-2 N2 (the
  W19 prop).
- **Severity:** nit · **Type:** craft

## Checks

- `npm run lore`: OK (856 entries). Cutscene report: 0 story faults. Comms/unlocks/journal tests: pass.
- Story quest sim (`node tools/quest-sim.mjs --headless --suite story`): **89 pass, 0 fail, 0 blocked of 89 runs**, findings: none (every act I–IV row, both endings
  of #21 and #70).
- Not done: E2E quest sim in a browser, a real phone, the #44 boat chase (headless sim cannot drive boats).

## Counts

Round 1: 25 resolved, 3 partly (G12#3, #4, #16), 0 open, 0 regressed.
New: **0 blockers, 4 polish (N1, N2, N3, N4), 3 nits (N5, N6, N7)**. All craft.
Spirit questions for the decider: one small one inside N1, whether the journal chip should count acts or chapters.
