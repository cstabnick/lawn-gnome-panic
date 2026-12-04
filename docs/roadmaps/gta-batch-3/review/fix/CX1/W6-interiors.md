Epic: CX1 epic 2. Issue W6: collision audit of every interior.
Depends on: epic 1 (other workers owned these interior files then).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w6`.

## Goal
A new test checks every registered interior the way `src/collisionCoverage.test.ts` checks the world, and every
interior passes it (furniture, counters, machines and props stop a walker; doors, aisles, stairs, spots and the spawn
stay clear).

## Read first
- `src/interiors/entryView.test.ts`: how every interior is registered (the side-effect imports at the top) and built
  in a test: `const { kit, build } = createKit(p); p.def.build(kit);` — `kit.group` holds the room in LOCAL
  coordinates (floor at y = 0), `build.boxes` its colliders (same local frame), `build.spawn`, `build.spots`.
- `src/interiors/kit.ts`: `kit.put(id, x, z, opts)` adds a prefab with a box collider from its bounds unless
  `solid: false`; `room()` adds the shell (meshes with `userData.shell`) and its wall colliders.
- `src/testing/collisionAudit.ts`: `collectSolids(scene, [], { interior: '<id>' })` (floor y = 0, skips the shell,
  region = the id) and `coverageOf(solid, new BoxIndex(build.boxes))`, `describe(solid, cov)`.
- `src/testing/collisionAllow.ts`: `COVERED_AT`, `allowedThrough(solid, cov)`.

## Change
- New file `src/interiors/collision.test.ts`: copy the side-effect imports of entryView.test.ts; for every
  `listInteriors()` entry: build it, `const scene = new THREE.Scene(); scene.add(kit.group);`, collect the solids,
  and fail (one `it` per interior) listing every solid with `coverageOf < COVERED_AT` that `allowedThrough` does not
  allow. Add an `EXEMPT: Record<string, string>` map in the test for parts you decide are walk-through, each with a
  reason (keep it short). Also assert `build.spawn` and every `build.spots` point is not inside a box (use
  `pushOutOfBoxes(x, z, 0.4, build.boxes, 0).hit` from `src/collide.ts`), so a new collider never traps the player.
- Fix the interiors that fail, in their own builder files (the imports list names them: campus/interiors.ts,
  campus/observatoryInterior.ts, coast/pirateShip.ts, country/manorInterior.ts, golf/clubhouse.ts, homes/interiors.ts,
  interiors/index.ts and showcase/*, pardonlin/interiors.ts, societies/flock/tent.ts, societies/loamdeep/*.ts,
  societies/underspan/workshop.ts, unmown/station.ts, workplaces/*/). Usually: a `kit.put(..., { solid: false })` on
  something solid that should be solid, or a hand-built mesh without a `boxCollider`. Do not block doors, stairs,
  spots or the spawn. If the fix belongs in a quest or cutscene file, do not make it: list it.

## Done when
- `npx vitest run src/interiors/` passes (including the new test and entryView.test.ts).
- `npx vitest run src/campus/ src/coast/ src/pardonlin/ src/societies/ src/workplaces/ src/golf/ src/homes/ src/unmown/ src/country/`
  pass (they hold interior tests).
- `npx tsc --noEmit` passes.

## Out of scope
World (outdoor) colliders, quest files (`src/quests/**`), cutscene scene files, the foundation files in _common.md.
