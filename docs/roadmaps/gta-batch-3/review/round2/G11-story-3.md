# G11 Story act III (main quests 36–53): editorial review, round 2

Editor: R2-D. Branch `review/R2-D` = `upstream/gta-batch-3b` (after FX05, FX21, FX23). Checked against
`review/G11-story-3.md`, `fix/FX23/result.md`, FX05's G11 rows and the carried notes in `fix-plan.md`. Evidence: source
greps (file:line below), `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts` (Story A/B 0 faults; no act III
story scene in the key-frame list), `comms.test.ts` (GR4/GR5 lists empty), the story quest-sim suite (G12 file,
"Checks"), and scene frames on :5534 in `review/shots/R2-D/` (git-ignored).

## Verdict

Act III is now an act with a crew in it. Tansy and Pip open the briefings after each part ("Power: one down. Pip's
been sleeping in your bath." `42-rutbottom-impound.ts:95`; Pip scouting Hedgeworth "from your couch! With your
binoculars!" `45`/`47`), the voices are distinct again, Vesper's look at the tasting is a recognition in a readable
frame, and the Test Cut has faces and a machine with weight. What is still missing is what FX23 itself carried: the
disguises are not worn, the Standing Lady is in two places after #51, Tessie's scene still plays at the loch, the
deck's blades do not turn, and the plane at the end of #46 drops out of the sky when the scene hands it back. None is
a blocker.

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G11#1 crew vanishes for twelve quests | resolved | m39 outro states the split; part-cut calls open #42 (Tansy, `42-rutbottom-impound.ts:95-96`), #45 (Pip, `45-*.ts:88-89`), #47 (Pip, `47-*.ts:93-94`), #51 (Tansy, `51-*.ts:92-93`); Pip's reason in #46 p2 (Snail-Coach); act III's one "Okay, hear me out" in `m46-starfall-at-the-anthill.ts:497` |
| G11#2 Vesper "first time" | resolved | `m50` mid "The gnome who would not take a penthouse." / "staring at the help"; `shots/R2-D/m50-trellisdown-tasting-mid-10.png` (Vesper's face lit) |
| G11#3 Nubbin's history | resolved | `m48` "my cousin Pim"; R-276 |
| G11#4 moles moved then evacuated | resolved | `m52-the-test-cut.ts:322` "They went home to the green when Basil made his peace." |
| G11#5 four-parts logic | resolved | `m52-the-test-cut.ts:209` "Little flags will do."; `:747` "And cost him three." |
| G11#6 disguises not worn | **partly** | wording no longer promises in-play stealth; no `setEquipmentOverride` in `quests/quests.ts`/`app.ts` (grep): the cap, gown, tray and bib are still scene-only (carried by FX23) |
| G11#7 text promises | resolved | "a bunk whenever you pass"; `storyMarks.ts:64,79,81,87,96` (Anthill marker, part labels replaced in place) |
| G11#8 spoken "Previously:" | resolved | `PREVIOUSLY_ALLOW` empty |
| G11#9 every brief ends on a price | resolved | no spoken sum in rows 36–53 (grep "hundred"/"acorns" in comms) |
| G11#10 one register | resolved | sample of the new briefs and scenes: contractions, Pip's run-ons and self-undoing seconds; "my dear" now Peony's alone (5, all Peony) |
| G11#11 bible lines as catchphrases | resolved | act III: "Mind the ..." 1 (Theo), "Naturally" twice in m41 (one per scene), "Go on, then" once (m42), "The berm remembers" gone from act III |
| G11#12 "eleven" everywhere | resolved | 8 left in act III, all Tansy's "Eleven days" and Chanterelle's fine (R-275) |
| G11#13 Betony barred and faculty | resolved | "Rootwell no longer lets me near the observatory." (R-277) |
| G11#14 #46 ends on foot | resolved, with a new defect | plane `checkpoints` + air gate; outro in the air "Where to, kid?" (`m46-starfall-at-the-anthill.ts:679`). The hand-back drops the plane: see N2 |
| G11#15 #50 heist has no stakes | resolved | 45 s lantern slip + guarded side table; quest sim passes |
| G11#16 night scenes too dark | resolved | `shots/R2-D/m50-trellisdown-tasting-mid-10.png`, `-20.png`: faces and the terrace read; FX05 keyLights/faceFill |
| G11#17 Test Cut empty frames, no scale | resolved (blades carried) | `shots/R2-D/m52-the-test-cut-p2-intro-14.png` (low angle, the deck fills the frame), `-24.png` (Thrift, no empty sky), `m52-the-test-cut-outro-13.5.png` (the broadcast over Tansy's face). The deck's blades still do not turn (FX05/FX23 carried, could) |
| G11#18 backs of heads | resolved | no act III story scene in the report's key-frame list; all are in `KEY_FRAME_STRICT` |
| G11#19 objective variety | resolved | #44 HOA boat cap lifted for the run home (headless sim cannot drive boats: not machine-verified), #45 on-foot gate route |
| G11#20 #53 is thin | resolved | title "The Stopping Stone" (`53-tundra-drift-run.ts:13`); tundra-outro 44.3 s (aim 40–80) |
| G11#21 side quests contradict places | **partly** | Tessie's giver moves to the Last Tube after m43 (`unlocks.ts:144 tessieAtLastTube`), but the Tessie intro still plays at the loch ("Hush. The loch is thinking." `cutscene/scenes/side/tessie.ts:59`) with no "Saw her from the sea" line; `sq-pinwheel-linemen` / `sq-trellisdown-pickers` not built (noted in the E21 row of `docs/roadmaps/gta-batch-3.md` and FX23's result; no reasoned deferral for the PR yet) |
| G11#22 world changes late / half | **partly** | W20 (hut board after m43) and the m49 "Roots for the market" line landed; W14 still lists "Wader's Rest" in `where` (`worldChanges/defs.ts:71`) but builds only the scar, and the Standing Lady stays baked at Wader's Rest (`societies/flock/build.ts:104`) after #51 tows her to Hedgeworth (carried) |
| G11#23 Gentian on comms before intro | resolved | #37 comms 2 is Pip's "A lady at the lodge door is waving a flag at us!" |
| G11#24 lines assuming context | resolved | "Read my plate", "Your radio says", "past the campus" gone |
| G11#25 Driftwood contradicts himself | resolved | #43 brief "Friend, I made it to the edge." |
| G11#26 Pinwheel numbering | resolved | "Old Spin's the cable. Second on the ridge." |
| G11#27 Juniper's call | resolved | "It's Vance. You sound underground. Good." |
| G11#28 time of day #37–#38 | resolved | m37 outro night with a stove, m38 intro golden (FX23 shots; not re-shot here) |
| G11#29 player breaks straight-man rule | resolved | `m43-saltbucket-boardwalk.ts:234` "And tomorrow?" cut |
| G11#30 "so it is stood" | resolved | m51: once per scene (`:96`, `:178`) |
| G11#31 Pip's whereabouts | resolved | Snail-Coach (#46 p2), "Bracken made me carry the scarf!" (tundra intro) |
| G11#32 no reckoning with the raid | resolved | "They chained my bay. MY bay." in the m39 culvert (R-274) |

Round 1: **29 resolved, 3 partly (G11#6, #21, #22), 0 open, 0 regressed** (32 findings).

## New findings

### N1. The act III closing card still says "chapter"
- **What:** FX22 made the opening cards "END OF ACT I", "ACT II — TURF & DEW" and "ACT III — COLD CLAY, FAR EDGES" (G10#23).
  The card that closes act III, at the end of the tundra-outro, is still `'END OF CHAPTER 3'`.
- **Where:** `cutscene/scenes/story/ch3c.ts:179`.
- **Why it matters:** the act opens on "ACT III" and closes on "CHAPTER 3"; the act IV cards repeat the slip (G12
  round-2 N1), and the journal tags every row "★ Ch.N" (`quests/journal.ts:35`).
- **Proposed fix:** "END OF ACT III". Decide once (with G12 N1) whether the journal chip says "Act" too.
- **Severity:** polish · **Type:** craft

### N2. #46's new flight ends with the plane falling out of the sky
- **What:** the outro is played in the air and the director hands the plane back at the scene's last sampled speed,
  which is 0 (`cutscene/director.ts:278-298`, `finish()` poses the vehicle and resets it, no speed carried). The plane
  sinks until the player throttles up; a player who watched the scene hands-off lands hard. FX23 recorded it as a
  known issue; nothing changed.
- **Where:** `cutscene/director.ts finish()`; `m46-starfall-at-the-anthill-outro`.
- **Why it matters:** this is the act's set-piece release (D53: "let the player fly"), and its last line is "Where
  to, kid?" / "The lodge." The first thing after it is a stall.
- **Proposed fix:** in `finish()`, for a plane the player keeps, keep the scene's last running speed (or a cruise
  speed) and level attitude; one line, as FX23 suggested.
- **Severity:** polish · **Type:** craft

### N3. Two side scenes on act III beats fail the face rule badly
- **What:** `sq-tessie-intro` has 10 key-frame faults (every line of Driftwood and the player, 65° off: the backs of
  heads for the whole scene) and `sq-tessie-tabloid` 1; `sq-hose-revolt-intro` (unlocked after #36) has the player
  standing between the camera and Baroness Brenda on her three close lines.
- **Where:** cutscene report "Key frames"; `cutscene/scenes/side/tessie.ts`, the hose-revolt scene.
- **Why it matters:** the same rule D49 set for the story; Tessie is the act's one long side story and its intro is
  all backs of heads.
- **Proposed fix:** re-block both to pass `keyFrameFaults` and add them to `KEY_FRAME_STRICT`; restage Tessie's intro
  at the Last Tube while doing it (closes the rest of G11#21).
- **Severity:** polish · **Type:** craft

## Counts

Round 1: 29 resolved, 3 partly (G11#6, #21, #22), 0 open, 0 regressed.
New: **0 blockers, 3 polish (N1, N2, N3), 0 nits**. All craft.
Spirit questions for the decider: none. (Open product question already carried: whether the two outline side quests
`sq-pinwheel-linemen` / `sq-trellisdown-pickers` are built or formally deferred in the tracking doc.)
