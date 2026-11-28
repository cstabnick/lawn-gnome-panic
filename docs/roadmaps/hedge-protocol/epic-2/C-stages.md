Epic: 2 (Metal Gnome stealth pass)
Depends on: none

(Paste of `_env.md` goes here when launched.)

## Goal
`src/sim/stages.ts` gets four redesigned sneaking stages (drain, patio, shed, greenhouse) that start safe, teach one
idea at a time, give quick places to hide (tall grass 'g', upturned pots 'u'), and give every trooper a set route
with pauses and look directions. The boss stage 'pit' stays as it is.

## Read first
- `games/hedge-protocol/src/sim/stages.ts`: the whole file (you own it). Keep `STAGE_ORDER` and the `pit` stage.
- `games/hedge-protocol/src/sim/stages.test.ts`: existing tests (you own it).
- `games/hedge-protocol/src/types.ts`: the grid legend, `StageDef`, `GuardDef` (`pauses`, `looks`), `RadioTrigger`.
- `games/hedge-protocol/src/sim/grid.ts`: `parseGrid`, `cellCenter`, `circleFree`, `lineOfSight`, `blocksMove`, `tileAt`.
- `games/hedge-protocol/src/config.ts`: `GUARD.radius`, `GUARD.viewRange` (4.5), `SECURITY_CAM.viewRange` (5).

## How the stages should feel
The first minutes teach the player to read patrols and use cover. Pacing rules:
- **A safe start.** The player starts in a quiet pocket behind cover; nothing can see the start cell. They can
  watch the first trooper's loop before stepping out.
- **Readable loops.** Each trooper walks a set loop of 3 to 6 waypoints (a rectangle, an L, or out-and-back with
  stops). At most stops it pauses 1 to 3 s and looks somewhere other than its walking direction (out over a lawn,
  at a gate). The gaps in its attention are the player's openings.
- **Cover everywhere.** Hedges ('h'), crates ('c') and pots ('p') break lines of sight along the player's path. Tall
  grass ('g') patches let a crawling player slip past close to a trooper. Upturned pots ('u') are quick hiding
  spots, placed where an alert is likely, roughly 4 to 8 cells apart along the path.
- **One new idea per area.** In the drain: first area = one trooper and a tall-grass strip (crawl past it);
  second area = a pot to hide under and two troopers whose loops cross; then the exit. Later stages combine the ideas
  and add cameras, the keycard door (shed) and longer rows (greenhouse).
- **Troopers per stage:** drain 2, patio 3 walkers + 1 camera, shed 3 walkers + 2 cameras, greenhouse 4 walkers.

### Starting sketch for the drain (adjust it freely to pass the tests; 22 wide x 14 tall)
```
######################
#......hh.....gggg..X#
#..c...hh.....gggg...#
#......hh............#
#..u...hh....hhhh.u..#
#......hh....hhhh....#
#gggg..........c.....#
#gggg................#
#..P.....u.......P...#
#hhh..hhhhh..........#
#..@....gggg....c....#
#~~~~...gggg.........#
#~~~~................#
######################
```

## Change
`games/hedge-protocol/src/sim/stages.ts`: replace the grids, guards, radio triggers and marks of drain, patio, shed
and greenhouse. Rules:
- Keep each stage's `id`, `title`, `subtitle`, `theme`, `introScene`, `startCall`, and every **mark name** listed here
  (cutscenes use them). Mark cells: drain `emerge` on a '~' water cell directly below `land` and `player`, which are the
  '@' cell; `guardA`, `guardB`, `guardExit`, `overlook` on floor. Patio: `player` ('@'), `lights`. Shed: `player`
  ('@'), `talkA`, `talkB`, `door` (the 'D' cell), `peek`. Greenhouse: `player` ('@'), `sodwell`, `troopA`, `troopB`,
  `troopC`, `hide`. Floor here means '.', ',', '_', 'g' or 'u'.
- Every grid row has the same length, the border is all '#', exactly one '@' and one 'X'.
- Shed keeps the keycard puzzle: 'K' on the start side, one 'D' door the only way to 'X'.
- Each stage has at least 2 'u' cells and at least one connected 'g' patch of 6 or more cells.
- Walking troopers: 3 to 6 waypoints, `pauses` for each waypoint (1 to 3 s), `looks` with at least one number per
  trooper. Cameras: one waypoint next to a wall, `facing` pointing into the room, `sweep` 0.5 to 0.9.
- Radio triggers (cells on floor, radius 1.5): drain keeps `drain-guards` and `drain-pebbles` and adds
  `drain-grass` (at the first grass patch) and `drain-hide` (at the first 'u'); patio `patio-camera`; shed `shed-key`
  and `shed-door`; greenhouse `greenhouse-ration`. Another worker writes those call texts.
- Keep a few 'P' (pebbles) and one 'G' (ration) per stage after the drain.

`games/hedge-protocol/src/sim/stages.test.ts`: keep the existing checks that still apply and add, for each of the
four sneaking stages:
- **Safe start:** for every walking trooper, sample every route segment (including last → first) every 0.25 units;
  no sample is within `GUARD.viewRange + 0.5` of the start with `lineOfSight` to it. For cameras, the same for their
  cell with `SECURITY_CAM.viewRange + 0.5`. (Build the world with `createWorld` from './world' only for
  `tiles/cols/rows`; or call `parseGrid` and make a `{ tiles, cols, rows }` object, which is what `lineOfSight` reads.)
- **Walkable routes:** every sample along every segment is `circleFree(world, x, z, GUARD.radius)`.
- **Reachable:** a breadth-first search over cells where `!blocksMove(tile)` (treat 'D' as walkable for the shed)
  reaches 'X' from '@', and in the shed 'K' too.
- **Marks:** every mark listed above exists and is on the right kind of cell.
- **Cover:** at least 2 'u' and a 'g' patch of at least 6 connected cells.
- **Routes:** each walking trooper has 3 to 6 waypoints, `pauses` of the same length, and at least one number in `looks`.

## Contract
`export const STAGE_ORDER: StageId[]` and `export const STAGES: Record<StageId, StageDef>` unchanged in shape. The
pit stage and its marks stay exactly as they are.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `npx vitest run src/sim/stages.test.ts` (from `games/hedge-protocol`) passes.

## Out of scope
Everything except `src/sim/stages.ts` and `src/sim/stages.test.ts`. Radio call texts are issue E.
