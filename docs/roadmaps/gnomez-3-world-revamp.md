# GnomeZ 3 world revamp: building diversity and a sense of place

Goal: the generated Fencelands stop feeling samey. Buildings come from data-defined **archetypes** (cottage, barn,
shop, warehouse, watchtower, greenhouse, ruin, ...) sized inside their lot with a yard, with roofs, storeys and
features; each settlement gets a **district style** (colours, roof bias) so every town looks like itself; small
**homesteads** stand outside settlements; rooms are **furnished from prefab tags**, with storage pieces; the wilds are
cut into named **areas** (pinewood, orchard, meadow, greywood, ...) with their own tree mix; a **wayfinder** HUD
says where you are and which way the nearest settlement lies.

Every choice from a list uses `stablePick` (`src/world/stablePick.ts`, weighted rendezvous hashing): adding an
archetype, style or prefab later only changes the slots the new entry wins, so existing worlds barely move.

Foundation (done by the planner, commit `65b2779a`): `src/world/stablePick.ts`, `src/world/archetypes.ts`
(BUILDING_ARCHETYPES, DISTRICT_STYLES, archetypeForLot, districtStyleFor, roofFor, storeysFor, coloursFor),
`Lot.arch` / `Lot.style` / `FloorPlan.body` / `.arch` / `.storeys` in `src/world/types.ts`, `slabTop` in
`src/view/buildingsGeometry.ts`, stubs `src/world/areas.ts`, `src/world/homesteads.ts`, `src/view/furnishPlan.ts`,
`src/view/furniture.ts`, `src/ui/wayfinder.ts`, `explored()` on the achievements tracker, wiring in `src/play/main3d.ts`.

Online: world gen is a pure function of the seed, so host and guests build the same world. Mobile: the only new UI is
a non-interactive HUD line and banner. Saves: homesteads and more landmarks change chunk tiles, so world saves made
before this change may not line up (GnomeZ 3 is hidden and in development).

| Epic | Done when | Issues |
|---|---|---|
| 1. Revamp | `npm run build -w games/gnomez-3`, `npm test -w games/gnomez-3`, `npm test -w packages/prefabs`, `npm test -w packages/achievements`, smoke | 6 |
| 2. Land use and names | same checks, plus zfight | 6 |

## Epic 1 issues

Files per issue (no overlaps): 1A `src/world/city.ts`, `src/world/interiors/*`, `src/game/search.test.ts` (fix only) ·
1B `src/world/homesteads.ts`, `src/world/materialize.ts`, `src/world/landmarks.ts` + tests · 1C `src/view/buildings.ts`,
`src/view/buildingsGeometry.ts` + test · 1D `src/view/furnishPlan.ts`, `src/view/furniture.ts` + test ·
1E `src/world/areas.ts`, `src/view/natureScatter.ts`, `src/view/nature.ts`, new `packages/prefabs/src/catalog/gnomez3-wilds.ts`,
`packages/prefabs/src/catalog/index.ts` + tests · 1F `src/ui/wayfinder.ts`, `src/game/achievements.ts`, `packages/achievements/src/catalog.ts` + test.

## Epic 2: land use and stable names

After round 1 the user asked for (a) settlement names that stay the same when chunks stream out and back in, and (b) a
less samey countryside: farms, golf courses, suburban sprawl, with heavy forest kept where it belongs.

Foundation (planner, commit `ac3d5a03`): `src/world/names.ts` (settlement names from seed and node id),
`src/world/landuse.ts` (land use per named area: wild, farmland, pasture, golf, suburb, allotments, common; the field
patchwork `fieldAt`; golf course layout `golfCourse` / `golfPartAt`), stubs `src/world/landStamp.ts`,
`src/world/sprawl.ts`, `src/view/landProps.ts`, hooks in `materialize.ts` and `main3d.ts`, `world` parameter on
`createNature` and `createTerrain`. Mix on seed 1337: wild 48%, farmland 30%, pasture 11%, suburb 5%, golf 2%,
common 2%, allotments 1.5%.

Files per issue: 2A `src/world/landStamp.ts`, `src/world/homesteads.ts` + test · 2B `src/world/sprawl.ts` + test ·
2C `src/view/natureScatter.ts`, `src/view/nature.ts`, `packages/prefabs/src/catalog/gnomez3-wilds.ts` + test ·
2D `src/view/landProps.ts` + test · 2E `src/view/terrainMesh.ts` + test · 2F `src/ui/wayfinder.ts`, `src/ui/crudeMap.ts`,
`src/sim/bridge.ts`, `src/game/achievements.ts`, `packages/achievements/src/catalog.ts` + tests.

The issue texts are the files in `docs/roadmaps/gnomez-3-world-revamp/` (`_env.md` and `_env2.md` hold the shared environment and contracts).
