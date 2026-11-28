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
`games/hedge-protocol/src/sim/world.ts` runs a stage: player movement, poses, pickups, doors, pebble throws and noise,
radio triggers, the exit and damage. Guards and the boss are stepped from here.

## Read first
- `games/hedge-protocol/src/types.ts`: `World`, `Player`, `Pose`, `Pebble`, `Noise`, `Pickup`, `InputState`, `GameEvent`.
- `games/hedge-protocol/src/config.ts`: `PLAYER`, `GUARD.hearRange`, `BOSS`.
- `games/hedge-protocol/src/sim/grid.ts`: `moveCircle`, `cellAt`, `cellCenter`, `tileAt`, `blocksSight`, `FLOOR_FOR_THEME`, `yawTo`.
- `games/hedge-protocol/src/sim/world.ts`: the stub. Keep `createWorld` exactly as it is; fill `stepWorld` and `hurtPlayer`.
- `games/hedge-protocol/src/sim/guards.ts` and `src/sim/boss.ts`: only their exported signatures (other workers write the bodies).

## Change
`games/hedge-protocol/src/sim/world.ts`, `stepWorld(world, input, dt)`, in this order, returning the events array:
1. If `world.done` or `world.player.dead`: return [].
2. `world.time += dt; world.stats.time += dt;` `player.invuln = max(0, invuln - dt)`.
3. Pose: `input.ornament` → 'ornament' (the player does not move at all while held); else `input.crawl` → 'crawl'; else 'stand'.
4. Move (not in ornament): vector (input.moveX, input.moveZ), clamp length to 1, times `PLAYER.walkSpeed` or
   `PLAYER.crawlSpeed`; `moveCircle(world, x, z, dx*dt, dz*dt, PLAYER.radius)`. Set `vx, vz` to the actual
   displacement / dt (0 when still). If moving, `facing = yawTo(0,0,moveX,moveZ)` (0 faces +z).
5. Pickups: any not-taken pickup within `PLAYER.reach` + 0.2: taken; key → `hasKey=true`; pebbles → `pebbles +=
   PLAYER.pebblePickup`; ration → `hp = min(maxHp, hp + PLAYER.rationHeal)`; push `{type:'pickup', kind}`.
6. `input.actPressed`: if a 'D' cell is within `PLAYER.reach + 0.5` of the player (check the 8 cells around and the
   player's own cell, distance to the cell centre): with `hasKey`, set that tile to `FLOOR_FOR_THEME[world.stage.theme]`
   and push `{type:'door', cell}`; without, push `{type:'locked', cell}`. Otherwise call `tryBonk(world, events)`.
7. `input.throwPressed` and `pebbles > 0` and pose is not 'ornament': `pebbles--`; target: on a boss stage with a boss
   not 'down' within `PLAYER.throwRange * 1.5`, the boss position; else the point `PLAYER.throwRange` ahead along
   facing, pulled back so it stops before the first sight-blocking cell (walk in 0.2 steps, keep the last free point).
   Add a `Pebble {x0,z0 (player), tx,tz, t:0, dur: PLAYER.throwTime}`, push `{type:'throw'}`.
8. Pebbles: `t += dt`; when `t >= dur` remove it, add `Noise {x:tx, z:tz, radius: GUARD.hearRange, t:0}`, push
   `{type:'noise', x, z}`, call `hearNoise(world, tx, tz, GUARD.hearRange)`, and if `world.boss` call `hitBoss(world, tx, tz, events)`.
9. Noises: `t += dt`, remove when `t > 1`.
10. Radio triggers: for each `world.stage.radio` trigger whose call is not in `world.firedRadio`, if the player is
    within `radius` of the cell centre: add to `firedRadio`, push `{type:'radio', call}`.
11. `stepGuards(world, dt, events)`; if `world.boss`, `stepBoss(world, dt, events)`.
12. Exit: not a boss stage and the player within 0.6 of `world.exit`: `world.done = true`, push `{type:'exit'}`.
    Boss stage: if `world.boss.action === 'down'` and not yet done: `done = true` (boss.ts pushes 'bossDown' itself).
`hurtPlayer(world, amount, events)`: ignored if `invuln > 0` or dead. `hp -= amount`, `stats.hurt++`,
`invuln = PLAYER.hurtInvuln`, push `{type:'hurt', hp}`; at `hp <= 0`: `hp = 0`, `dead = true`, push `{type:'dead'}`.

Also `games/hedge-protocol/src/sim/world.test.ts` (new, vitest): make a small `StageDef` by hand (theme 'shed', a
10x7 grid with '#' border, '@', 'X', one 'K', one 'P', one 'D' in an inner wall, no guards, no radio except one trigger)
and test: moving right for 1 s moves ~`PLAYER.walkSpeed` units; walls stop movement; ornament does not move; picking
up K sets hasKey; act next to D without key pushes 'locked', with key opens it ('door' and the tile becomes '_');
throwing spends a pebble and after `PLAYER.throwTime` pushes 'noise'; the radio trigger fires once; reaching X pushes
'exit'; `hurtPlayer` respects invuln and kills at 0 hp.

## Contract
Keep: `createWorld(stage: StageDef): World` (unchanged), `stepWorld(world: World, input: InputState, dt: number): GameEvent[]`,
`hurtPlayer(world: World, amount: number, events: GameEvent[]): void`. Import from `./guards`: `createGuards`, `stepGuards`,
`hearNoise(world, x, z, radius)`, `tryBonk(world, events): Guard | null`; from `./boss`: `createBoss`, `stepBoss(world, dt, events)`,
`hitBoss(world, x, z, events)`. Those bodies are written by other workers right now; they may still be stubs.

## Done when
- `npx vitest run src/sim/world.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/sim/guards.ts`, `src/sim/boss.ts`, `src/sim/stages.ts`, `src/sim/grid.ts`, `src/types.ts`, `src/config.ts`.
