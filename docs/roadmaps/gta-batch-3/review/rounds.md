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
