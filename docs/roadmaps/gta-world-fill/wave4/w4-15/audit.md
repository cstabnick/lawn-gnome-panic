# W4-15 audit: map palette vs world ground

## Map palette before (src/hud.ts, `MAP` constant, read by the big map and the minimap through `buildBackground`)
Region fill = `MAP[REGIONS[id].data.region]`, one hand-picked colour per biome; Turfton's square and the world fill used `MAP.city`.
city 4a5560, desert e9bd62, forest 1d5a33, tundra d3e9f5, farmland 9ccb3c, loch 3f7f6a, parkland b6e05a, highland 8fa77a,
coast eedc9e, campus 7fbf5e, estate 5e9e4a, continental c9b48a, preserve 6f8f3a. `PAINT_MAP` (painted-ground overlay)
reused some of them (forest, loch, farmland, sand) and hardcoded snow, ice, rock, grass, meadow. `src/mapLegend.ts` and
`src/mapIcons.ts` hold marker/badge colours only (no region colours).

## Ground per region in the world
- `src/terrainMesh.ts` `GROUND_KIND` (biome -> ground texture): desert/coast sand, forest forest, tundra snow, farmland farm,
  city/campus/estate/continental grass, loch moss, parkland/highland/preserve meadow.
- The region's landform paint (`src/terrainPaint.ts`, `paintedGroundAt`) replaces that kind on painted cells (e.g. North
  Highlands is 91% snow, not meadow; Loch Moss 33% gravel; the Unmown 81% straw).
- `data.ground` in the region documents is not read by the terrain. Textures: `src/textures.ts` (canvas drawings, 256 px).
- `src/data/regionThemes.json` not used for the ground colour.
