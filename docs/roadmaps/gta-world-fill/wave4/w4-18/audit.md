# W4-18 audit: tree heights

Tree prefabs: `broadleaf-tree` (golf.ts, "a tenth of its course size", about 0.75 m at scale 1), `cone-pine`, `snow-pine`, `palm-tree`, `giant-oak` (about 2.5 m per unit scale, drawn at 4 x 0.9..1.5). Many other tree sources (campus, Pardonlin plane trees, west country, fringe belt, hamlets) are hand placed and out of scope.

Scatter: every scattered tree in `src/biomes.ts` goes through `tree()` (via `treeAt`, or directly: village palms, farm edge trees). Scale was drawn with `uni()` per region recipe (`gta-*-scatter`), e.g. `uni(0.85, 1.25)` for forest broadleaf, `uni(0.9, 1.2)` farm, `uni(0.8, 1.2)` highland pines.

## Before (10th / 90th percentile height; x = p90 / p10)

| region | n | p10 | p90 | spread |
|---|---|---|---|---|
| dust-flats | 6 | 0.74 | 0.74 | x1.00 |
| mossy-wood | 853 | 0.70 | 9.57 | x13.7 (oak-driven) |
| frostbite-fells | 630 | 6.18 | 8.16 | x1.32 |
| cloverfield-farms | 98 | 0.70 | 0.89 | x1.27 |
| north-highlands | 352 | 2.06 | 7.79 | x3.79 |
| south-shore | 125 | 0.69 | 0.86 | x1.25 |
| east-campus | 294 | 0.71 | 0.94 | x1.33 |
| west-estates | 140 | 0.72 | 1.02 | x1.42 |
| pardonlin | 94 | 0.62 | 0.79 | x1.26 |
| the-unmown | 425 | 0.71 | 2.59 | x3.63 |

## After

From `src/trees/heights.test.ts` (run with `TREE_PROBE=1` to print): dust-flats x2.81, mossy-wood x12.7, frostbite-fells x2.68, cloverfield-farms x2.69, north-highlands x5.92, south-shore x2.57, east-campus x2.84, west-estates x3.09, pardonlin x2.55, the-unmown x6.29.

## Method

`src/trees/heights.ts`: one table `TREE_HEIGHTS` (lo and hi factor, metre cap per region). The scale the scatter drew is multiplied by a log-uniform factor chosen by a position hash, so no random numbers are drawn and the placement of every tree and every later scatter is unchanged. Heights are clamped to the region cap and to 25.

Note: the broadleaf-based regions' trees are only about 1 m tall in this world, so their caps are in that scale (about 1.6 to 3); the forest and the fells have real tall trees (caps 24 and 16).
