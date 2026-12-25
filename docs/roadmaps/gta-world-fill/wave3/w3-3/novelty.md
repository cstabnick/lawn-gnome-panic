# W3-3 glen: novelty

Counts come from `glenPlacements()` in `games/gnome-theft-auto/src/lochMoss/layout.ts` (the five houses, the jetty and every prop; two clusters, the meadow green and the staithe), counted by prefab id with a throwaway vitest run on the current layout.

**Totals:** 45 placements, 37 distinct prefab ids. The most any one id appears is 3 (`reed-bed`, `wattle-fence`), the rule set in `layout.ts`. The glen test (`games/gnome-theft-auto/src/lochMoss/glen.test.ts`) checks the cap of 3, at least 25 distinct ids, and that the four new prefabs are placed.

| Prefab id | Count |
|---|---:|
| reed-bed | 3 |
| wattle-fence | 3 |
| camp-lantern-post | 2 |
| crate | 2 |
| drystone-wall | 2 |
| wildflower-patch | 2 |
| barrel | 1 |
| bee-skep | 1 |
| camp-stool | 1 |
| camp-tripod-kettle | 1 |
| eel-smoker | 1 |
| euro-washing-line | 1 |
| gnome-cottage | 1 |
| grey-heron | 1 |
| hamlet-picnic-table | 1 |
| hamlet-sign | 1 |
| hamlet-stone-cairn | 1 |
| lamp-oil-barrel | 1 |
| lifebuoy-post | 1 |
| loch-fishing-hut | 1 |
| log-bench | 1 |
| milestone | 1 |
| net-drying-rack | 1 |
| oar-pair | 1 |
| stilt-cottage | 1 |
| stone-cairn | 1 |
| stone-heron | 1 |
| sunken-rowing-boat | 1 |
| tarn-bothy | 1 |
| tarn-jetty | 1 |
| thatched-cottage | 1 |
| village-pump | 1 |
| walnut-dinghy | 1 |
| water-trough | 1 |
| wayside-shrine | 1 |
| wicker-creel | 1 |
| woodpile | 1 |

## The four new prefabs

- **loch-fishing-hut:** the house h5 on the shore by the jetty, the only one of the five houses that is a fishing hut.
- **eel-smoker:** the smoking station south of the lane in the staithe, the eel-smoker vignette with its barrel, stool, kettle and wood.
- **net-drying-rack:** the rack by the fishing hut on the north shore, where the nets hang.
- **sunken-rowing-boat:** the half-sunk boat on the reed shore west of the hut.
