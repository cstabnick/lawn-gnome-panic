# R1 fix round: notes per epic (fallbacks taken, perf measurements)

## FX09 Pardonlin's ground
- D9 item 4: the Thymes is sunk through its course config (`WATER.courses.thymes.freeboard` 1.8, `bank` 0.5): no kernel change, so the ruling's main option was taken, not the fallback.
- GR9 perf, `node tools/gta-perf.mjs --cpu 4` at 390x844, before -> after (avg / p95 ms): Grand Platz 107.5/145.8 -> 72.1/111.8, Rue Ouest 70.7/104.3 -> 52.2/74.8, Beetle Market 45.4/69.4 -> 46.7/68.4 (+3%). Draw calls rose (market 123 -> 454 avg); details in `fix/FX09/result.md`.

## FX13 Capwood and the Hatbrim
- D13 #17: the climb could not keep 2.7 km inside the room the Fells leave (the Speedway to the east, the region border, the highways, the descent). It is 2,551 m in total (rule: 2.5 km or more), one hairpin by the paddock and one long flowing loop. Rock paint on its cuts was not used: D58 allows rock only in the Hatbrim and the Highland Spine, and the climb's worst cut is 1.99 m.
- G4#27: widening the Brim Gap Road's `fade` (10-14 tried) breaks the Hatband dirt-bike drive-along next to the road, so the batters keep `fade` 9; the fix is dressing (rock clusters, scree, drystone walls). The snow-line wobble needs the region paint and the kernel (not FX13's): carried.
- G4#28: the Bobble's summit pad is small and round (r 2.2); act IV's beacon mark (m64a / e70a) needed footing on the dome's flank, so a second small round pad `beacon-stance` is levelled at the natural ground there.
- GR9 perf, `node tools/gta-perf.mjs --cpu 4` at 390x844, Capwood core, before -> after (avg / p50 / p95 ms, draw calls): 50.2 / 45.9 / 75.1, 150 -> runs 56.6 / 52.9 / 77.0, 176 and 50.6 / 45.5 / 89.0, 166 (mean +7 % avg; within the 15 % rule).
- FX11/FX12 re-measure (same tool, no before numbers on this machine): Pail Pond 64.1 / 52.4 / 87.5 (321 calls), Snowdrop Slope 45.4 / 44.4 / 70.4 (167), Saltbucket coast 45.0 / 43.9 / 75.1 (218), coast west 33.2 / 30.4 / 45.7 (97).

# Round 2: editorial review counts

Twelve editors re-reviewed their groups against round 1 (`round2/G1`–`G12`); the decider ruled D60–D68. Fix plan:
[`fix-plan-r2.md`](fix-plan-r2.md), epics R2-FX01–R2-FX09 in 4 waves (collision is CX1's). Round-1 findings by status,
and new findings by severity:

| Group | R1 findings | resolved | partly | open | regressed | new blocker | new polish | new nit | spirit (new) |
|---|---|---|---|---|---|---|---|---|---|
| G1 Turfton | 30 | 27 | 3 | 0 | 0 | 0 | 3 | 5 | 0 |
| G2 Pardonlin | 30 | 23 | 7 | 0 | 0 | 0 | 4 | 3 | 1 (N4) |
| G3 The coast | 32 | 24 | 8 | 0 | 0 | 1 | 4 | 6 | 1 (N10) |
| G4 The north | 33 | 29 | 3 | 1 | 0 | 0 | 4 | 2 | 0 |
| G5 The east | 35 | 30 | 5 | 0 | 0 | 0 | 2 | 1 | 1 (N1) |
| G6 The west and wild | 30 | 25 | 3 | 1 | 0 | 0 | 1 | 3 | 0 |
| G7 Vehicles | 26 | 24 | 0 | 2 | 0 | 0 | 2 | 2 | 0 |
| G8 Activities and jobs | 34 | 29 | 5 | 0 | 0 | 0 | 1 | 4 | 0 |
| G9 UI, audio and feel | 34 | 30 | 4 | 0 | 0 | 0 | 2 | 2 | 0 |
| G10 Story I–II | 31 | 28 | 3 | 0 | 0 | 0 | 2 | 3 | 0 |
| G11 Story III | 32 | 29 | 3 | 0 | 0 | 0 | 3 | 0 | 0 |
| G12 Story IV and lore | 28 | 25 | 3 | 0 | 0 | 0 | 4 | 3 | 0 |
| **total** | **375** | **323** | **47** | **4** | **0** | **1** | **32** | **34** | **3** |

Notes:
- G6: one round-1 finding (G6#28, giant deer) is closed by D20 and counted in neither column.
- G7's summary line says 22 resolved; its table has 24 resolved rows of 26 (2 open). G10's header says 27 resolved; its
  table has 28 of 31. The table counts are used here.
- No editor marked a row regressed, but G1 and G2 both saw G9#26 (rain under a blue sky) again; the fix plan treats it
  as regressed (R2-FX02). G5 N2 and G6 N2 are one finding, counted in G6. G5 N4 is a note, not counted.
- The one new blocker (G3 N1, the Spokewheel platform) is a standing-height defect and goes to CX1.
- Not a stop yet: round 2 still has a blocker and 32 polish findings. Round 3 re-reviews after R2-FX01–R2-FX09.

## R2-FX01 Ground paint soft edges
- D68: option (a) taken in full except its could (lee drifts on the plinths' north side): the cable trench runs 3 m north of every plinth, so a drift there would bury it.
- G4 N2 tarn shore: no levelled pad found; the ledge was the hard paint cells. Fixed with paint (shingle band), `water.ts` and the lay-by pad untouched.
- GR9 perf: not measured. The session's low-memory reaper stopped the dev server, the full test run and the re-shoot while four workers were shooting; smoke, zfight and `gta-perf --cpu 4` (Beetle Market, Capwood core, spawn) are owed on a quiet machine. Draw calls for the ground fall (one mesh per chunk instead of one per kind per chunk); fragment cost rises at paint borders only.

## R2-FX08 Story cards, faces, Cam, world state
- D67 deferral list for the batch PR notes: `sq-pinwheel-linemen` and `sq-trellisdown-pickers` (deferred (batch 4)), G7#16 (stays a could), the G8#6/#29 react handle (the lines carry it).
- Mid-finale old saves: the unfinished finale is set aside so act IV catch-ups play first; its objective progress is not kept (D7).
- Carried over (could): G12 N6 ending images, G11#17 deck blades, FX24 #68 roof post / p2 copter climb, FX23 #44 chase (untested headless).
- Standing Lady: hidden after #51, her leg collider box remains (CX1).
