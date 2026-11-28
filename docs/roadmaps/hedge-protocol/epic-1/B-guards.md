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
Guards patrol, see the player with a vision cone, grow suspicious, raise the alert, chase, search and calm down;
security cameras sweep and raise the alert. All in the pure module `games/hedge-protocol/src/sim/guards.ts`.

## Read first
- `games/hedge-protocol/src/types.ts`: `Guard`, `GuardDef`, `World`, `Player`, `AlertPhase`, `GuardMode`, `GameEvent`.
- `games/hedge-protocol/src/config.ts`: `GUARD`, `SECURITY_CAM`, `ALERT`, `PLAYER.bonkRange`.
- `games/hedge-protocol/src/sim/grid.ts`: `cellCenter`, `lineOfSight`, `moveCircle`, `angleDiff`, `yawTo`.
- `games/hedge-protocol/src/sim/guards.ts`: the stub (keep all five exported signatures).
- `games/hedge-protocol/src/sim/world.ts`: only for `hurtPlayer(world, amount, events)` (another worker writes its body; import and call it).

## Change
`games/hedge-protocol/src/sim/guards.ts`:
- `createGuards(stage)`: one `Guard` per `GuardDef`: position = centre of route[0], `route` = cell centres, `facing` =
  def.facing ?? 0, `mode` 'patrol', `routeIndex` 0 (camera: stays at route[0]), `wait` 0, `suspicion` 0, `target` null,
  `stun` 0, `hitCooldown` 0, `seesPlayer` false, `baseFacing` = facing, `sweep` = def.sweep ?? 0.9, `sweepT` 0.
- `canSeePlayer(world, guard)`: false if guard stunned or player dead. Range = `GUARD.viewRange` (`SECURITY_CAM.viewRange`
  for cameras) times `GUARD.crawlFactor` if `player.pose === 'crawl'`, times `GUARD.ornamentFactor` if 'ornament'.
  In 'chase' mode a guard's range is x1.5 and its half-angle is PI (it tracks you all round). Otherwise the angle between
  the guard's facing and the direction to the player must be <= `GUARD.viewHalfAngle` (`SECURITY_CAM.viewHalfAngle`).
  Direction of yaw f is (sin f, cos f). Needs `lineOfSight(world, gx, gz, px, pz)`.
- `stepGuards(world, dt, events)`: for each guard, set `seesPlayer = canSeePlayer(...)`, then:
  - Cameras: if not alert, `sweepT += dt`, `facing = baseFacing + sin(sweepT * SECURITY_CAM.sweepSpeed / sweep * ... )`
    (any smooth sweep between baseFacing ± sweep). A camera that sees the player raises the alert at once.
  - stunned: `stun -= dt`; at 0 go to 'search' if phase is not sneaking, else 'patrol'. Does nothing else.
  - patrol: walk to route[routeIndex] at `GUARD.walkSpeed` with `moveCircle(world, x, z, dx, dz, GUARD.radius)`, turn
    facing smoothly towards the walking direction (max ~4 rad/s); on arrival wait `GUARD.waypointPause` then next index (loop).
  - Suspicion: while seeing the player, `suspicion += GUARD.suspicionRate * dt * (1 + 2 * (1 - dist/range))`; first
    frame it rises from 0 push `{type:'suspicious', guardId}` and mode 'suspicious' (stops and turns to face the
    player). Reaching 1 raises the alert. Not seeing: `suspicion -= GUARD.suspicionDecay * dt`; at 0 back to 'patrol'.
    Ornament dodge: if the player is in 'ornament' pose, within `GUARD.viewRange` and inside the half-angle with line of
    sight, but outside the reduced range, push `{type:'ornamentDodge', guardId}` at most once per guard per 5 s.
  - investigate (from `hearNoise`): walk to `target` at `GUARD.investigateSpeed`, look around for `GUARD.investigateTime`
    (rotate facing), then back to 'patrol' (walk back to the nearest route point first, then continue).
  - chase (during alert): head for the player at `GUARD.chaseSpeed` with `moveCircle`; if within `GUARD.catchRange` and
    `hitCooldown <= 0`, call `hurtPlayer(world, GUARD.hitDamage, events)` and set `hitCooldown = GUARD.hitCooldown`.
    Decrease `hitCooldown` every frame.
  - search (during evasion): walk to random-ish floor points within 4 cells of `world.lastSeen` (pick deterministically,
    e.g. from guard index and world.time; use `moveCircle` and give up on a point after 3 s), never attacks.
- Alert phases (world-level, in `stepGuards`):
  - Raising the alert (suspicion hits 1, or a camera sees the player): if phase is not 'alert' push
    `{type:'alert', guardId}` and `world.stats.alerts++`; set `phase='alert'`, `phaseTimer=ALERT.alertTime`,
    `lastSeen` = player position; every non-stunned walking guard goes to 'chase'.
  - In 'alert': any guard seeing the player resets `phaseTimer` to `ALERT.alertTime` and updates `lastSeen`; otherwise
    `phaseTimer -= dt`; at 0 push `{type:'evasion'}`, phase 'evasion', `phaseTimer=ALERT.evasionTime`, chasing guards → 'search'.
  - In 'evasion': a guard seeing the player for a moment (suspicion reaches 0.35) raises the alert again;
    `phaseTimer -= dt`; at 0 push `{type:'sneaking'}`, phase 'sneaking', all non-stunned guards → 'patrol', suspicion 0.
- `hearNoise(world, x, z, radius)`: every walking guard in 'patrol', 'suspicious', 'investigate' within radius goes to
  'investigate' with `target = {x, z}`. During alert/evasion guards in 'search' re-target to it.
- `tryBonk(world, events)`: the nearest walking, non-stunned guard within `PLAYER.bonkRange` of the player and inside
  ±1.2 rad of the player's facing direction gets `mode='stunned'`, `stun=GUARD.stunTime`, `suspicion=0`; push
  `{type:'bonk', guardId}`, `world.stats.bonks++`, return it. Cameras cannot be bonked. Otherwise return null.
- `games/hedge-protocol/src/sim/guards.test.ts` (new, vitest): build a small `World` by hand (do not use `createWorld`;
  make a 12x8 grid of '.' with a '#' border, a player object, `phase:'sneaking'`, the other fields empty/zero). Test:
  a guard facing the player at 3 units sees them; facing away does not; a wall between blocks sight; crawl at 5 units
  is unseen; ornament at 3 units is unseen and pushes 'ornamentDodge'; staying in view ~2 s raises 'alert' and phase
  'alert'; after `ALERT.alertTime + ALERT.evasionTime + 1` s unseen the phase is back to 'sneaking'; `tryBonk` behind a
  guard stuns it and pushes 'bonk'; `hearNoise` sends a patrolling guard to 'investigate'.

## Contract
Exports exactly: `createGuards(stage: StageDef): Guard[]`, `canSeePlayer(world: World, guard: Guard): boolean`,
`stepGuards(world: World, dt: number, events: GameEvent[]): void`, `hearNoise(world: World, x: number, z: number, radius: number): void`,
`tryBonk(world: World, events: GameEvent[]): Guard | null`. Import `hurtPlayer` from `./world` (signature
`hurtPlayer(world: World, amount: number, events: GameEvent[]): void`; its body may still be a stub while you work, so
in tests set up the chase/catch case without relying on it, or skip that case).

## Done when
- `npx vitest run src/sim/guards.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/sim/world.ts` (another worker), `src/sim/boss.ts`, `src/sim/stages.ts`, `src/types.ts`, `src/config.ts`, `src/sim/grid.ts`.
