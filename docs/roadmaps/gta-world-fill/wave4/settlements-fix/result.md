# Settlements pin fix (52 vs 55 houses)

## Finding

Bisected on the combined branch: the test passes at the tree-heights merge (531e448a) and fails right after W4-17
(91c0c31e). Terrain smoothing (W3-1) and W4-14 planting are not the cause.

The one real loss is a single house at world (800.1, 29), dust-flats, in the far-east cluster on the east-outer road.
The planner rejects it at the reserved-site check (`reserves.some(overlaps(grow(r, RESERVE_GROW), hRect))`): W4-17 added the
slot `fuel-east-outer` at world (800, 31.5), hw 14, hd 10 (rect x 786..814, z 21.5..41.5), right on that cluster's lot.
No other pinned house is rejected for a slot, slope, collider or water reason.

The other "lost" houses (mossy-wood, frostbite-fells, cloverfield-farms, tallgrass-commons, around 20 in all) are a cascade:
the planner shares one seeded random stream, so one rejected lot shifts every later pick. Plan went 55/632/502 to 52/589/474.

## Fix

Moved the slot, not the house: `fuel-east-outer` in `src/data/levels/dust-flats.level.json` x 400 to 450 (world 800 to
850), same z. The road (z 50 up to world x 870) is flat there, so the sign anchor is still 8.5 m from it. The slot now clears the
cluster (houses end at world x ~800). The default plan is back to 55 houses, 632 placements, 502 boxes, so the pins stay.
`layout.golden.json` regenerated (the slot moved and the east cluster is whole again).
