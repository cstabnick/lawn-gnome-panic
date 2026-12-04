# FX24 result: story act IV and the lore base

Branch `fix/FX24` (off `gta-batch-3b`). Roadmap: [roadmap.md](roadmap.md); issues I1-I8 in [issues/](issues/). Shots are
local and git-ignored, under `docs/roadmaps/gta-batch-3/review/shots/FX24/` (`lead/` = the lead's re-shoots, `I1/`..`I7/`
= the workers'). The dev server ran on port 5524.

## Findings

| ID | Pri | Result | What landed / evidence |
|---|---|---|---|
| G12#1 | must | fixed | `QuestDef.continues` (runtime in quests.ts; `continues.test.ts`: starts once, survives a reload, the giver is the fallback). New giver `meridian-crossing` (-14, 7), where row 69 ends. p1's intro ends at the crossing (Tansy by the Zero-Turn). p2's intro carries the player by Diggs's copter to the plane at the overlook. p3 starts on the road behind the machine, the final at the -120 kerb. #64 p2's intro plays on the New Puddle quay. Quest sim 89/89. |
| G12#2 | must | fixed | p1 outro: Pip, "Cam's map says it turns at the top". p2 outro: the PA is cut off at "Visitor on de—". p3 intro: Juniper over the Combine's own horns ("Cam's code. Your own speakers, Mr Thorne."), and the lamp flickers out. Clara holds the porch photograph. Diggs holds his medal: worn, his beard hid it. `I2/` shots. |
| G12#3 | must | fixed | (a) #63 brief "We have Cam's code. Don tapped four." (b) W19 `bulletinB` chosen by `choiceQuest: 'm62-cams-cell'` (`w19Bulletin.test.ts`). (c, d) Cam's epilogue beat via `ChoiceOption.outroWhen`. Freed: "Cameron. You missed a leaf." Left: Juniper lifts the leaf in silence. `lead/even-cut-outro-b-left-37.8.png` (Juniper reads; the broom is hard to see). |
| G12#5 | must | fixed | Four epilogue variants from one builder (`even-cut-outro-a`, `-a-left`, `-b`, `-b-left`; `even-cut-outro` = A/freed), each 98-99 s. A: Bracken kneels in the clover at dusk (`lead/even-cut-outro-a-31.8.png`). B: the neon grid with Lulu (`lead/even-cut-outro-b-left-32.8.png`). Per-ending `doneText`. B plays at dusk, not night: a scene cannot change its sky midway. |
| G12#6 | should | fixed | Ernie (#69): "It goes to the top of the meridian first. Cuts from the top down. ...Down."; the p1/p2 text agrees. |
| G12#7 | should | fixed | p2 outro: the machine lurches and the player lands on the road behind the tail, in the silk. The fall is off the cut: actors cannot stand on the prop deck, and the scene check flags a mid-air gnome. p3 text: "alongside the Combine, up to the throne". |
| G12#8 | should | fixed | spade-truce-outro: Diggs receives Tansy and Pip at the gate. No Bracken, Granny or pie. |
| G12#9 | should | fixed | Nine pitches (the Don's fedora hung by Big Lou; Samphire's tricorn with Brenda's feather); Tansy counts to nine; Wally's flypast. W16 has nine tents. `I3/all-hats-outro-23.5.png`, `I3/w16-pitches.png`. |
| G12#11 | should | fixed | `clearArea` on every crossing and meridian scene, plus cones, barriers and evacuees at the kerb. `lead/even-cut-hat-22.png`, `-30.png` (compare `G12/even-cut-hat-022/030`): no traffic or Hat Watch van. |
| G12#12 | should | fixed | Chicory speaks by phone on the drive; he walked. |
| G12#13 | should | fixed (fallback) | "Lulu rides point; the cars went ahead by the highway"; the p3 intro shows them leaving. |
| G12#14 | should | fixed | #67's last leg is an on-foot `checkpoints` walk through the Green. Juniper is in the text and the outro, not a following NPC: no runner has an on-foot leader. |
| G12#15 | should | fixed | `the-grand-combine`, `the-even-cut-incident`, `coalition-of-all-hats`, `gilded-lawn-throne`, `the-even-line` rewritten to the shipped finale. |
| G12#16 | should | fixed | 40 files lose their "Planned" markers; 223 GTA entries used in code or a ruling go to `canon`; the R-NEW references now cite R-235 (1/5/6/7). |
| G12#17 | should | fixed | The Diggs journal is trimmed to the bible's voice; Vesper's loose thread is the porch; Sal's casings and grid are gone. |
| G12#18 | should | fixed | #54: "the west wall, from the rail"; the lore puts the gate in the south wall at (374, 34). |
| G12#19 | could | fixed | R-235 (9): north-east edge (corrected by R-273). |
| G12#20 | could | fixed | Place names, not coordinates, in "What gnomes say". |
| G12#21 | could | fixed | Per-ending doneText and endingText in the act's voice, with no em-dashes or numerals. |
| G12#22 | could | fixed | "Hogweed says he sells..." in the doneText and m56 outro; a price-list line in the lore. |
| G12#23 | could | fixed | `characters.md` (Café Pardon; Clara's own call) and the `story-outline.md` notes (R-234; finale parts; D48). |
| G12#24 | could | fixed | "today, it cracks". |
| G12#25 | must | fixed | The Countess: "Your coalition sat down without me..." with no label. |
| G12#26 | could | fixed | D56: "Don't." / "You said go last time." / "That was a board. This is a parachute." |
| G12#27 | could | fixed | #62 guard renamed Grommet; #63 "back to the Mulch Club"; #68 Granny's new call; #58 Pip's apron clause; the Gnomecino lore note. |
| G12#28 | could | fixed | m69 intro 30.3 s (the empty yard); m67 intro 32.0 s (beige notices on City Hall's doors: the hall has no windows to turn); p2 outro 22.8 s. |

GR4/GR5: no act IV or finale row is left in `comms.test.ts` `PREVIOUSLY_ALLOW` / `FEE_ALLOW` (the act I-III rows stay for
FX22/FX23). GR6: all 54 act IV scenes are in `KEY_FRAME_STRICT` and fault-free, including m54 and m58.

## Known gaps / carried over

- The m58 scenes now frame Yarrow's face correctly (`lead/m58-the-reeves-barn-intro-4.png`, `-14.png`), but after
  FX05's move the barn and its hay yard are not in the background. Carried over: restage m58's cameras onto the barn.
- Ending A's clover is small in frame. In the "Cam left" shot the broom is hard to read. In the "Cam freed" shot
  (`lead/even-cut-outro-a-35.png`) Cam is not clearly seen at 35 s. All could: one camera nudge each.
- The m68 roof: a deck post covers a sliver of Pip's face at 2.6 s (the key-frame check passes).
- The p2 intro's copter climb over downtown does not show the Combine.
- The W16 camp zfight was not re-run after I3 swapped `cigar-crate` for `crate`. The remaining pairs are inside the
  existing `hat-rail` / `crate-table` prefabs.
- `migrateFinaleSave` (an active old finale resumes in p1 without the act IV setups) is still FX21's carried item.

## Lore

R-273 (next free on this branch): the Combine's end and route, the nine pitches, Diggs, the fort gate, the barn,
coordinate wording, Hogweed, the Gnomecino, the status pass, and the FX24 build facts (Grommet, Chicory walked, #67 on
foot, the west wall, Juniper on the horns with Cam's code, the medal in Diggs's hand). `npm run lore`: OK (856).

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: the full run found 5 failures, all fixed after it: the golden layout (only the
  new giver; regenerated), three scene LOS problems and the p2 slide. The scenes, quests and world-change tests and the
  golden layout were then rerun: 1541 pass. The rest of the suite was not rerun after the fixes.
- Quest sim story suite: 89/89. Quest fuzz, every act IV quest (23, 50 runs): 0 bug, nothing to look at.
- `npm run cutscene-report`: Story A/B 0 faults; 414 pass. `npm run lore`: OK.
- `bash tools/smoke.sh "http://localhost:5524/?offline" gta-gnomlet`: SMOKE OK.
- No density change, so perf was not run.
