Epic: CX1 epic 1 (regions). Issue W3: Turfton additions, the skyways and their building sites, the waterworks.
Depends on: none (foundation committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w3`. Regions: `turfton,dust-flats,mossy-wood,frostbite-fells,cloverfield-farms,loch-moss`
(only the owners listed below; dust-flats also has `underspan-*` and `team-banner`, which belong to W4).

## Goal
Turfton's street furniture, the Double Pot, the skyway sites and the canal bridges/wharves stop a walker; decks, ramps
and bridges stay walkable.

## Files you own
`src/world.ts` (ONLY the Turfton scatter code for the poles, `ribbon-podium`, `velvet-rope-post`; do NOT touch the
`beginPropSolids`/`endPropSolids` lines), `src/city/megaBlock.ts`, `src/cityScenery/**`, `src/highways/**`
(sites.ts, install.ts, colliders.ts, ...), `src/waterworks.ts`, `src/water.ts` only if a bridge collider lives there.

## Known uncovered (first audit)
- turfton `Mesh` (489): unnamed top-level meshes. ~400 are thin poles 0.2 x 0.2 x 1.5 m at road corners on the 25 m grid
  (e.g. (-172.5, -37.5), (52.5, -212.5)) — an InstancedMesh made in Turfton's street scatter (grep `world.ts` and
  `src/cityScenery/` for an InstancedMesh with a thin CylinderGeometry/BoxGeometry ~1.5 tall: street sign / signal
  poles). Give each a small round collider (`placeRoundBox(boxes, x, z, 0.12, groundY + 1.5)`). The rest are islands
  #5..#30 around (-82..-98, -77..-87): stepped seating tiers (0.6 and 1.3 m high) of a curved amphitheatre/stand at
  Turfton (config `AMPHITHEATER`). Give the tiers stepped colliders whose tops are the tier heights so they read as
  seats you climb with a jump, keeping its aisles/stage open; if that is unsafe, request an allow entry with a reason.
  Also (53.2, -11.8) 0.8x0.8 island. Write positions you could not place in the report.
- turfton: `double-pot-a-board` (sandwich-board, home-plate), `double-pot-model-estate` (model-estate-display):
  `src/city/megaBlock.ts`. `ribbon-podium`, `velvet-rope-post`: `src/world.ts`. `round-bush` x2, `coast-sign` x2,
  `home-plate` (grep).
- dust-flats `skyway-sites` (35): site-cone x22, site-hazard-tape x6, site-rubble x3, site-plank-stack x2,
  site-sign-local-404 x2 — `src/highways/sites.ts`. These are built AFTER buildWorld (installSkyways), so the
  automatic pass does not see them: push `propColliders(p)` there. Hazard tape stretched between cones may stay
  walk-through (request allow) if the cones are solid.
- `skyways` islands (rails/edges/deck/barrier pieces at ground level, ~35 across regions): ramp ends and deck edges
  where a skyway meets the ground. Edges/rails along a ramp side should stop a walker stepping off sideways only where
  the deck is high; at ground level they are kerbs. Decide; request allow entries for kerb-level pieces.
- `waterworks` (~16 across regions): `canal-road-bridge`, `arch-road-bridge`, `wharf`, `waterwheel-mill`, `stone-heron`,
  `hose-nozzle` in `src/waterworks.ts`. Bridges are walked/driven over (their parapets should stop you falling off;
  the deck must not be blocked): only parapets/abutments get colliders. Waterwheel mill and heron: solid.
- frostbite-fells `Mesh` (19) and cloverfield `Mesh` (4): unnamed hand-built meshes; locate by position from your report
  and fix if they are in your files; otherwise list them.

Pre-existing failures in your area (leave for the clearances issue unless your change fixes them): quests spot
`sq-levelright-night-shift` at (-298,-132.5), (220,325), (198,337.5) and `sq-castaway-drydock` dropAt (55,223); stages
canal-raft (55,223), chapel-van candle (-294,-30); easter egg acorn-farm-4 (55,223).

## Done when
See _common.md "Checks", plus `npx vitest run src/highways/ src/cityScenery/ src/city/` and
`npx vitest run src/questSim/parkedRoads` (if that file exists; else grep `parkedRoads` under src and run its test)
pass.

## Out of scope
`src/coast/**`, `src/pardonlin/**`, `src/campus/**`, `src/societies/**`, `src/country/**`, `src/living/**`,
`src/roundaboutIslands.ts`, the foundation files listed in _common.md.
