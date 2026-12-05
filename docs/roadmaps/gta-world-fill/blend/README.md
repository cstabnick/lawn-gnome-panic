# Region border blend (Gnome Theft Auto)

Goal: soft region borders. `regionAt` stays the hard, exact answer (quests, districts, saves, traffic, map). Only the
looks (scatter and ground colour) blend, through `src/regionBlend.ts`.

Design: `BLEND_BAND` = 40 m on each side of a border (one constant). `regionBlendAt(x, z)` returns `{ a, b, w }`: the
pair in REGION_PRIORITY order and the share of `b`, 0 at the far edge of a's side, 0.5 on the border, 1 at the far edge of
b's side. `blendedRegionAt(x, z)` picks the winner with `spotHash` (an integer hash of the quarter-metre spot; no
Math.random, so every browser and the online host agree).

| Epic | Done when | Issues |
|---|---|---|
| 1 Blend | build, tests, smoke pass | foundation `regionBlend.ts` + test (lead); scatter in `biomes.ts` `findSpot` (lead, one line); ground colour in `terrainMesh.ts` / `terrainPaint.ts` (Sonnet worker) |

Shots before and after: `shots/`.
