# R2-FX08 result

Branch `feat/gta-r2-fx08` off `gta-next` 72b4bea1. Status per item (checked against the code before changing).

| Item | Status |
| --- | --- |
| G11 N1 + G12 N1 + D64 ACT cards and chip | open, fixed: "END OF ACT III", "ACT IV — SANDPIT PROTOCOL", "THE EVEN CUT"; chip "★ Act I..IV" (`actChipText`, chapter 5 -> IV); `cutscene/actCards.test.ts`. Other "Chapter" strings found are dev-trainer labels only (`questSim/trainer.ts`, `trainer/sections/progress.ts`), left. |
| D67 deferrals | open, fixed in `gta-batch-3.md` tracking rows and `E18/contracts.md` ("deferred (batch 4)"). The batch-PR deferral list line in `rounds.md` is added (see "Round 2" there). |
| G12#3 + G12 N2 Cam's epilogue beat | open, fixed: `ch5.ts` spawns its own sweeping Cam for "freed", a broom prop for "left", hides `world-change-W19` while it plays. |
| G10#11 + G10 N2 + G12 N7 Cam's looks | open, fixed: m62 cell actors wear `CAM_VEST_LOOK`; W19 prop uses `CAST['turncoat cam'].look`; `TURNCOAT_LOOK` deleted; R-280 gained "In the epilogue he wears the apron again." |
| G10 N3 side scenes: backs of heads | open, fixed: 9 scenes (drydock intro/outro, porcelain-blues intro/outro, fescue hollow, big-lou, grid-truthers, mulch-pyramid) re-blocked, in `KEY_FRAME_STRICT`. |
| G11 N3 + G11#21 Tessie, hose-revolt | open, fixed: Tessie intro restaged at the Last Tube with "Saw her from the sea."; tessie intro/tabloid and hose-revolt intro pass key frames and are strict. |
| G12 N4 porcelain-support | open, fixed, strict. |
| G11 N2 #46 hand-back | open, fixed: `handBackAircraft` (sceneVehicles.ts) called from `director.finish()`; `cutscene/handBack.test.ts`. |
| G12 N3 #58 barn outro | open, fixed: re-staged on the barn at (709, 22). The stage file `s58-the-reeves-barn.ts` (not owned) still has old comments. |
| G11#6 disguises | open, fixed: objective `wear` field, `deps.wear` hook in `quests.ts`, `player.setDisguise`, cleared on stop/fail/complete/abandon (`quests/disguise.test.ts`). #39 plain cap (new `plain-cap` prefab), #46 p1 faculty-gown, #50 tray only (no waiter prefab), #52 p1 caddie towel (the bib has no wear slot). |
| G11#22 Standing Lady | open, fixed: the Lady is her own group, hidden once m51 is done (`syncStandingLady`, polled by the flock life update); stale "Wader's Rest" dropped from W14 `where`. Her leg collider stays (collision is CX1's); layout golden regenerated on purpose (she left the static batch). |
| G5#33 m42 car taped | open, fixed: `taped: true` on the steal-deliver objective, `lowriderTapeWrap()` from `rutbottom/impound.ts`, shed 10 m out of the pits. The m42 stage description already points at the Impound (done by FX14). |
| G12#4 mid-finale save | open, fixed: `migrateFinaleSave` sets an unfinished finale aside while any act IV row 54-69 is undone, so the chain queue serves the setups first; fixtures in `finaleSave.test.ts`. In-progress finale objective progress is not kept (replays after the setups). |
| Carried FX24 touch check, All Hats camp | see shots below |
| G10#28 + N4 stale #15 strings | open, fixed: radio "Boot the size of a shed" (2 bulletins), #15 stage `zero-turn`. |
| G10 N5 #22 line | open, fixed in `previously.ts`. |
| G12 N6 the two ending images | carried over (could). |
| G11#17 Test Cut deck blades | carried over (could). |
| FX24 #68 roof post, p2 copter climb | carried over (could). |
| FX23 #44 patrol-boat chase | carried over (could); still untested headless. |
