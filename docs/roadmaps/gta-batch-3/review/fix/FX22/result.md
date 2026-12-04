# FX22 result: story acts I-II

Branch `fix/FX22` (from `gta-batch-3b`). Plan: [roadmap.md](roadmap.md) (lead foundation, 8 writer issues in two waves of
four: Opus for #15 and #35, Sonnet for the rest, then a lead pass). Shots (local, git-ignored) under
`docs/roadmaps/gta-batch-3/review/shots/FX22/` (`I1/`..`I8/` = the writers', `lead/` = the lead's re-shoots), dev
server on port 5522. Scene frames are `<scene-id>-<scene seconds>.png` (`p-` = 390x844).

| Finding | Priority | Status | What landed | Evidence |
|---|---|---|---|---|
| G10#1 (D59) #15 told backwards | must | fixed | `parade-permits-intro` opens on Tansy with the Tattler: Vesper's tribunal on Trim Day condemns three blocks by Gnorwin Park ("The court, the bowls, the street between."), Pip's "Okay, hear me out." / the Boot in the jury box / Tansy's "...Yes.", then Hedda and the keys. p1's brief carries the stakes in voice. The final's intro keeps the parade and Reginald's charges (bay beat and plan cut). Done text: "Tribunal adjourned. Three blocks saved as a park, and Vesper knows your hat." | `I1/parade-permits-intro-*.png`; quest sim `ch1-founders-boot-p1/-p2/` final |
| G10#4 (D59) #35 spends the reveal twice | must | fixed | p2-mid ends on pictures: the open shackle, the cot, a push on the bare wall under the clock, Tansy's face; one line, Tansy to herself: "Nobody else had it." ("Two of us had the number" / "Three." cut). The van door and Cam's broom carry the reveal once in `salvage-raid-intro`. #33's "The code is mine. Not yours, not Pip's. Not the broom's." stands. | `I2/ch3-salvage-raid-p2-mid-22.6/26.9/28.8/32.png`, `I2/salvage-raid-intro-16.png`; quest sim #35 p1/p2/final |
| G10#5 Vesper invites after "does not negotiate twice" | should | fixed | `vesper-diner`: "Porcelain does not ask twice. It invites." #21's briefing gains Granny: "He wants you to see what you said no to. Go. Count the guards. Touch nothing." | `lead/vesper-diner-24.png` |
| G10#7 (D57) "Okay, hear me out" x7 | should | fixed | One in act I (#15 p1, the plan), one in act II (#22's intro). #14, #22 banter/call, #26 and ch1d use Pip's self-undoing second sentence ("I lost my toolbox at Drainpipe Court. I bet it, actually. Lost is kinder."). | grep: 3 left in the game (m15, m22, m54) |
| G10#8 (D45) spoken "Previously:" | must | fixed | #7, #9, #24, #25, #29, #32, #33 rewritten as in-voice clauses or fresh lines; #29 Frank no longer recaps the knot-hole; #32 points at #25 ("Last time you brought my raft to the canal."). Journal lines updated for #15, #29, #33, #34. Acts I-II removed from `PREVIOUSLY_ALLOW`. | `comms.test.ts` GR4 |
| G10#9 (D46) every briefing ends on a fee | must | fixed | Spoken fees cut in every act I-II row except #2, #3, #11, #16, #21 (GR5). #24 is a favour, #30 "the entry money back, someday", #31 "Granny would say pie." New test: acts I-II name a fee only in the money rows. Acts I-II removed from `FEE_ALLOW`. | `comms.test.ts` (new GR5 act I-II test) |
| G10#10 jammer never paid off | should | fixed | #15 final: Pip jams the Hat Watch band ("Hat Watch band is jammed! I did not jam it. Birds!"). #33: "Hogweed built Pip's mystery box. This time he builds something I can see." | `15-founders-boot.ts`, `33-the-bench-lock.ts` |
| G10#11 Cam in HOA colours from the prologue | should | fixed | Cast preset: olive cap, rust-brown Side-Valve apron, no beard. `CAM_VEST_LOOK` (beige vest) at #21's Patio Gate and in #35's scenes only; inline pale looks removed (ch1, ch1c, m02, ch3). Lore R-280, `turncoat-cam.md`. | `lead/m30-cams-big-night-intro-20.5.png`, `lead/m21-penthouse-viewing-gate-7.3.png`, `I2/salvage-raid-intro-16.png` |
| G10#12 nobody remarks Cam works for the HOA | should | fixed | #30 intro: "You park cars for Patio Heights?" / "Tips. For the entry."; Tansy's step-1 call: "Tips are tips. He sweeps here." | `lead/m30-cams-big-night-intro-20.5.png` |
| G10#13 #12 contradicts #6; the photograph | should | fixed | "We last spoke properly at a funeral." / "We speak mostly in notices."; the photo note: "The taller holds the ruler, the other the pencil." | `I4/quarter-inch-intro-*.png` |
| G10#14 "Eleven permits, ten signatures" | should | fixed | "Three permits. Three signatures. One brother." (intro, comms, bulletin, outro). | `lead/m28-sibling-rivalry-intro-1.2.png` |
| G10#15 Granny's silo already towed | should | fixed | `m31` outro: "Not the one in the yard, sugar. His." / "Somewhere nobody counts. Not yet, dear." | `I8/m31-granny-cracks-outro-22.png` |
| G10#16 #34's party 19 quests late | should | fixed | The party is for the Tattler's front page ("The Tattler printed it! Even-Estates permits, front page!"); bulletin and done text no longer put Side-Valve on the Green; `nc-party`'s reason and #34's journal line follow. | `lead/m34-forty-seven-wrenches-intro-7.5.png` |
| G10#17 (D50) act II taxi service | should | fixed | #33: return passenger leg dropped; the lock is towed home on a barrow buggy as a 6-gate `checkpoints` run (`requireVehicle`, `maxDamage` 0.3). #34: three passenger legs become one (Juniper); John arrives by Mabel's cab; Granny's lane is blocked by an HOA van crew (`crack`), then a `chase-follow` behind her ride. #10's search moved to the Underspan scrap heaps. GR7 holds: no row has more than two passenger legs and no two consecutive rows are mainly passenger runs. | quest sim `m10`, `m33`, `m34` |
| G10#18 (D51) the combine as every job's vehicle | should | fixed (fallback start) | #15's getaway is Pip's Zero-Turn. #25: the Flock punt the raft across the loch; the player tows it with the barrow buggy to the canal mooring #32 starts from (drop (51.5, 220.6)). The tow starts at the loch-road junction (-720, -30), about 1.0 km by road, not on the loch shore (the shore is ~1.4 km out): the fallback, recorded under Notes. | `I6/m25-one-leg-to-stand-on-outro-1/6.png`; quest sim `m25` |
| G10#19 (D52) Grand Combine forgotten | should | fixed | Frank in #13's outro: "Something the size of a block came down Route South on a low-loader. ...Not nice."; Hogweed in #10's mid: "Somebody's ordering blades by the thousand." | `I4/diner-route-south-outro-*.png` |
| G10#20 #5 why can't Cam deliver it | should | fixed | "I cannot hand it to her. You do it. I will show you the way." (intro and brief). | `I3/sweepers-wages-intro-10.png` |
| G10#21 #30's relay | should | fixed | Brief: "You drive the first leg. I bring it home."; mid: "Thanks. You gave me a lead. I gave it back." | `lead/m30-cams-big-night-mid-23.5.png` |
| G10#22 #4 three bikes vs two | should | fixed | "Two Cloverfield farmers. Two bikes, clamped at the Picnic Median." | `I3/mowers-keepers-intro-26.png` |
| G10#23 chapter cards vs acts | should | fixed | "END OF ACT I", "ACT II — TURF & DEW", "ACT III — COLD CLAY, FAR EDGES"; #35's parts `chapter: 2` (the cameo test now checks chapter 2; act II rows pay the start debt, unchanged behaviour since the debt is cleared at #16). | `I6/dew-run-intro-3.8.png`, `I2/salvage-raid-intro-74.png` |
| G10#24 side quests unlock out of order | should | fixed | `sq-big-lou-embargo` after #11, `sq-fescue-fugitive` after #23, `sq-windfall-croft-deed` after #32. | `unlocks.ts`, `unlocks.test.ts` |
| G10#26 Pip never says "Fescue" | should | fixed | "Back in Fescue, everything is already built." (FX05's staging kept.) | `I4/drainpipe-court-outro-28.png` |
| G10#27 generic names clash with the cast | could | fixed | Enforcer Grommet (#4), Bodyguard Tack (#6), Night-Watchman Dowel (#7), Surveyor Theodolite and Bailiff Grub-Screw (#18), Watcher Gimlet (#28); `NPC_FIRST`/`NPC_LAST` lose Burdock, Sorrel, Yarrow, Nettle, Teasel, Lovage, Spadewell, Gravelbottom, Dibbler. "Old Burdock" (court) is outside this epic's files: carried over. | `config.ts`, quest files |
| G10#28 units and scale | could | fixed | "a boot the size of a shed"; "the Puddle Sea". | |
| G10#29 small context slips | could | fixed | #9's step-1 call is John's and its brief no longer repeats "cracked a lot of hats"; #22 "Bring Pip. The Elder asked for him."; #24 "he carries the Burrow's post". | |
| G10#30 banter and money formatting | could | fixed | Passenger banter quoted, "Acorns" capitalised in the act I-II rows touched. | |
| G10#31 (D25) "Tuesday" | should | fixed | #9 "She turned up one Thursday."; #31's bulletin "since Thursday". Betrayal code and the prologue's "Must be Tuesday" kept. | |

Also (orchestrator's note): every act I-II scene now passes the GR6 key-frame check, and all 101 of them are in
`KEY_FRAME_STRICT` (`pacing.test.ts`). The m13 diner scenes were re-shot after FX05's counter move (Frank turned to the
player in the outro). Night/dusk faces: m33's outro has a bench lamp key light; m30 mid reads under faceFill.

Counts: 27 fixed, 0 partly, 0 carried over (one small part of G10#27, "Old Burdock" at the court, is outside the owned
files).

## Notes and decisions
- #25's tow starts at the loch-road junction rather than the shore (D51's 900 m target is not reachable by road from the
  shore); the Flock's punt carries the raft that far.
- #15's journal line ("Pip got his toolbox back, and Vesper called a tribunal to condemn three blocks on Trim Day.") is
  safe for all three parts now that the plan comes first.
- Cam at #21's gate turns his back to the player (no line there): the vest reads; deliberate.

## Lore
R-280 (next free on this branch): Cam's look (olive cap, apron; the beige vest only at #21's gate and from #35).
`turncoat-cam.md` updated. `npm run lore`: OK.

## Checks
- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 577 files passed, 4 skipped (6089 tests).
- `npm run cutscene-report`: 355 pass; Story A/B 0 faults; no act I-II scene in the key-frame list (all strict now).
- Quest sim story suite (`vitest --config vitest.sim.config.ts src/questSim/story.sim.test.ts`): 89/89 pass.
- Quest fuzzer (`--seed 22 --per-quest 2`) on the rows whose objectives changed (#10, #15 p1/p2/final, #25, #33, #34,
  #35 p1/p2/final): "Needs a look: Nothing" (recovered or not-applied only).
- `bash tools/smoke.sh "http://localhost:5522/?offline" gta-gnomlet`: SMOKE OK.
- `npm run lore`: OK. No permanent scenery or density change (scene-only props and quest-scoped stage marks), so zfight
  and gta-perf were not run.
- Not done: a phone-viewport frame of the ACT III card; worker shot runs were slow under load, so several scenes were
  judged at one size only.
