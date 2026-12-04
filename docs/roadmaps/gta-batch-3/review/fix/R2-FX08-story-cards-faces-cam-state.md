# R2-FX08 Story: ACT cards, faces in the side scenes, Cam's looks and the epilogue, the flight's hand-back, world state
Wave: 3 · Depends on: R2-FX03 (Gnomlet strings, touch check), R2-FX05 (Wader's Rest reeds) · Kind: Fix (story)
Items: 20 (must 2, should 12, could 6) · Findings: G11 N1 + G12 N1 + D64, D67, G12#3 + G12 N2, G10#11 + G10 N2 + G12 N7, G10 N3, G11 N3 + G11#21, G12 N4, G11 N2, G12 N3, G11#6, G11#22, G5#33, G12#4, FX24 All Hats touch check, G10#28 + G10 N4, G10 N5, G12 N6, G11#17, FX24 #68 roof post / p2 climb, FX23 #44 chase · Decisions: D7, D48, D49, D53, D64, D67

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

One count for one story (ACT everywhere the player reads it), faces in every side scene the story leans on, Cam in the
right clothes in every beat and actually on screen in the epilogue, the #46 flight that keeps flying, and the carried
world-state gaps closed: disguises worn, the Standing Lady moved, the m42 car taped, a mid-finale save that resumes
properly.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `cutscene/**`: `director.ts` (`finish()`), `cast.ts`, `pacing.test.ts` (`KEY_FRAME_STRICT`), scenes/story (`ch2c.ts`,
  `ch3c.ts`, `m54-the-heist-board.ts`, `m58-the-reeves-barn.ts`, `m62-cams-cell.ts`, `m70a-even-cut.ts`, `ch5.ts`, the #68
  scene, the m52 deck), scenes/side (castaway-drydock, porcelain-blues, porcelain-support, fescue-fugitive-hollow,
  big-lou-embargo, grid-truthers, mulch-pyramid, `tessie.ts`, hose-revolt)
- `quests/journal.ts` (the chip), `quests/story/**` except row 43 (R2-FX07) — rows 39, 42, 46, 50, 52 and the finale rows
  for the items below; `quests/story/previously.ts`; `quests/quests.ts` and `app.ts` (the disguise hook, small and
  additive); `quests/questSave.ts` (`migrateFinaleSave`); `quests/stages/turftonB.ts`; `quests/unlocks.ts` (Tessie's giver)
- `radio/content.ts` (the two #15 bulletins only)
- `worldChanges/defs.ts` (W14 `where`, the Standing Lady hook), `worldChanges/rows/epilogue.ts`,
  `societies/flock/build.ts` (the Standing Lady only)
- any player-facing "Ch."/"Chapter" string the D64 grep finds (Gnomlet, toasts, save slot label): string edits only
- `docs/roadmaps/gta-batch-3.md` (tracking row), `docs/roadmaps/gta-batch-3/E18*/contracts.md` (or wherever E18's
  contracts live), `docs/lore` (R-280 line, act entries)

### Items (20)

- **G11 N1 + G12 N1 + D64** (polish, craft · **must**) "ACT" on every card and in the journal chip
  - Where: `ch3c.ts:179` 'END OF CHAPTER 3'; `m54-the-heist-board.ts:58` 'CHAPTER 4 — SANDPIT PROTOCOL';
    `m70a-even-cut.ts:225` 'CHAPTER 5 — THE EVEN CUT'; `quests/journal.ts:35` `★ Ch.${q.chapter}`.
  - Fix: D64 as quoted: "END OF ACT III", "ACT IV — SANDPIT PROTOCOL", "THE EVEN CUT" (no number); the chip "★ Act I"–"★ Act
    IV" with `chapter` 5 → IV. Internal `chapter`, file names and save keys unchanged. Tests: no story `title` step
    contains "CHAPTER"; the chip mapping (5 → Act IV). Grep and convert other player-facing "Ch."/"Chapter".
- **D67** (ruling · **must**, docs) Formal deferrals
  - Fix: mark `sq-pinwheel-linemen` and `sq-trellisdown-pickers` "deferred (batch 4)" in `gta-batch-3.md`'s tracking row and
    in E18's `contracts.md` so no test or doc expects them; add the deferral list (these two, G7#16, the G8#6/#29 react
    handle) to the batch PR notes in `review/rounds.md` "Round 2".
- **G12#3 + G12 N2** (partly + polish, craft · should, D48) The epilogue's Cam beat shows no Cam unless W19 built him
  - Where: `ch5.ts:239-258` `camShot('freed')`, `camShot('left')`, stage props `:360-361`; `worldChanges/rows/epilogue.ts`.
    Shots `even-cut-outro-a-35.png` (bench empty), `even-cut-outro-b-left-37.8.png` (no broom).
  - Fix: make the scene self-contained: spawn a `turncoat cam` actor (preset look, broom, sweeping loop) for "freed" and a
    broom prop leaning on `cam-bench` for "left"; hide the W19 prop while the scene plays (`hideWorld`); frame Cam in the
    "You missed a leaf." reverse.
- **G10#11 + G10 N2 + G12 N7** (partly + polish + nit, craft · should) Cam's looks
  - What: the W19 freed-Cam prop (`epilogue.ts:11-12`) is porcelain white and beige, matching neither look, with a stale
    comment; a dead `TURNCOAT_LOOK` in `ch2c.ts:29`; the m62 cell actors wear the apron (`m62-cams-cell.ts:54,120,188,249`)
    while R-280 says the vest "in every scene from #35 on".
  - Decision taken here (craft, so the planner decides; both editors asked to decide together): **R-280 stands**. The four
    m62 actors get `look: CAM_VEST_LOOK` (the HOA dumped him in their vest). The W19 prop and the epilogue's freed Cam use
    `CAST['turncoat cam'].look` (the apron: he is back to sweeping, free). Delete `TURNCOAT_LOOK`. Add one line to R-280:
    "In the epilogue he wears the apron again."
- **G10 N3** (polish, craft · should, D49) Act I–II side scenes show the backs of heads
  - Scenes and faults: `sq-castaway-drydock-intro` (4), `-outro` (1), `sq-porcelain-blues-intro` (2), `-outro` (1),
    `sq-fescue-fugitive-hollow` (5), `sq-big-lou-embargo-intro` (2), `sq-grid-truthers-intro` (2), `sq-mulch-pyramid-intro` (1).
  - Fix: re-block to pass `keyFrameFaults` (swing the singles to the speaker's facing side, as FX05 did for m41/m43) and
    add each to `KEY_FRAME_STRICT`.
- **G11 N3 + G11#21** (polish + partly, craft · should, D49) Tessie and hose-revolt scenes; Tessie still at the loch
  - What: `sq-tessie-intro` 10 faults, `sq-tessie-tabloid` 1; `sq-hose-revolt-intro` has the player between the camera and
    Baroness Brenda on her three close lines. Tessie's giver moved to the Last Tube after m43 (`unlocks.ts:144`), but the
    intro still plays at the loch ("Hush. The loch is thinking.", `side/tessie.ts:59`) with no "Saw her from the sea" line.
  - Fix: restage Tessie's intro at the Last Tube with Driftwood's "Saw her from the sea" clause (GR10: add a clause, keep
    the scene); re-block all three to pass `keyFrameFaults` and add them to `KEY_FRAME_STRICT`.
- **G12 N4** (polish, craft · should, D49) Clara's porcelain-support scene is all backs of heads
  - Fix: re-block `sq-porcelain-support-intro` (7 faults; "Yes. Nobody is left on the porch." and "Thank you for coming for
    us." 111° off) and add it to `KEY_FRAME_STRICT`.
- **G11 N2** (polish, craft · should, D53) #46's plane falls out of the sky at the hand-back
  - Where: `cutscene/director.ts:278-298` `finish()` poses and resets the vehicle with no speed. Fix: for a plane the player
    keeps, hand back at the scene's last running speed (or a cruise speed) with level attitude. Test it.
- **G12 N3** (polish, craft · should) #58's barn outro is framed on the old barn position
  - Fix: restage the outro cameras on the barn at about (709, 22) (R-273 (5)) so the Whirligig in the hay is the picture.
- **G11#6** (partly, craft · should) The four disguises are not worn in play
  - Fix: `setEquipmentOverride` during each objective (AGENTS.md player-gnome rule): the plain cap (head) in #39, the
    `faculty-gown` (back) in #46 p1, the waiter outfit and tray (held) in #50, the caddy bib (neck or back) in #52 p1;
    clear on completion and on fail. A small additive hook in `quests.ts` (an objective `wear` field read on start/stop)
    plus the `app.ts` wiring. Not a new system: it calls the gnome package's own API.
- **G11#22** (partly, craft · should) The Standing Lady stays at Wader's Rest after #51 tows her to Hedgeworth
  - Where: baked at `societies/flock/build.ts:104`; W14 lists "Wader's Rest" in `where` (`worldChanges/defs.ts:71`) but
    builds only the scar. Fix: hide her at Wader's Rest once #51 is done (the existing world-change path) and drop the
    stale `where` entry, or build the Wader's Rest change it names.
- **G5#33** (partly, craft · should) The m42 quest car spawns untaped
  - Where: `quests/story/42-rutbottom-impound.ts:62`; Lulu's banter says "Taped up like a parcel. Tear it off". Fix: tape
    the quest car (the Impound's tape kit) until the player drives it out; move the m42 stage description to the Impound
    (x 1010..1032, z -616..-600).
- **G12#4** (partly, craft · should, D7) A mid-finale save resumes without the act IV setups
  - Where: `quests/questSave.ts:56-76` `migrateFinaleSave`. Fix: when an old save is mid-finale, queue it to resume at the
    first act IV row it has not done (the chain queue FX21 built), framed "Before the Even Cut"; test with a fixture save.
- **Carried FX24** (should) Touch check at the All Hats camp after the crate swap
  - Fix: `node tools/gta-touch-check.mjs` at (248, 90), 390x844 and 844x390, with a save past W16 (`--storage`) so the
    tents stand; fix any overlap.
- **G10#28 + G10 N4** (partly + nit, craft · could) Stale #15 strings
  - Fix: Turfton FM's bulletins "a papier-mache Boot the size of a shed" (`radio/content.ts:323,364`); the #15 stage
    (`quests/stages/turftonB.ts:181,186`) `kind: 'zero-turn'`, "Pip's getaway Zero-Turn".
- **G10 N5** (nit, craft · could) #22's journal line contradicts choice A
  - Fix: `previously.ts:31`: "You toured Vesper's penthouse, said no to living in it, and left the city."
- **G12 N6** (nit, craft · could, D48) The two ending images
  - Fix: B: a `keyLights`/emissive boost on the grid stripe for that shot (or an ambience dim step for the last 6 s, or a
    lower camera along the stripe); A on a portrait phone: aim so one clover patch is between Bracken and the camera.
- **G11#17** (resolved, carried · could) The Test Cut deck's blades do not turn: spin them in the m52 scenes.
- **Carried FX24** (could) A post stands over Pip on the #68 roof; the #64/#70 p2 copter climb does not show the Combine:
  re-frame both.
- **Carried FX23** (could) The #44 patrol-boat chase is untested headless: try the browser quest sim
  (`node tools/quest-sim.mjs` without `--headless`) on #44; otherwise list it as untested in the report.

### Decisions this epic applies (quoted from decisions.md)

- **D64 (decision):** "(a). Cards: 'END OF ACT III' (`ch3c.ts`); 'ACT IV — SANDPIT PROTOCOL' (#54); the finale card is
  'THE EVEN CUT' with no number. Journal chip: '★ Act I' to '★ Act IV' in Roman numerals. Map in `journal.ts`: `chapter`
  1–4 → I–IV, and `chapter` 5 (the finale's four parts) → IV. The internal `chapter` field, the `chapterN.ts` file names
  and the save keys do not change. ... Add a test that no story `title` step contains 'CHAPTER'. Add a test for the
  journal chip's mapping (chapter 5 → Act IV). Grep any other player-facing 'Ch.' or 'Chapter' (the Gnomlet, toasts, the
  save slot label) and convert it the same way."
- **D67:** "`sq-pinwheel-linemen`, `sq-trellisdown-pickers`: formally deferred. Mark them 'deferred (batch 4)' in
  `gta-batch-3.md`'s tracking row and in `E18/contracts.md`, so no test or doc expects them." G7#16 stays a could, not in
  round 3; the react handle is deferred and the lines carry it.
- **D48:** both endings and Cam's two fates get their own on-screen answer. **D49 / GR6:** sincere beats need faces; no
  intro card or close-up over a near-black frame or the back of the speaker's head. **D53:** let the player fly at the end
  of #46. **D7:** veteran saves play act IV, framed "Before the Even Cut".

### Out of scope

- Row 43 (R2-FX07). "Tuesday" lines in act IV (G12 N5) and the Grommet rename in row 62 (R2-FX09, wave 4). Collision.
  New systems. Anything not listed.

## Risks and open questions (with the decision taken)

- The disguise hook touches the quest runner: run the full story sim and the fuzzer; if an override leaks after a fail,
  clear it on every objective stop.
- Re-blocked scenes must keep their timing: `pacing.test.ts` bounds stay green.

## Rules for every R2 fix epic (from decisions.md and fix-plan-r2.md)

- Decisions are final for batch 3 (GR1–GR10, D1–D68). If a ruled fix proves impossible, take the ruling's fallback (or
  its cheaper option) and record it in `review/rounds.md` under "Round 2". Do not reopen the question.
- **Collision belongs to CX1** (running now). Do not add or change colliders, prefab footprints, `addRooftop` or
  walkable surfaces unless an item here says so. If you find a walk-through or standing-inside defect, list it in your
  report for CX1. When CX1 merges, rebase on it and keep its coverage test and walk probe green.
- **GR9 scope guard:** no new systems (the round-1 exceptions only: the `previously` field, the reward chip, scene
  weather, the Gnomlet `mount(root)` adapter, the ambient-gnome `y`/`surface` field, the vehicle capsule, quest-scoped
  stage sets, choice-gated outro steps). No new online modes. Density passes are measured with
  `node tools/gta-perf.mjs --cpu 4` at 390x844 at the densest spot, before and after, and may raise frame time there by
  at most 15%; otherwise instance, merge or cut until they fit. If the machine is loaded, say so with the numbers.
- **GR10 keep list:** the sign and dialogue voice, the HOA as the butt of the jokes, the gentle Flock, the kind moles,
  act IV's voices, Radio Adagio, the Spine Cut and the World's Edge, Casual handling and Casual-chassis traffic, the
  comms card on desktop, Gnomey Bird, the moored-only Bathtub Queen, "Tours at noon. Cargo at midnight." Rewrites add a
  clause; they do not replace a scene. Round 2 prefers **dressing what is there** over building more of it.
- **GR1 lore:** signature images change the game; positions, counts, colours and small facts change the lore. Every lore
  change gets a ruling appended to `docs/lore/rulings.md` (next free number on your branch; the orchestrator renumbers in
  merge order). `npm run lore` must pass.
- **D25:** a running gag appears once per place and about three times per region. Do not add a new "Tuesday", "41",
  "two hats" or "eleven" line; R2-FX09 audits them at the end.
- Priorities: **must** is done this round; **should** is done unless it blocks a must; **could** only if there is room.
  Bundle nits several to an issue.
- Edit only the files this brief owns. Hot files (`config.ts`, `app.ts`, save keys, the prefab catalog index,
  `rulings.md`, `AGENT_INDEX.md`) take small additive edits only; conflicts are resolved at merge.
- Prefab rule for every new object (`@lawn/prefabs`: reuse first, add a `PrefabDef` only if none fits), the z-fight rule
  for anything flat (`flatLayer(material, LAYER.<x>)`), mobile by default (390x844 and 844x390, 44 px targets), LF line
  endings. Workers (`haiku-worker`) never commit; the lead commits on its branch.
- Load: at most ~25 worker issues. If decompose finds more, do the musts first, commit a working state, and report the
  rest as deferred with the reason.

## Done when

- Build and game tests pass (incl. `comms.test.ts`, `unlocks.test.ts`, `foundersGreenNames.test.ts`,
  `quests/story/*.test.ts`, the new D64 and hand-back tests).
- `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts`: 0 faults; none of the 12 re-blocked side scenes in the
  "Key frames" list, all in `KEY_FRAME_STRICT`.
- `node tools/quest-sim.mjs --headless --suite story` (89 runs, both endings of #21 and #70) and
  `node tools/quest-fuzz.mjs` green; smoke clean; `npm run lore` passes.
- Touch check at the All Hats camp (with the W16 save) clean.
- Scene frames from `?cutscene=<id>` into `review/shots/R2-FX08/` for every re-blocked scene, `even-cut-outro-a-35`,
  `even-cut-outro-b-left-37.8`, `cams-cell-mid-10`, `m58-the-reeves-barn-outro-*`, and the cards.
- Both musts resolved; report in at most 30 lines.
