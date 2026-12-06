# W4-21 hand-placed trees

Tree prefabs placed by hand (not the biome scatter): `euro-plane-tree`, `giant-oak`, `broadleaf-tree`. Counts are of the built plans, measured by `src/trees/handPlaced.probe.test.ts`.

| Area | Where placed | Trees | Height p10 / p90 before | after |
| --- | --- | --- | --- | --- |
| Campus | `campus/grounds.ts` `planGroundTrees` (16 planes along the drive, 8 oaks round the halls; those clear of paths), `campus/quad.ts` (avenue planes, two shade oaks) | 64 | 7.12 / 9.34 m (x1.31) | 4.65 / 12.77 m (x2.75) |
| Pardonlin | `pardonlin/districts/{oldTown,teacupQuays,leftBank,gardens,lanes}.ts` and the `fill.ts` planting, all through `pardonlinPlans()` | 2944 | 8.90 / 8.90 m (x1.00) | 4.64 / 13.37 m (x2.88) |
| West country | `country/westCountry.ts` copses (6 copses, broadleaf and oak) and the lone oak | 55 | 4.60 / 9.63 m (x2.09) | 2.80 / 8.15 m (x2.91) |

Method: `handTreeScale` in `src/trees/heights.ts` (same position hash as the scatter's `variedTreeScale`, area ranges in `HAND_TREE_HEIGHTS`), applied through `varyHandTree` at each area's plan. No tree moves, no random draws, prefab untouched, none over 25 m.

Not touched (not in the three areas, or not a tree prefab id): `country/campsBuild.ts` camp trees, `country/croft.ts` apple trees, `country/manor.ts` garden planes (west-country manor, 1 loop), the desert roadside trees.
