Epic: 1 (GnomeZ 3 world revamp)
Depends on: none

(Paste of `docs/roadmaps/gnomez-3-world-revamp/_env.md` applies: read that file first, it holds the environment, units and the foundation API.)

## Goal
Houses in the 3D view stop being one flat-roofed box per lot. Each building is drawn from its archetype and district
style: its own body inside the lot (the rest is yard), its storeys, its roof kind, colours from the district, and its
features (chimney, porch, awning, parapet, big door, glass, ruined, open pavilion, yard fence, garden beds).

## Read first
- `games/gnomez-3/src/view/buildings.ts`: `createBuildings`, `buildHouse(lot)` (the code you rework), streaming, roof hiding, colliders. `buildLandmark` stays as is.
- `games/gnomez-3/src/view/buildingsGeometry.ts`: `GeoBuilder` (`addBox`, `addQuadUp`, `addGeo(geometry, colour)` merges any already-placed BufferGeometry), `rectsOfKind`, `WALL_H`, `CELL_M`, `slabTop(lot, heightAt)`.
- `games/gnomez-3/src/view/buildings.test.ts`: tests to keep passing (door gap has no collider, no rebuild on identical update, two builds per update, roof hidden from inside, site cores skipped, z-fight clean via `auditCoplanar` from `@lawn/depth`).
- `games/gnomez-3/src/world/archetypes.ts`: `archetypeForLot`, `styleById`, `roofFor`, `coloursFor`, `Feature` meanings in the comment above the type.
- `docs/rendering.md`: z-fighting rules (flat things take `flatLayer(material, LAYER.x)`; touching boxes must not share a face).
- `packages/prefabs/README.md` "Use it": `buildStaticPrefabs(placements)` / `disposeStaticBatch(group)` for yard props.

## Change
- `games/gnomez-3/src/view/buildings.ts`, `buildHouse(lot)`:
  - `plan = planBuilding(lot)` (cached as now). `a = archetypeById(plan.arch) ?? archetypeForLot(lot)`; `style = styleById(lot.style)`; `{ wall, roof, trim } = coloursFor(lot, style)` (replace `ZONE_WALL` colours; keep the small per-building `vary`); `roofKind = roofFor(lot, a, style)`; `storeys = plan.storeys ?? 1`; `H = a.storeyH` per storey (replaces the fixed `WALL_H` for this building).
  - Body: `plan.body ?? { x: 0, y: 0, w: lot.w * 4, h: lot.h * 4 }` (cells). The slab (`S = slabTop(lot, heightAt)`) and the plinth cover only the body; the yard gets no slab (the terrain shows). Room floor tints stay.
  - Ground floor walls, doors and windows exactly as now from the plan cells, but `H` tall. `ruined`: each wall rect is cut into 1 m pieces along its long side, each piece `H * (0.25..1)` tall from a hash of (lot.seed, piece index); no roof, no upper storeys.
  - Upper storeys (`storeys > 1`): a closed shell over the body outline per storey, `S + H*k + 0.05` to `S + H*(k+1)`, as four wall boxes 0.5 m thick on the body edge (not a solid block), with a trim-coloured window band (thin boxes 0.02 m proud of the wall face, never coplanar with it). No colliders above the ground floor. They go in the same group as the roof (named `upper`) and hide together with the roof when the player stands inside the footprint.
  - Roof over the body at `top = S + H * storeys + 0.05`, overhang 0.3 m, by `roofKind`: `flat` (slab 0.3 m; with `parapet` a 0.6 m rim of 0.2 m boxes on top), `gable` (triangular prism, ridge along the long side, height = 0.35 * short side, capped at 4 m; gable end walls filled in wall colour), `hip` (four sloped faces meeting a shorter ridge, height = 0.3 * short side capped at 3.5 m), `shed` (one slab sloping 0.25 * short side from front to back), `none` (nothing). Build the sloped shapes as small `THREE.BufferGeometry` objects with explicit positions, `computeVertexNormals()`, and pass them to `roof.addGeo(geo, colour)`.
  - Features: `chimney` (0.6 x 0.6 m brick-coloured box from the slab to 1 m above the roof peak, near one gable end, collider on the ground part only), `porch` (a 0.15 m deck 1.5 m deep in front of the exterior door, 2 posts and a small flat roof at `S + 2.4`), `awning` (a sloped trim-coloured slab 1.2 m deep over the whole front side at `S + 2.6`), `bigdoor` (trim frame around the wide door opening), `glass` (walls use a separate `MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35 })` and a pale blue-white colour; window trims dropped), `open` (only the corner posts from the plan plus the roof; slab stays).
  - Yard: if `fence`, place `picket-fence` prefabs (1.0 m wide sections, origin at the centre) along the lot edge, every 1 m, leaving a 2 m gap in front of the exterior door; if `garden`, 1-3 `veggie-bed` prefabs in the yard on the side away from the door. Build them with one `buildStaticPrefabs(placements)` per building (y from `heightAt`), add the returned group to the building group, and free it with `disposeStaticBatch` in `drop` (do not dispose prefab meshes directly). No colliders for yard props.
  - Keep the streaming, `MAX_BUILDS_PER_UPDATE = 2`, `BUILD_RANGE`, roof hiding, `colliders()`, `dispose()`, landmark and site-core behaviour.
- `games/gnomez-3/src/view/buildingsGeometry.ts`: add helpers here if you want (e.g. `prism`, `hipRoof` geometry builders, `addTri`), but keep `GeoBuilder`, `rectsOfKind`, `WALL_H`, `CELL_M`, `Cell`, `Box`, `slabTop` exported with their current signatures (other code imports them).
- `games/gnomez-3/src/view/buildings.test.ts`: keep every existing test passing (the house fixture may now have a yard; the door test still holds). Add: for each roof kind (force it with lots whose `arch` is set: `cottage`, `shop`, `shed`, `ruin`, `watchtower`, `greenhouse`, `pavilion`, `barn`) the build succeeds, is z-fight clean with `auditCoplanar` (as the existing house test does), a `watchtower` lot is taller than 8 m (bounding box), a `ruin` has no mesh named `roof`, and a building with `fence` adds yard props.

## Contract
`createBuildings(scene, heightAt)` keeps its signature and return type. Colliders are ground-floor only.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` shows no errors in your files.
- `cd games/gnomez-3 && npx vitest run src/view/buildings.test.ts` passes. (Issue 1A is changing `planBuilding` at the same time so that plans get `body`, `arch`, `storeys`; your code must work both with and without those fields.)

## Out of scope
`src/world/*` (1A, 1B, foundation), `src/view/furniture.ts`, `src/view/furnishPlan.ts` (1D), `src/view/nature*.ts` (1E), `src/play/main3d.ts`, `packages/prefabs` (do not add prefabs).
