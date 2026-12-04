# FX24 roadmap: story act IV and the lore base

Brief: [../FX24-story-act-4-and-lore.md](../FX24-story-act-4-and-lore.md). Findings: G12 (26). Branch `fix/FX24` off
`gta-batch-3b`. Dev server for shots: port 5524. Issues: [issues/](issues/) (each worker reads `issues/_env.md` first).

Goal: the finale plays through without driving away from it, Cam's code and choice pay off, both endings end
differently (D48), All Hats counts everyone (D55), the meridian stops for the god-machine, and the lore base matches
what shipped (GR1). GR4/GR5 for every act IV row; GR6 key frames for every act IV scene (incl. m54/m58, not re-shot
by FX05).

## Foundation (lead, committed first)

- `QuestDef.continues?: true` + runtime (`quests/quests.ts`: the next part starts itself 3 s after the prereq part's
  outro and banner; the giver stays as the reload fallback; `continues.test.ts` covers once-only and reload).
- `ChoiceOption.outroWhen` (choice-gated outro: the finale's ending played with Cam left) and `ChoiceOption.doneText`.
- W19 `bulletinB` (the broom on the bench) chosen by `WorldChangeDef.choiceQuest: 'm62-cams-cell'`
  (`w19Bulletin.test.ts`).
- Giver `meridian-crossing` at (-14, 7) (where row 69 ends) for all four finale parts; `continues` on finale p2, p3,
  final and `m64-all-hats-p2`.

## Shape

| Wave | Issues (model) | Done when |
|---|---|---|
| A | I1 finale p1-p2 (Opus), I2 finale p3/final/endings (Opus), I3 All Hats #64 (Opus), I4 lore status pass (Haiku) | tsc, targeted vitest, sim + fuzz for their rows, `npm run lore` |
| B | I5 rows 54-59 + ch4 (Sonnet), I6 rows 60-63 (Sonnet), I7 rows 65-69 (Sonnet), I8 lore rewrites + design docs + R-273 (Sonnet) | same |
| Lead | allow-lists emptied of act IV rows, act IV scenes added to `KEY_FRAME_STRICT`, re-shoots, full checks, result.md | build, test, lore, cutscene-report, smoke, sims |

At most four workers at once (account limits). Wave B starts when wave A is in.

## Findings to issues

| Finding | Pri | Issue |
|---|---|---|
| G12#1 | must | foundation + I1 + I2 + I3 |
| G12#2 | must | I1 (route line, PA cut off) + I2 (Juniper over the horns) |
| G12#3 | must | foundation (W19 bulletinB) + I6 (#63 brief) + I2 (Cam's epilogue shot) |
| G12#5 | must | I2 |
| G12#6 | should | I1 + I7 |
| G12#7 | should | I1 (slide off the deck) + I2 (p3 text) |
| G12#8 | should | I5 |
| G12#9 | should | I3 (+ I8 lore list) |
| G12#11 | should | I1 + I2 + I7 (`clearArea`, cones) |
| G12#12 | should | I7 |
| G12#13 | should | I3 (fallback reword) |
| G12#14 | should | I7 |
| G12#15, #17 | should | I8 |
| G12#16 | should | I4 |
| G12#18 | should | I5 (#54) + I8 (lore) |
| G12#19, #20, #23 | could | I8 |
| G12#21, #24 | could | I2 |
| G12#22 | could | I5 + I8 |
| G12#25 | must | I7 |
| G12#26 | could | I5 |
| G12#27 | could | I5 (#58), I6 (Rivet, #63), I7 (#68), I8 (Gnomecino) |
| G12#28 | could | I1 (p2 outro), I7 (m67, m69 intros) |
