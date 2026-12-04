# CX1 roadmap: collision audit of every new area (L126)

Brief: `../CX1-collision-audit.md`. User: "make sure that collision and such work in all the new areas. I don't want to
walk through objects."

## Foundation (lead, committed first)

- `src/solidProps.ts`: a prop's collider from its own geometry (the triangles a 1 m gnome's body touches, 0.15-1.0 m
  above its base, projected, holes filled, gaps kept, merged to at most 6 rectangles or one disc). `propColliders(p)`,
  `placementOf(group)`, `notePropSolids(list)`, `WALK_THROUGH`, `KEEP_CLEAR`. World build: `beginPropSolids()` /
  `endPropSolids(boxes)` in `world.ts`; `cull.ts buildStaticCells` notes every placement (`solid: false` opts out). Any
  solid-looking static prop the builders left uncovered gets a collider; mowable plants never get one (flora THE GUARD).
- `src/testing/collisionAudit.ts` + `src/collisionCoverage.test.ts`: every solid-looking thing (prefab placements,
  single prefab groups, instanced prefabs, hand-built meshes split into islands) must have >= 60% of its footprint
  covered by world.boxes, or be allowed through (`src/testing/collisionAllow.ts`, `WALK_THROUGH`, `KEEP_CLEAR`).
  `COLLISION_REPORT=<file>` writes the full list by region and owner; `COLLISION_REGIONS=a,b` limits the report.
- `src/collisionWalk.test.ts`: the real `player.updateFoot` walks at covered things from four sides (and a ride-on
  capsule drives at them) and must not reach the covered part.

First run after the foundation: 14.4k -> 46.3k colliders; uncovered went from 7,959 (no pass) to 1,414.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 1 Regions | coverage report shows 0 uncovered in each worker's regions (or a requested allow entry with a reason) | 4 (Sonnet) |
| 2 Clearances, interiors, leftovers | stages, scenes, quests, checks.sim, easter eggs, races, flora pass; interiors audited; 0 uncovered | 3 (Sonnet) |
| 3 Stage fixes | the last stage/scene failures from new hand-made colliders | 1 (Sonnet) |
| Lead | golden regenerated, walk probe, full tests, quest sim/fuzz, smoke, zfight, perf, result.md | - |

Rules for every worker: do not edit `src/solidProps.ts`, `src/testing/collisionAllow.ts`, `src/testing/collisionAudit.ts`,
`src/collisionCoverage.test.ts`, `src/collisionWalk.test.ts`, `src/data/layout.golden.json`, quest files
(`src/quests/**`), cutscene scene files (`src/cutscene/scenes/**`), or files owned by another issue. Allow-list entries
are requested in the final report and added by the lead.

## Issues

Each issue is its own file in this folder, given to its worker by path, with `_common.md` shared by all:
`W1-coast.md`, `W2-pardonlin.md`, `W3-turfton-skyways-waterworks.md`, `W4-east-north-west.md` (epic 1),
`W5-clearances.md`, `W6-interiors.md`, `W7-leftovers.md` (epic 2), `W8-stage-fixes.md` (epic 3). The lead also fixed
the Spokewheel platform (G3 N1, added mid-run). Outcome: `result.md`.
