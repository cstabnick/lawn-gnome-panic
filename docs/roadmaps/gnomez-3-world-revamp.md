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

## Epic 1 issues

Files per issue (no overlaps): 1A `src/world/city.ts`, `src/world/interiors/*`, `src/game/search.test.ts` (fix only) ·
1B `src/world/homesteads.ts`, `src/world/materialize.ts`, `src/world/landmarks.ts` + tests · 1C `src/view/buildings.ts`,
`src/view/buildingsGeometry.ts` + test · 1D `src/view/furnishPlan.ts`, `src/view/furniture.ts` + test ·
1E `src/world/areas.ts`, `src/view/natureScatter.ts`, `src/view/nature.ts`, new `packages/prefabs/src/catalog/gnomez3-wilds.ts`,
`packages/prefabs/src/catalog/index.ts` + tests · 1F `src/ui/wayfinder.ts`, `src/game/achievements.ts`, `packages/achievements/src/catalog.ts` + test.

The full issue texts are the prompts the workers received (kept below).
