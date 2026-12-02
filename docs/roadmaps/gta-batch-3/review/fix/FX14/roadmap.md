# FX14 roadmap: the east (Rootwell campus, the Anthill, Rootwell Field, Pinwheel Ridge, Rutbottom)

Brief: `../FX14-the-east.md`. Findings G5#4-19, 21-35 (31), plus two hand-offs (the lecture-hall benches from FX02, the
Anthill's stepped tier from FX06). Decisions D17 (build the Field Station), D22 (keep the pinwheel plates, swap BIG RED),
D23 (the bell stops the quad). Issue texts: `issues/` (environment shared by all: `issues/_env.md`).

## Shape

| Epic | What | Done when | Issues |
|---|---|---|---|
| 0 Foundation (lead) | `campus/questFlags.ts` (`questDone`, `questStep`, `?questdone=`), stubs `campus/quad.ts`, `eastEdge.ts`, `moundDressing.ts`, `carPark.ts` (wired into `campus/index.ts` and `world.ts` parked), `QUAD_SPOTS` and `FIELD_STATION` in `campus/types.ts`, the lodge's role ("RESIDENCE AND APOLOGIES", G5#17), two new prefab catalog files `gta-east-kit.ts`, `gta-east-field-kit.ts` registered | tsc, questFlags test | 0 |
| A Kit and self-contained fixes | 11 parallel issues, one file set each | prefab tests, game tests, re-shots | 11 |
| B Placement | 11 issues placing epic A's prefabs (B8 needed none and ran with A) | build, tests, re-shots | 11 |
| Lead | lore (rulings, entries), the golden layout, re-shoots, checks, result.md | all checks | - |

### Epic A (parallel; no file under two issues)

| Issue | Findings | Owns | Agent | Port |
|---|---|---|---|---|
| A1 pinwheel prefabs | G5#26 (must), #27 masts, #28 pronouns, #29 | `gta-pinwheel-campus-props.ts` | Sonnet | 5541 |
| A2 anthill prefabs | G5#19, #21 kit, #4 kit, #25 kit | `gta-anthill-field.ts` | Sonnet | 5542 |
| A3 campus building prefabs | G5#8, #14, #9, #13 kit | `gta-campus-buildings.ts`, `gta-campus-halls.ts` | Sonnet | 5543 |
| A4 campus props | G5#18, #17 kit, #28 | `gta-campus-props.ts`, `gta-campus-gear.ts` | Sonnet | 5544 |
| A5 east kit (campus) | G5#7, #8, #9, #10 kit | `gta-east-kit.ts` | Sonnet | - |
| A6 east kit (field, bowl) | G5#6, #24, #30-34 kit | `gta-east-field-kit.ts` | Sonnet | - |
| A7 terrain | G5#1 hand-off, #5, #27 crest | `terrainPaint.ts`, the summit flatten, `trail/anthill-road`, `mound.test.ts`, m46 camera, kernel if needed | Sonnet | 5547 |
| A8 Rutbottom jumps | G5#30 | `raceTrack/defs/rutbottom.ts`, new `rutbottomAir.test.ts` | Sonnet | 5548 |
| A9 campus life | G5#12 (D23), #7 people | `campus/life.ts` | Haiku | 5549 |
| A10 lecture hall | G5#11, FX02 hand-off | `campus/interiors.ts` (uni-lecture), `interiors/entryView.test.ts` | Sonnet | 5550 |
| A11 wind farm | G5#23, #27, #28, #29 | `campus/windFarm.ts` | Haiku | 5551 |

### Epic B (after A)

| Issue | Findings | Owns | Agent | Port |
|---|---|---|---|---|
| B1 grounds | G5#10, #9 railings, #13 lamps, #16 DEAN paint | `campus/grounds.ts` | Sonnet | 5561 |
| B2 quad | G5#7 | `campus/quad.ts` | Sonnet | 5562 |
| B3 buildings | G5#8, #9 backs, #13 windows/clock, #14, #23 Clod | `campus/buildings.ts` | Sonnet | 5563 |
| B4 story | G5#15, #17 cheque | `campus/story.ts` | Haiku | 5564 |
| B5 observatory | G5#19, #21, #22, #23, #4 doors | `campus/observatory.ts` | Sonnet | 5565 |
| B6 mound flanks | G5#4 | `campus/moundDressing.ts` | Sonnet | 5566 |
| B7 east edge | G5#6 (D17), #5 props | `campus/eastEdge.ts`, one line in `campus/index.ts` | Sonnet | 5567 |
| B8 car park | G5#16 | `campus/carPark.ts` | Haiku | 5568 |
| B9 bowl plan | G5#30 marks, #31 breaks, #32, #34, #35 | `rutbottom/plan.ts` | Sonnet | 5569 |
| B10 bowl surface + impound | G5#31 ruts, #30 lip line, #33 | `rutbottom/index.ts` | Sonnet | 5570 |
| B11 Rootwell Field | G5#23, #24, #25 | `campus/field.ts` | Sonnet | 5571 |

Epic B places the prefabs epic A makes, so it waits for A (each B worker can then read the final parts it places).

## Contracts decided in the plan

- Named prefab parts the game reads: `window` (lit at night: dorm, library, window rows, tower cab, field hut), `clock-face`
  (Plumbob Hall), `fascia` / `poster` (grandstand back), `name-board` (gate arch), `name-panel` / `slit` (observatory),
  `cheque-face`, `label` (plot stake), `board` (Dirt Bowl gate frame).
- Quest-driven swaps read the quest save through `campus/questFlags.ts` (no app.ts wiring): the Anthill's north door after
  `sq-anthill-rent`, the Impound after `m42-rutbottom-impound` (the slot at the quest car's spawn (1018, -609) hides from
  objective 1).
- The quad's spots (`QUAD_SPOTS`) are shared by `quad.ts` (objects) and `life.ts` (students); the Impound rectangle
  x 1010..1032, z -616..-600 is kept free by `plan.ts` and filled by `index.ts`.
- Night light without real lights: `coast/nightLights.ts` (`nightGlowMat`, `lightPool`), stepped every frame by the coast.
- `layout.golden.json` is regenerated once by the lead at the end (terrain, jumps, parked cars and colliders change it).

Online: nothing new to sync (all scenery; the quest swaps read each player's own save). Mobile: no new controls; phone
shots per issue.
