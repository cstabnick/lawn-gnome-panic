# W4-15 map colours match the world

Done in one lead pass (no worker split: the change is one new module, one edit in hud.ts and one test).
- `src/map/palette.ts`: the only definition of region colours (`REGION_MAP`, from `SAMPLED_GROUND` + `liftColour`), plus
  `groundMapColour(kind)` for the painted-ground overlay. `src/hud.ts` reads it for the big map and the minimap.
- `src/map/groundAverages.ts` + `tools/gta-ground-average.mjs`: the measured texture averages.
- `src/map/palette.test.ts`: stored sample matches a fresh one (<= 8), map colour within 40 of ground, >= 55 from marker
  colours, no region colour defined outside palette.ts.
- Screenshot: `shots/big-map-390x844.png` (`tools/gta-map-shot.mjs`).
- Known: Turfton, East Campus, Pardonlin are all grass, so they share nearly the same green, as in the world; roads,
  buildings and region labels tell them apart. Place badges are outlined and not distance-tested.
