# CX1 common notes (paste into every issue)

## Environment

- Worktree (work ONLY here, absolute paths): `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-aa9f36d11607fc8c4`.
  Game: `games/gnome-theft-auto`. Git Bash; if node is missing: `export PATH="/c/Program Files/nodejs:$PATH"`.
  Bash calls that `cd` must be single plain commands (the harness refuses complex compound commands that leave the
  worktree); prefer `cd <game dir> && npx ...`.
- Other workers edit other files of the same game at the same time. Never commit, never run `git stash`/`git checkout`
  on files, never start a dev server. Keep LF line endings (do not rewrite whole files).
- The machine is loaded: a whole-world test can take 15-60 s; if one times out, rerun it alone. Check the test command's
  own exit status / summary line.

## What exists (the CX1 foundation; read, do not edit)

- `src/solidProps.ts`: makes a prefab placement's collider from its geometry.
  - `propColliders(p: StaticPrefabPlacement): Box[]` — the colliders a placement `{ id, x, y, z, yaw, scale }` should
    have (boxes when quarter-turned, rows of round colliders otherwise; `[]` when it is not solid-looking). Push them:
    `boxes.push(...propColliders(p))`.
  - `placementOf(group: THREE.Object3D): StaticPrefabPlacement | null` — the placement of a built prefab group
    (`buildPrefab`/`instantiate`; uses its world transform, so call it after the group is positioned and added).
  - `notePropSolids(placements)` — during `buildWorld` (between `beginPropSolids()` and `endPropSolids(boxes)` in
    `world.ts`), note placements; at the end each one not already covered by a collider gets `propColliders`. Every
    placement through `cull.ts buildStaticCells` is noted automatically (`{ solid: false }` in its options opts a whole
    batch out). NOT active for things built after `buildWorld` returns (`installSkyways`, interiors): push
    `propColliders` directly there.
  - `rectColliders(rects, x, y, z, yaw)` and `Box` (`{ minX, maxX, minZ, maxZ, h, shape?: 'round' }`, `h` = absolute
    world top; a walker ignores a box whose top is <= feet + 0.35, and can stand on it). `placeRoundBox(boxes, cx, cz, r, h)`
    and `roundBox` are in `src/collide.ts`.
- `src/collisionCoverage.test.ts`: lists every solid-looking thing in the built world and fails on any whose footprint a
  collider does not cover (>= 60%). Report for your regions only (region ids from `src/levels.ts` RegionId:
  turfton, dust-flats, mossy-wood, frostbite-fells, cloverfield-farms, loch-moss, tallgrass-commons, north-highlands,
  south-shore, east-campus, west-estates, pardonlin, the-unmown):

  ```
  cd C:/Users/cpsai/cstabnick/lawn-gnome-panic/.claude/worktrees/agent-aa9f36d11607fc8c4/games/gnome-theft-auto && COLLISION_REGIONS=south-shore COLLISION_REPORT=C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/<your-id>-cov.txt npx vitest run src/collisionCoverage.test.ts
  ```

  The test itself still fails while other regions are unfixed; read your report file. Each line:
  `prefab <id> @ (x, z) WxDxH m cov N% [<batch or scene path>]` under `### <owner group name>`; `mesh` lines are
  hand-built meshes (`#k` = island k of a merged mesh). Find the builder by grepping the owner name.
- `src/collisionWalk.test.ts`: walks the real player at covered things (`WALK_REPORT=<file>` lists failures).

## How to fix an uncovered thing (decide per thing)

1. It should be solid: give it a collider in its builder, matched to what you see (a fence: a thin box along it; a post:
   a small round; a bench or table: its whole footprint; a boat on the sand: its hull). Use `propColliders` /
   `placementOf` for prefabs, hand-made boxes for hand-built meshes. If the builder pushes a wrong or too-small box
   already, fix that box.
2. It must stay passable: doorways, gateways, arches, stairs, ramps, decks and paths that are walked on, roads, quest
   spots, race routes, vehicle spawns. Collide only the parts you can see are solid (an arch's two posts, a staircase's
   side walls, a quay wall's water face: a box whose top is the walk level so the gnome stands on it). Stairs must stay
   climbable (a walker steps up at most 0.35 m).
3. It is meant to be walked or driven through (tall grass, reeds, ropes, flags, light, a hanging net, a beach towel, a
   decal, a doorway sign above head height): do not add a collider; list it in your final report as a requested
   allow entry: `{ prefab: [...ids] or path: /regex/ on "<owner>/<path>/<id>", why: '<one line>' }`. Keep these few.
4. A thing in the sea/canal or under a deck that nobody can reach: requested allow entry, say why.

Never block: run the checks below; if a test names a spot your collider now blocks, shrink or move the collider (or
the prop, if it is plain dressing in your own file) until it passes.

## Checks (Done when, for every issue)

- `cd <game dir> && npx tsc --noEmit` passes.
- Your regions in the coverage report: 0 uncovered left, except things you list as requested allow entries.
- The tests next to the files you changed pass (`npx vitest run src/<dir>/`), plus
  `npx vitest run src/quests/stages.test.ts src/quests/quests.test.ts src/easterEggs.reach.test.ts` show no NEW failure
  in your regions (some failures exist already from the foundation; the lead lists them in your issue).
- Final report: files changed, what you collided per owner, requested allow entries (exact text), anything left.
