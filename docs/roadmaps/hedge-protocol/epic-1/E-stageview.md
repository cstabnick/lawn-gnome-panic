Epic: 1 (Hedge Protocol foundation fill)
Depends on: none

## Environment (same for every issue)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`: Vite + TypeScript + three.js 0.187, an original top-down stealth game. The player's
  gnome sneaks into the New Neighbours' yard, held by a military gnome outfit called **the Neatline** (Commandant Sodwell),
  to stop the **Lawnstrider**, a two-legged walking lawn mower that can step over any fence.
- All shared types are in `games/hedge-protocol/src/types.ts`, tuning numbers in `src/config.ts`, grid helpers in
  `src/sim/grid.ts`, the cast in `src/cast.ts`, the cutscene format in `src/cutscene/script.ts`. Read them; do not edit
  them (the planner owns them). `src/app.ts` wires everything; do not edit it either.
- Every other module exists as a STUB with its final exported signature. Twelve other workers are filling the other
  stubs at the same time. Edit ONLY the files this issue lists. Keep every exported signature of your file exactly as the
  stub has it (you may add exports).
- Check your work with `npx tsc --noEmit -p games/hedge-protocol` from the repo root (safe while others edit). If it
  fails ONLY in a file you do not own, ignore that error and say so in your report. If your issue adds a test, run it
  with `npx vitest run <path>` from `games/hedge-protocol`. Do not run `vite build`, do not start a dev server, do not commit.
- Simulation files (`src/sim/*`) are pure: no three.js, no DOM, no `window`.
- Mobile matters: every UI target at least 44 px, works in a 390x844 portrait viewport, respects
  `env(safe-area-inset-*)`. UI modules append their own container to the `ui` element they are given; never restyle or
  hide `#ui` itself.
- All names, story and dialogue are original. Do not reference other video games or their characters.


## Goal
`games/hedge-protocol/src/view/stageView.ts` turns a World's tile grid into a night-time garden set: floors, walls,
hedges, crates, flower pots, benches, water, doors, pickups and the exit marker.

## Read first
- `games/hedge-protocol/src/types.ts`: the grid legend comment above `Theme`, `World`, `Pickup`.
- `games/hedge-protocol/src/sim/grid.ts`: `cellCenter`, `FLOOR_FOR_THEME`.
- `games/hedge-protocol/src/view/stageView.ts`: the stub (keep `StageView` and `buildStage` signatures).
- `packages/prefabs/README.md` (top 40 lines): `buildPrefab(id)`, `buildPrefabInstances(id, matrices)`, `createDrop(id, { glow })` + `drop.update(dt)`.
- `packages/depth/src/layers.ts`: `LAYER` and `flatLayer(material, LAYER.x)`.
- `docs/rendering.md`: the z-fighting rules (short).

## Change
`games/hedge-protocol/src/view/stageView.ts`, `buildStage(scene, world)` returns `{ group, update(world, dt), dispose() }`:
- Coordinates: cell (col,row) spans x in [col, col+1], z in [row, row+1]; y up; ground at y = 0.
- Ground: one big plane under the whole grid (`LAYER.ground`), dark green grass. Floor kinds on top as merged or
  instanced flat quads per kind: ',' paving (grey flagstones, `LAYER.area`), '_' concrete (`LAYER.area`); '.' is the
  ground itself. Each layer gets its own material. Use small colour variation per cell (instance colours) so it reads.
- '#' wall: per theme — drain/patio/pit: brick-red garden wall 1.6 high; shed: dark wood planks 2.0 high;
  greenhouse: low frame 0.5 high with a glass pane above (transparent, opacity 0.25) up to 2.0. Use one
  InstancedMesh per kind. Boxes that touch must not share a face: make each box 0.998 wide or merge rows.
- 'h' hedge: `buildPrefabInstances('hedgerow', matrices)` if that prefab fits a 1x1 cell when scaled (check its size
  with `new THREE.Box3().setFromObject(buildPrefab('hedgerow'))` and scale to ~1 x 1.3 x 1); else a dark green
  InstancedMesh box with a slightly lighter top.
- 'c' crate: `buildPrefab('crate')` scaled to ~0.9 of a cell. 'p' flower pot: search the catalog for a pot prefab
  (`grep -rn "id: '[a-z-]*pot[a-z-]*'" packages/prefabs/src/catalog | head`) and use the best terracotta flower pot;
  scale to ~0.8 wide. 'b' bench: in greenhouse a potting bench (search `bench` in the catalog; a seedling tray on a
  table is ideal), elsewhere a garden bench; scale to the cell.
- '~' water: a flat plane slightly below 0 (y = -0.15) with a dark blue, slightly emissive material and a sunken bank
  (the cell's ground is cut: put the water quads at -0.15 and dark mud side walls), on `LAYER.decal` if it overlaps any other flat.
- 'D' door: a heavy door box (steel grey, yellow-black stripe on top) filling the cell to 2 high. `update`: when the
  World tile at that cell is no longer 'D', slide it up into the wall over 0.5 s, then hide it.
- Pickups: `createDrop` per pickup with prefab ids 'hp-keycard' (glow 'gold'), 'hp-pebble-pouch', 'hp-glaze-ration'
  (another worker adds these three prefabs now; wrap each `createDrop` call in try/catch and fall back to a small
  coloured box so the stage still builds if one is missing). `update` calls `drop.update(dt)` and hides taken ones.
- Exit 'X' (`world.exit`): a glowing green ring on `LAYER.marker` that pulses in `update`; hidden on boss stages.
- Lights: a few warm point lights (garden lamps, 3-5 per stage, no more, `castShadow` false) placed in open floor
  cells spread over the grid, each with a small lamp post mesh. Shadows: walls/hedges/crates `castShadow` and the
  ground `receiveShadow`.
- `dispose()`: remove the group and dispose everything you created (not prefab meshes: never dispose meshes from
  `buildPrefab`, per the prefab README).
- Add a quick self-check you can run: `games/hedge-protocol/src/view/stageView.test.ts` (vitest) that builds a stage
  from a hand-made World (8x6 grid with each legend character once) into a `new THREE.Scene()` and checks the group has
  children and `dispose()` removes it. If WebGL-dependent prefab code throws in node, catch it in the test and
  only assert the non-prefab parts.

## Contract
`interface StageView { group: THREE.Group; update(world: World, dt: number): void; dispose(): void }`,
`buildStage(scene: THREE.Scene, world: World): StageView`.

## Done when
- `npx vitest run src/view/stageView.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/view/actors.ts`, `src/view/bossView.ts`, everything in `src/sim`, `packages/prefabs` (another worker adds the hp-* prefabs).
