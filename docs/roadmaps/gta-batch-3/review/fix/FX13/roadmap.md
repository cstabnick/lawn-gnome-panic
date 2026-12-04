# FX13 roadmap: Capwood and the Capwood Run, the Hatbrim, Mittenholt and the High Tarn

Brief: [../FX13-capwood-and-hatbrim.md](../FX13-capwood-and-hatbrim.md). Decisions D13, D25, D58.
Load: at most four workers at once (the account is near its limits).

## Foundation (lead, before the workers)
- D25 / G4#31 running gags: "FOUND: 9 left mittens" (Mittenholt board and lore); "Two hats essential" kept on one
  road sign (the other Brim Gap Road sign now "Gritted: in spirit."); the Brim Walk sign "Mind the gap. It minds you.";
  the register's "Wore two hats" entry is now "Brought a spare hat. Lent it at the gap."; the camper's board "WENT FOR
  HELP. HELP WENT TOO." (vignette "Went For Help"). Kept: "41" on the sheep (tag and tally) and Velma's buns, Theo's
  "since Tuesday" at Pail Pond.
- FX12 hand-off: Mittenholt's snow lumps moved off the green and its frost ring onto the snow (46-62 m out).
- Lore: G4#24 ("Red on top, pink beneath"), the Glow Jar (D25 / G4#30) in `capwood.md`, `capwood-cap-count.md`,
  `the-great-ring.md`, `orris-lens.md`; R-264 after the workers land.
- Baseline perf at the Capwood core (phone, `--cpu 4`): avg 50.2 ms, p50 45.9 ms, p95 75.1 ms, 150 draw calls.

## Wave 1 (parallel, one owner per file)

| Issue | Owner files | Findings | Model |
|---|---|---|---|
| A Capwood Run climb | raceTrack/defs/capwoodRun.ts, raceTrack/capwoodRun.test.ts, capwood/runPlan.ts (+test), quests/dirtRaces.ts gold time | G4#17, G4#22 (fade), G4#23 | Sonnet |
| B Capwood forest | capwood/forestPlan.ts, forest.ts, forest.test.ts | G4#18, G4#19, G4#20, G4#30 | Sonnet |
| D1 Keyhole and sock | prefabs `keyhole-arch`, `woolly-sock-lodge`; mountainRoutes/spinePlan.ts (+tests) | G4#25, FX12 sock hand-off | Sonnet |
| D2 Hatbrim cuts, walk, pads | mountainRoutes/defs/brimGapRoad.ts, brimWalk.ts, hatbrimPads.ts, types.ts, pads.ts, surface.ts, brimGapPlan.ts, hatbrimPlan.ts (+tests) | G4#27, G4#28, G4#29 | Sonnet |

## Wave 2

| Issue | Owner files | Findings | Model |
|---|---|---|---|
| C Gill Ford | capwood/run.ts (+ run.test.ts) | G4#21, G4#22 (verge, if in run.ts) | Sonnet |
| E High Tarn | water.ts, config.ts (one line), hud.ts (minimap ellipse), north-highlands.level.json `water/high-tarn`, living/highTarn.ts (+tests) | G4#26 | Sonnet |

C waits for A because A shifts the fords' `s`; E waits only for a free worker slot.

Lead after the waves: golden layout, lore ruling, re-shoots of every finding's spot, checks (build, tests, smoke,
zfight, perf at the Capwood core, the Rise and the coast for FX11/FX12), `result.md`.

Issues: [issues/](issues/) (each is used with `_env.md`).
