# W4-21b hand-placed trees, the rest

The areas W4-21 left alone. Counts are of the built plans, measured by `src/trees/handPlaced.rest.probe.test.ts` (`HANDTREE_BEFORE=1` switches the variation off). Height is metres; spread is p90/p10.

| Area | Where placed | Trees | Height p10 / p90 before | after |
| --- | --- | --- | --- | --- |
| Hunter camps | `country/campsBuild.ts` `settingOf`: the copse (4 broadleaf, 3 giant oak) round `camp-west-1` and `camp-west-3`, and the corner oak of the hedge-corner camps `camp-west-2` and `camp-north-1`; positions turned to world by `worldOf` so each camp's copse differs | 16 | 0.89 / 3.50 m (x3.92) | 0.53 / 3.26 m (x6.20) |
| Windfall Croft | `country/croft.ts` `croftTreePieces`: five `croft-apple-tree` along the south wall, x 70, 82, 94, 106, 114 at z 559 | 5 | 4.80 / 4.80 m (x1.00) | 2.30 / 7.28 m (x3.17) |
| Brassknock Manor | `country/manor.ts` `manorTreePieces`: four `euro-plane-tree` in the garden corners, x -1198 and -1102 at z 52 and 80 | 4 | 8.90 / 8.90 m (x1.00) | 3.54 / 9.47 m (x2.67) |
| Desert palms | `scenery.ts` landscape belts (`palm-tree` at 40 % of the desert belt points) and `fringe/ground.ts` `planEdgeGreen` (palm clumps in dust-flats) | 267 | 6.36 / 8.63 m (x1.36) | 3.94 / 11.72 m (x2.97) |

Method: `handTreeScale` in `src/trees/heights.ts` (the same position hash as W4-21 and the scatter, per-area ranges `camp`, `croft`, `manor`, `desert` in `HAND_TREE_HEIGHTS`). Applied at each plan: `varyHandTree` for the camp, croft and manor pieces, `handTreeScale` directly for the two palm sites. No tree moves, no random draw is added or skipped, no prefab changes, none is over 25 m (area caps 20, 9, 22, 14 m). The camp's trunk colliders follow the varied scale.

Not touched: the biome-scatter trees (already varied by region in W4-18, including the desert village palms) and `outskirts/town.ts` green palms (Pebblewick's four hand-set palms, sized by `size`, not in the list for this item).
