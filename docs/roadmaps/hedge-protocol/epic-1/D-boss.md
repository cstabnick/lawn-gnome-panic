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
The boss: the **Lawnstrider**, a two-legged walking lawn mower. Its pure fight logic in
`games/hedge-protocol/src/sim/boss.ts` and its three.js model in `games/hedge-protocol/src/view/bossView.ts`.

## Read first
- `games/hedge-protocol/src/types.ts`: `BossState`, `BossAction`, `World`, `GameEvent` (the boss* events), `StageDef.marks`.
- `games/hedge-protocol/src/config.ts`: `BOSS` (every number you need).
- `games/hedge-protocol/src/sim/grid.ts`: `cellCenter`, `moveCircle`, `yawTo`, `angleDiff`.
- `games/hedge-protocol/src/sim/boss.ts` and `src/view/bossView.ts`: the stubs (keep their exported signatures).
- `games/hedge-protocol/src/sim/world.ts`: only `hurtPlayer(world, amount, events)` (another worker writes its body).

## Change
`src/sim/boss.ts`:
- `createBoss(stage)`: null unless `stage.boss`; else at `cellCenter(stage.marks.mower)` (if the mark is missing,
  the grid's middle-top), facing 0 (towards +z, the player), hp/maxHp `BOSS.maxHp`, phase 1, action 'walk', t 0,
  next 'stomp', target = own position, ventOpen false, gait 0.
- `stepBoss(world, dt, events)`: does nothing when action is 'down'. Pattern loop:
  - 'walk' (2.5 s in phase 1, 1.8 s in 2, 1.2 s in 3): step towards the player at `BOSS.walkSpeed` (x1.3 in phase 3)
    with `moveCircle(world, x, z, dx, dz, BOSS.radius)`, turn to face the player (max 1.5 rad/s), `gait += dt*4`.
    Then pick `next`: player within `BOSS.sweepRadius + 0.5` → 'sweep'; else in phase 1 'stomp'; in phase 2/3
    alternate 'stomp' and 'charge'. Go to 'windup' and push `{type:'bossWindup', next}`.
  - 'windup' (`BOSS.windup` s, x0.75 in phase 3): stands; for stomp/charge `target` = player position at windup start.
  - 'stomp': lands at once at `target` (move the boss up to 3 units towards it, `moveCircle`), push `{type:'bossStomp', x, z}`;
    player within `BOSS.stompRadius` of the landing point → `hurtPlayer(world, BOSS.stompDamage, events)`. Then 'vent'.
  - 'sweep' (0.5 s): push `{type:'bossSweep'}` at start; player within `BOSS.sweepRadius` and within
    `BOSS.sweepHalfAngle` of facing → `hurtPlayer(world, BOSS.sweepDamage, events)` (once). Then 'vent'.
  - 'charge': push `{type:'bossCharge'}` at start; run straight along facing at `BOSS.chargeSpeed` for up to 1.6 s or
    until `moveCircle` is blocked (position does not change); touching the player (distance < BOSS.radius + 0.4)
    → `hurtPlayer(world, BOSS.chargeDamage, events)` (once). Then 'vent'.
  - 'vent' (`BOSS.ventTime` s): push `{type:'bossVent'}` at start, `ventOpen = true`; at the end `ventOpen=false`, 'walk'.
  - Track `t` (seconds in the action; reset to 0 on each change).
- `hitBoss(world, x, z, events)`: if boss exists, not 'down', `ventOpen`, and (x,z) within `BOSS.ventHitRadius` of the
  boss: `hp -= BOSS.pebbleDamage`, push `{type:'bossHit', hp}`. Crossing `BOSS.phase2Hp` → phase 2, push
  `{type:'bossPhase', phase:2}`; crossing `BOSS.phase3Hp` → phase 3, push `{type:'bossPhase', phase:3}`. At hp <= 0:
  hp 0, action 'down', ventOpen false, push `{type:'bossDown'}`.
- `games/hedge-protocol/src/sim/boss.test.ts` (new, vitest): hand-built World (open 22x18 grid of '.', '#' border,
  `stage.boss=true`, `marks.mower`), test: createBoss places it; stepping cycles walk → windup → an attack → vent;
  pebbles hurt only while vented; phases change at the thresholds; hp 0 gives 'down' and 'bossDown'.

`src/view/bossView.ts`, `createBossView(scene)` returns `{ object, update(boss, dt), play(action), dispose() }`:
- Build the model from three.js primitives (it is a character, not a prop, so no prefab): a riding-mower body about
  2.4 wide x 1.6 deep, painted deep red with a black stripe and a cream "LAWNSTRIDER" plate is not needed — keep it
  readable: red hood (rounded box), black engine block on top with a short exhaust stack on the back that has a hinged
  vent flap, two round headlights in front (emissive yellow, they are its "eyes"), a grey handlebar arching up from the
  back like a horn. Under the deck a spinning blade disc (flat cylinder, silver) and a deck skirt. Two digitigrade
  mechanical legs (hip joint, thigh, knee, shin, ankle, wide flat three-toed foot) in gunmetal grey, deck about 2.2
  units off the ground. Total height ~3.5. Faces +z at rotation.y 0. Cast shadows.
- `update(boss, dt)`: position/rotation from the state (rotation.y = facing). Legs swing from `gait` (alternate, feet
  lift). 'windup': body crouches down 0.3 and the headlights flash (emissive intensity pulsing). 'stomp': quick drop.
  'sweep': the whole body spins one turn over 0.5 s and the blade disc spins fast. 'charge': lean forward 0.3 rad.
  'vent': flap open and an orange emissive glow + small rising smoke puffs (a few grey spheres that rise and fade).
  The blade always spins (faster in phase 3). 'down': topple: tilt over ~1.2 rad over 1 s, headlights off.
  A hit flash: when `boss.hp` drops since last update, flash the body white-ish for 0.12 s.
- `play(action)` for cutscenes when there is no BossState: 'rise' (from crouched to standing over 1.2 s), 'stomp'
  (one leg lifts and slams over 0.6 s), 'rev' (blade spins up and the headlights flare for 1.5 s). The view animates
  these itself in an internal clock advanced by a `tick(dt)` call inside `update`; since cutscenes do not call
  `update` with a state, also advance with `requestAnimationFrame` while a `play` animation is running.
- `dispose()`: remove from the scene and dispose geometries/materials you created.

## Contract
`createBoss(stage: StageDef): BossState | null`, `stepBoss(world: World, dt: number, events: GameEvent[]): void`,
`hitBoss(world: World, x: number, z: number, events: GameEvent[]): void`; `interface BossView { object: THREE.Group;
update(boss: BossState, dt: number): void; play(action: 'stomp'|'rev'|'rise'): void; dispose(): void }` and
`createBossView(scene: THREE.Scene): BossView`. Import `hurtPlayer` from `./world`.

## Done when
- `npx vitest run src/sim/boss.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/sim/world.ts`, `src/sim/guards.ts`, `src/view/actors.ts`, `src/view/stageView.ts`, `src/types.ts`, `src/config.ts`.
