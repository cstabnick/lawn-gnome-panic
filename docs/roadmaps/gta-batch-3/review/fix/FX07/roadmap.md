# FX07 roadmap: Turfton landmarks, Founders' Green before and after, the Even-Estates

Brief: `../FX07-turfton-landmarks-green-estates.md`. Branch `fix/FX07`. Issues: `I1.md` .. `I8.md` (full text each).
At most 4 workers at once (account limits).

## Foundation (lead, committed first)

- `worldChanges/registry.ts` + `runtime.ts`: `registerWorldState(key, show(isOn), builder)`: a builder shown while a
  predicate over the changes that are on holds (a place's *before* dressing, or an always-on controller). `WorldChangeCtx`
  gains `isOn(id)` and `saves()`. No news, never in WORLD_CHANGES.
- `country/estates.ts`: `EstateStage` ('survey' | 'build' | 'cancelledA' | 'beigeB'), `estateStageFor`, `estateStage`,
  `setEstateStage`, `onEstateStage`, `stageScoped(obj, boxes, world.boxes, when)` (colliders spliced like stageSets.ts).
  `worldChanges/rows/estates.ts`: the `estates-stage` controller (W17 by ending > W02/W18 > #7 active > survey;
  `?ending=B` for shots). Survey -> build switches when #7 *starts*, because #7 itself is played on the built site.
- `parks/greenOpen.ts` (`greenOpen()`, `greenName()`), `parks/blocks.ts` (`name` before W03, `openName` after,
  `parkNameNow`), `mapPois.ts` (park labels by W03; Turfton City Hall blip).
- Empty prefab catalogs registered: `gta-city-hall.ts`, `gta-double-pot.ts`, `gta-condemned.ts`, `gta-survey-kit.ts`;
  `worldChanges/rows/doublePot.ts` stub imported by rows/index.ts.

## Shape

| Wave | Issues | Model | Done when |
|---|---|---|---|
| 1 | I1 City Hall, I2 Double Pot, I4 Green dressing, I5 Estates stages | Sonnet | tsc, own tests, prefabs test, shots |
| 2 | I3 Green names + GR2 test (Haiku), I6 Estates life/lights/boulder (after I5), I7 Thorne lobby (after I1, world.ts), I8 lore | Haiku / Sonnet | same; `npm run lore` |

Dependencies: I6 needs I5's stage groups (same subsystem; estatesLife reads them). I7 edits world.ts after I1 (same
file). Both start in wave 2, so no queue inside a wave.

| Finding | Issue |
|---|---|
| G1#2 City Hall | I1 (+ lead: map POI) |
| G1#7 / G10#2 Founders' Green before #15 | lead (names, map), I3 (toasts, app, #9/#14, unlocks, GR2 test), I4 (notices) |
| G1#8 / G1#9 Estates | lead (controller), I5, I6 |
| G1#10 Double Pot | I2 |
| G1#23 W03 opening crowd | I4 |
| G1#25 Thorne Tower / Mulch Club | I7 |
| G1#26 site nights | I6 (fireflies: FX01) |
| G1#29 lore drift | I8, I4 (greenAndBarn header) |
