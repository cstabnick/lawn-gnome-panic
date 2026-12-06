# R2-FX04 result: Pardonlin backyards, edges, forecourt

Branch `feat/gta-r2-fx04` off `gta-wave-3` (0d2ce542). Shots (git-ignored): `review/shots/R2-FX04/{before,final,night,r2}`.

| Finding | State before | Result | Evidence |
|---|---|---|---|
| G2#2 + D60 + N2 blocks as courtyards/backyards | open (W4-14 only planted trees/benches) | fixed for `block-lb` + 2 more Left Bank blocks + 3 Old Town courts (yards.ts, yardKit.ts): walls, one ajar gate per block, 3 vignettes + laundry quarrel; N2 rectangle covered by the yard patches | `final/block-lb.png`, `r2/*` |
| G2 N1 lawn margins | open | fixed: generic `frontFill.ts` fill-to-fronts pass (~430 flag bands), Groan alley setts; `groundPlan.test.ts` extended (tolerates 5 bare slices) | `r2/ot1,groan,thymes`, `final/platzqueue.png` (east Platz now setts) |
| G2#3 Platz west / spawn | already fixed in large part by W4-14 (plane ring, hedges, benches, gravel); boules pitch not added | already fixed (partly); carried over: boules pitch with players, spawn flower stall | `before/boules-back.png` |
| G2#4/#9/D62 Thymes canal | open | fixed: dark quay wall + coping in the Jardin stretch, landings with low balustrade only at the parterre axis, 5 stepping stones, sign line (spoken by a new talker), axis view opened; lore + R-284 | `stones5.png` |
| G2#8 Basin Quay | open | fixed: quay paved either side of the allee, terrace end with bollards, lamps, bench. No water view possible (water is west) | `gd3.png` |
| G2#19 night Platz | open | fixed: 7 lamps, bandstand/fountain/boules glow discs, 8 facade spill discs | `night/` |
| G2 N6 + D62 forecourt | open | fixed: 8 chairs facing the steps + sign, poster column, music stands, 2 queue gnomes; Boulevard kerb rectangle kept clear | `final/adagio-close.png` |
| G2#25 perf (GR9) | open | measured (below) | below |
| G2 N3 folly text | open | fixed (gardens.ts, the-folly.md, INDEX) | |
| G2#21 Pot plaque | open | fixed: plate 2.7x1.1 | `pot2.png` |
| G2#14 kit variants | could | carried over | |
| G2#22 Wicket board | code only | fixed: board faced the plank fence; moved to x -1410 facing the road. Stamp/kepi not re-checked | `welcome8.png` |

## Perf (gta-perf, 390x844@2x, unthrottled: `--cpu 4` timed out loading on this loaded machine; machine loaded)
| Leg | before avg ms / draws / tris k | after |
|---|---|---|
| Platz | 15.3 / 655 / 3370 | 16.2 / 714 / 3441 |
| Market | 13.0 / 324 / 2316 | 12.9 / 321 / 2305 |
| Block-lb | 11.0 / 194 / 998 | 10.8 / 209 / 1015 |
Platz +6% frame time (within 15%); the rest flat.

## Checks
tsc clean; build OK; `npm run lore` OK; smoke OK (`gta-gnomlet`). Full suite: 4 failures, all handled: layout golden regenerated on purpose (Pardonlin walls/boxes), meets resident inside the yard wall (wall moved west), collision coverage (bread basket given a collider), quests "trapped inside a building" is a 30 s load timeout and passes alone. zfight: Jardin run had no pair near the canal (58 pre-existing elsewhere); not run for the yards after the last change.

## Carried over / notes for others
- Boules pitch and spawn flower stall (G2#3), G2#14 kit variants, no turf kerb strip (no turf ground kind), rose walk/rill court not opened separately (view along the axis only), zfight at the yards, `--cpu 4` perf, re-shoots at 390x844 and a lane touch check.
- Files touched outside the brief: `src/roundaboutIslands.ts` (plaque), `pardonlin/talk/*` (7 talkers for new signs), `src/data/layout.golden.json`. Rulings R-284..R-286 need renumbering at merge.
