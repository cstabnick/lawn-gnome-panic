# W4-15 baseline: sampled ground colour vs the old map colour

Route: a canvas is needed to average a texture, so `tools/gta-ground-average.mjs` loads `textures.ts` in headless Edge
(puppeteer-core) and averages each ground texture's pixels (stored in `src/map/groundAverages.ts`). Per region, the probe
walks the world on a 24 m grid, takes `paintedGroundAt(x,z) ?? GROUND_KIND[biome]` for each cell inside the region, and
averages those texture colours. Distance is Euclidean RGB (0..441).

| region (biome) | sampled ground | old map | distance |
|---|---|---|---|
| turfton (city) | 60ab4b | 4a5560 | 91 |
| dust-flats (desert) | d2b578 | e9bd62 | 33 |
| mossy-wood (forest) | 46793e | 1d5a33 | 53 |
| frostbite-fells (tundra) | e2eaf0 | d3e9f5 | 16 |
| cloverfield-farms (farmland) | 8db04e | 9ccb3c | 36 |
| loch-moss (loch) | 537569 | 3f7f6a | 22 |
| tallgrass-commons (parkland) | afd34d | b6e05a | 20 |
| north-highlands (highland) | dfe8e7 | 8fa77a | 150 |
| south-shore (coast) | c5b573 | eedc9e | 71 |
| east-campus (campus) | 62aa4b | 7fbf5e | 41 |
| west-estates (estate) | 85b24d | 5e9e4a | 44 |
| pardonlin (continental) | 65ab4b | c9b48a | 119 |
| the-unmown (preserve) | 989850 | 6f8f3a | 47 |

Largest mismatch before: North Highlands, 150 (the map showed sage green; the world is snow).
