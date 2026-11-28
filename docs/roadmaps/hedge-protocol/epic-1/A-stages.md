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
The five stages of the campaign exist as data in `games/hedge-protocol/src/sim/stages.ts`, with a test proving each is valid.

## Read first
- `games/hedge-protocol/src/types.ts`: `StageDef`, `GuardDef`, `RadioTrigger`, `Cell`, and the grid legend comment above `Theme`.
- `games/hedge-protocol/src/sim/grid.ts`: `parseGrid`, `blocksMove`, `isFloor`, `FLOOR_FOR_THEME`.
- `games/hedge-protocol/src/sim/stages.ts`: the stub you replace (keep `STAGE_ORDER` and `STAGES` names and types).
- `games/hedge-protocol/src/config.ts`: `GUARD.viewRange` (6) to size open spaces.

## Change
- `games/hedge-protocol/src/sim/stages.ts`: replace the placeholders with five hand-drawn stages. Each grid is at most
  26 columns x 20 rows, every row the same length, fully enclosed by '#' or 'h' on the outer border.
  1. `drain` — title 'The Culvert', subtitle "Neighbours' yard, storm drain outflow", theme 'drain'. A pond ('~')
     along the bottom-left where the player arrives, grass, hedges, a few crates. 2 guards on simple patrols, no cameras.
     Teaches sneaking: the first guard's route is easy to slip behind. 2 'P' pebble pickups. Exit 'X' top-right.
     introScene 'opening', startCall 'drain-start'. Radio triggers: 'drain-pebbles' near the first P, 'drain-guards' about
     3 cells before the first guard's route.
  2. `patio` — 'The Patio', 'Flagstones under the floodlights', theme 'patio'. Open paving with flower pots ('p') and
     benches ('b') as cover. 4 guards + 1 security camera ('camera' kind, facing set, sweep 0.8). 2 P, 1 'G'.
     introScene 'patio-intro', startCall 'patio-start', trigger 'patio-camera' ~3 cells from the camera.
  3. `shed` — 'The Tool Shed', 'Where the Neatline keeps its keys', theme 'shed'. Walls make 3-4 rooms. A keycard 'K'
     in a side room, a locked door 'D' between the player and the exit (the only way through). 4 guards + 2 cameras.
     2 P, 1 G. introScene 'shed-intro', startCall 'shed-start', triggers 'shed-key' near K, 'shed-door' near D.
  4. `greenhouse` — 'The Greenhouse', 'Rows of seedlings, rows of rifles', theme 'greenhouse'. Long rows of benches
     ('b', block movement but NOT sight) and crates ('c') make lanes; 5 guards walking the lanes. 3 P, 1 G.
     introScene 'greenhouse-intro', startCall 'greenhouse-start', trigger 'greenhouse-ration' near the G.
  5. `pit` — 'The Turf Pit', 'The Lawnstrider stands up', theme 'pit', `boss: true`. A large open arena (at least 18x14
     inner floor) with 4-6 single flower pots ('p') as cover, 4 'P' pickups spread out, 1 'G'. No guards, no 'X' needed
     but put one 'X' in a corner anyway (parseGrid wants one; the boss stage ends when the boss is down). introScene
     'pit-intro', startCall 'pit-start'.
- Guard routes: every waypoint is a floor cell; consecutive waypoints (and last back to first) share a row or a column
  and every cell between them is floor (so guards walk straight lines). Use ids like 'drain-g1'. Cameras: one route
  cell, which must be a floor cell next to a wall; `facing` points into the room (0 = +z/down, PI = up, PI/2 = +x).
- Marks (cells, all must be floor cells, NOT water/walls; cutscenes use exactly these names):
  - drain: `emerge` (a WATER '~' cell adjacent to land — the only mark allowed on water), `land` (floor cell next to
    `emerge`), `guardA`, `guardB` (two floor cells 2 apart where troopers stand chatting, 3-5 cells from `land`, with
    nothing blocking sight between them and `land`), `guardExit` (floor cell 5+ cells away the troopers walk off to),
    `overlook` (floor cell near the middle of the map), `player` (same as '@').
  - patio: `player`, `lights` (middle of the patio).
  - shed: `player`, `talkA`, `talkB` (two floor cells 2 apart near the locked door), `door` (the 'D' cell itself is
    allowed for this mark), `peek` (floor cell 4-6 cells from talkA with line of sight to it).
  - greenhouse: `player`, `sodwell` (a floor cell at one end of an open aisle), `troopA`, `troopB`, `troopC` (three
    floor cells in a row 2-3 cells in front of `sodwell`), `hide` (floor cell behind a crate, 5-7 cells from `sodwell`).
  - pit: `player` (same as '@', bottom middle), `mower` (top middle, with 3 free floor cells in every direction),
    `sodwell` (floor cell beside `mower`), `fence` (floor cell on the top row of floor).
- Put '@' at the `player` mark in every stage.
- `games/hedge-protocol/src/sim/stages.test.ts` (new, vitest): for every stage in `STAGE_ORDER`: all rows equal length;
  exactly one '@' and one 'X'; only legend characters; border cells are '#' or 'h'; every mark listed above exists and
  is a floor cell of the parsed grid (`parseGrid(stage).tiles`, check `isFloor`) except drain `emerge` (must be '~') and
  shed `door` (must be 'D'); every guard route obeys the straight-line rule; every radio trigger cell is floor;
  stages with `boss` have no guards. Also check a breadth-first search over non-blocking cells (treat 'D' as passable)
  reaches 'X' from '@' on every non-boss stage, and on `shed` that 'X' is NOT reachable when 'D' blocks.

## Contract
`export const STAGE_ORDER: StageId[] = ['drain','patio','shed','greenhouse','pit']` and
`export const STAGES: Record<StageId, StageDef>` (unchanged names). Radio call ids and scene ids exactly as written above.

## Done when
- `npx vitest run src/sim/stages.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
Every other file in the game, especially `src/types.ts`, `src/sim/grid.ts`, `src/sim/world.ts`, `src/sim/guards.ts`.
