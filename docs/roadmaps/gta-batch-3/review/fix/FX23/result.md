# FX23 result: story act III (rows 36-53)

Branch `fix/FX23`. Roadmap: [roadmap.md](roadmap.md) (6 writer issues: W1 36-39, W2 40-44, W3 45-46 (Opus), W4 47-50,
W5 51-53 (Opus), W6 world/wiring). Shots in `review/shots/FX23/` (git-ignored, local only; dev server port 5523;
scene frames `<scene-id>-<scene seconds>.png`, re-shoots prefixed `r2-`/`r4-`).

Counts: 29 findings: **24 fixed, 4 partly, 1 carried over**. All 3 musts fixed.

| ID | Pri | Result | Evidence / note |
|---|---|---|---|
| G11#1 (D47, D57) | must | fixed | Split made concrete in m39 outro (Tansy: culvert + HOA radio net; Pip: Hedgeworth from the couch; the player: far edges). One call per part cut, opening the next row's brief: Tansy at #42 ("Power: one down. Pip's been sleeping in your bath."), Pip at #45, Pip at #47, Tansy at #51. Pip's reason at Rootwell in the #46 p2 intro (Snail-Coach, the sugar). Pip's one act III "Okay, hear me out" in the #46 intro (ramp). `comms.test.ts`; `m39-couch-surfing-outro-22.png` |
| G11#2 | should | fixed | m50 mid: Vesper's look is a recognition ("The gnome who would not take a penthouse."), the Countess's "staring at the help"; outline row 50 and characters.md say "first shared frame since the diner". `m50-trellisdown-tasting-mid-10/-20.png` |
| G11#3 | should | fixed | The ninth-green family are Nubbin's cousins (Pim moved the ball); Nubbin speaks for Pim in the #48 mid; nubbin.md, characters.md; ruling R-276 |
| G11#4 | could | fixed | #52 p2 intro: Thrift "They went home to the green when Basil made his peace."; unlock `why` text matches |
| G11#5 | should | fixed | #52 p1 mid: "The deck needs no ridge and no lens for one night. Little flags will do."; outro "And cost him three."; #50 outro (Chicory) says the ledger page waits for the Countess's choice (#65); #41 governor line |
| G11#6 | should | **partly** | Objective/doneText wording no longer promises an in-play disguise (cap, gown, waiter, bib stay in the scenes). Wearing them in play needs a quest-side `setEquipmentOverride` hook in quests.ts/app.ts (outside FX23, a new mechanism under GR9): **carried over** |
| G11#7 | should | fixed | Lodge reworded to "a bunk whenever you pass"; badge reworded (mortarboard joke); part markers relabel ("The power: cut", "The guidance: taken", "The money: on film", "The deck: tested (not stopped)") via a `replaces` label in storyMarks; new m45 Anthill marker; m42 marker at the Impound. `storyMarks.test.ts` |
| G11#8 (D45) | must | fixed | No spoken "Previously" in rows 36-53; all act III ids removed from `PREVIOUSLY_ALLOW` |
| G11#9 (D46) | must | fixed | No spoken fees in act III (Betony keeps "as I was saying", no number); `m52-the-test-cut-p1/p2/p3#0` removed from `FEE_ALLOW` |
| G11#10 | should | fixed | Voice pass across all 18 rows: contractions, Pip's run-ons and self-undoing seconds, Driftwood's sea-words, Lulu laughs first, Thrift gruff, Vesper alone in perfect grammar |
| G11#11 (D25) | should | fixed | "Mind the ..." is Theo's alone; "Naturally" once per scene; Clary's "Go on, then" once, "The berm remembers" cut; reused bible lines rewritten |
| G11#12 (D25) | should | fixed | Old Spin "nine years", Nubbin "a week late", bulletin "this term"; Tansy's "eleven days" and Chanterelle's fines kept; ruling R-275 |
| G11#13 | should | fixed | "Rootwell no longer lets me near the observatory. The Dean signs the keys."; ruling R-277 |
| G11#14 (D53) | should | fixed | #46 final part: plane `checkpoints` from Rootwell Field with an air gate 22 m over the open dome, Wally on the radio; new `m46-starfall-at-the-anthill-field` scene; outro in the air ending "Where to, kid?" / "The lodge.". Quest sim flies it. `m46-...-outro-6.png`, `r2-m46-outro-14.png`. Known issue below (plane handed back at speed 0) |
| G11#15 (D54) | should | fixed | #50: a 45 s on-foot `checkpoints` slip round Chicory's lantern (a timeout resets to gate 0), then the photograph at a guarded side table under a terrace awning. Lantern is narrative (comms/objective), not a live NPC. Quest sim + fuzzer pass |
| G11#19 (D50) | should | fixed | #44's run home lifts the HOA cap to 3 for that step, so `boatTraffic`'s existing HOA patrol boat chases (headless sim does not run boat traffic: the chase is not machine-verified); #45's quad crossing is a 4-gate on-foot route |
| G11#20 | should | fixed | Row 53 retitled "The Stopping Stone" (id kept; outline and story.md updated); Bracken says what it stopped; Loam reacts ("The whole Fells heard it, my child."); Tansy closes the act with "I need a coffee." `tundra-outro-38.png`; ruling R-278 |
| G11#21 | should | **partly** | Tessie's giver is Driftwood at the Last Tube once m43 is done, and the Loch Moss Driftwood hides; ninth-green `why` fixed. Not done: the "Saw her from the sea, friend" line and the Tessie intro's dock staging (side scene `cutscene/scenes/side/tessie.ts`, not FX23's). The two missing outline side quests are not built (new content, GR9): **deferred** |
| G11#22 | should | **partly** | W11 split: new W20 (hut board, after m43); W11 keeps the Queen's flag on m44. m49 outro: "Roots for the market, now we're asked." The W14 empty plinth at Wader's Rest was built and then **removed**: the Standing Lady is baked into the static Wader's Rest cells (`societies/flock/build.ts`) and cannot be hidden by a world change, so the plinth stood 14 m beside a Lady who is still there. **Carried over**: needs the baked Lady skipped after m51 (FX15/FX16's files). Separately, the baked Lady still standing at Wader's Rest after #51 tows her to Hedgeworth is a pre-existing continuity slip |
| G11#23 | could | fixed | #37 comms 2 is Pip's ("A lady at the lodge door is waving a flag at us!") |
| G11#24 | could | fixed | Lulu's Cam line, Peony's "Vesper's letter", "East, past the university." |
| G11#25 | could | fixed | #43 brief "Friend, I made it to the edge." |
| G11#26 | could | fixed | "Old Spin's the cable. Second on the ridge." + "One cable on three, and the governor stops all ten." |
| G11#27 | could | fixed | Juniper dials: "It's Vance. You sound underground. Good." |
| G11#28 | could | fixed | m37 outro at night with a lit stove and warm key light (weather pinned clear: falling snow at night washed the frame); m38 intro golden. `r4-m37-outro-11.png`, `r4-m37-outro-17.png` |
| G11#29 | could | fixed | m43 outro "And tomorrow?" cut; m47 "every lawn" is Peony's |
| G11#30 (D25) | should | fixed | "So it is stood" once per m51 scene and once in its comms |
| G11#31 | could | fixed | Pip's Snail-Coach line (#46 p2), "Bracken made me carry the scarf!" (tundra intro) |
| G11#32 (D47) | should | fixed | Tansy's one break in the #39 culvert after the hug: "They chained my bay. MY bay."; ruling R-274 |

### Orchestrator notes
- **Close-shot faults (after FX05):** every act III fault in the cutscene report is fixed (kiln-resin, m37, m38, m45, m47,
  m48, m49, tundra). The re-blocked scenes are added to `pacing.test.ts KEY_FRAME_STRICT`.
- **Test Cut deck blades (could):** not done: the scene runner has no step to spin part of a prop. Carried over.
- **Impound (after FX14):** the s42 stage and the m42 intro now stand on the Impound (x 1010..1032, z -616..-600).
  The live quest car is not taped: that needs code outside the quest file. Carried over.

### Known issues
- #46 outro ends in the air; the cutscene director hands the plane back at the scene's final speed (0), so it sinks
  until the player throttles (a hands-off player lands hard, minor damage). One-line fix in `cutscene/director.ts`
  `finish()` (keep the last running speed for a plane); not FX23's file.
- In the #46 outro Wally "stands" but stays inside his deck chair's frame (`r2-m46-outro-14.png`); his face reads.

### Lore
Rulings R-274..R-278 appended to `docs/lore/rulings.md` (to be renumbered at merge); `nubbin.md` updated. `npm run lore`: OK (856 entries).

### Checks
- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 583 files passed, 4 skipped (6078 tests); pacing/scenes/comms/stages rerun after the last scene edits: pass.
- Quest sim (`npm run quest-sim -- --quest <all 24 act III ids>`): 24/24 pass, no findings.
- Quest fuzzer (same ids, `--per-quest 2`): "Needs a look: Nothing".
- `npm run cutscene-report`: exit 0; Story A/B 0 faults; no act III key-frame fault.
- `bash tools/smoke.sh "http://localhost:5523/?offline" gta-gnomlet`: SMOKE OK.
- zfight / perf: not run (no world scenery or density added; the W14 plinth was removed; W20 re-hosts W11's existing hut board).
