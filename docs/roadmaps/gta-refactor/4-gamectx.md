# Epic 4 wave B: `GameCtx`

Plan: `docs/roadmaps/gta-refactor-review.md` 3.1, 3.2, 4.1, Epic 4. Wave A lifted the small rules with explicit deps.
What was left (bullets, death, vehicle entry, first person, map blips, the debug API) reads dozens of `app.ts`
top-level bindings. A hand-typed structural deps bag per block was tried and dropped as brittle. This note is the
replacement: one context object whose field types come from the real factories.

## What it is

`src/app/ctx.ts` exports three things.

- **`PlayState`** (`createPlayState()`): the mutable top-level `let`s that the lifted blocks read **and write**:
  `deathT`, `deathTarget`, `speakerVehicle`, `wasAirborne`, `hadChute`, `mount`, `riding`, `askingRide`,
  `lastDrivenCar`, `aimT`, `scopeWasUp`. It is created on the first lines of `app.ts`, before any closure, so every
  closure that read the old `let` (taxi `blocked`, phone `blocked`, `onFootFree`, critters `hurtPlayer`, ...) reads
  `st.x` instead, at the same moment. No getters, no copies: one object, one owner of each value.
  `let`s that only `app.ts` itself touches (`cullX`, `driftT`, `handbrakeOn`, `lastHeatLevel`, ...) stay `let`s.
- **`GameCtx`**: the subsystems, typed `ReturnType<typeof createX>` (or the factory's own exported interface where
  one exists), through `import type` only, so `ctx.ts` adds no runtime import edge. It `extends JobsDeps`
  (`jobs/types.ts`): the 14 activities that take `JobsDeps` already take the core of the context, so `GameCtx` is
  `JobsDeps` widened, as 4.1 says, and the app builds it as `{ ...jobDeps, ... }`. `JobsDeps` stays its own interface:
  making it an alias of `GameCtx` would make `jobs/`, `tubing/`, `winter/`, ... depend on the whole app.
- **Late-bound subsystems** (`onlineSync`, `cityHub`, `homeRuntime`, `workplaces`, `societies`) are `readonly x: T |
  null` fields implemented as getters over the `let` in `app.ts`, because `app.ts` assigns them once, later than
  closures that read them. A lifted block reads `ctx.onlineSync?.hitTest(...)` exactly as `app.ts` read
  `onlineSync?.hitTest(...)`. No `x!` assertions.

## How it is built (order preserved)

`app.ts` is unchanged up to just before the fifth of the six top-level awaits (the last construction
`await loadingBreath()`; the sixth is the shader warm-up at the end). Every subsystem exists at that point, so the
context is one object literal there, typed `GameCtx`: a missing or mistyped field is a compile error. It sits **before**
that await on purpose: `net.start` runs earlier, and a network callback that arrived during the await (online `damage`
calls `blowUp`) would otherwise hit a `const` still in its temporal dead zone, where the old hoisted `function` worked.
From `net.start` to the lifts, construction is synchronous. Right after the literal, in this order:

1. `createVehicleEntry(ctx)` (`app/vehicleEntry.ts`): `nearestVehicle`, `getIn`, `onYankedOut`, `takeWheel`,
   `boardTaxi`, `askRide`, `boardRide`, `getOffRide`, `leaveRide`, `onStood`, `getOut`, `stepMountFrame`,
   `cancelMount`.
2. `createBullets(ctx, entry)` (`app/rules/bullets.ts`): `crackNpc`, `killTalker`, `talkersRunOver`, `talkersBlast`,
   `blowUp`, `hitTest`.
3. `createDeath(ctx, entry)` (`app/rules/death.ts`): `crackedUp`, `wakeAtHospital`.
4. `createFirstPerson(ctx)` (`app/firstPerson.ts`): the eye heights, `firstPersonAllowed`, the toggle action and its
   key listener (registered where they were, before the `KeyT` tuning listener), and the per-frame `apply`.
5. `createMapBlips(ctx)` (`app/mapBlips.ts`): story grants and story blips (once a second), the blips list, the
   first quest hint.
6. `installDebugApi(ctx, extras)` (`app/debugApi.ts`), only with `?debug`, at the end of the file where it was.

`app.ts` destructures the returned functions into `const`s with the old names (`const { getIn, getOut, ... } =
entry`). Closures built earlier (street racing's `seat`, `jobDeps.seatPlayer`, workplaces' `getOut`, net's `onSeat`,
online's `damage`) only call them at run time, after this point, so the switch from hoisted `function`s to `const`s
cannot hit the temporal dead zone. `helmStorage` was called during construction (living world), so it is a plain
module-level export of `app/vehicleEntry.ts`, imported at the top.

Bodies are verbatim apart from `ctx.` / `st.` access. The frame calls the same functions in the same order, so
`appWiring.test.ts` keeps its snapshot without regeneration.

## What is deliberately not in `GameCtx` yet

- `app.ts` frame-local values (`simX`, `v`, `inp`, prompts): they become the `Frame` of 4.1 in wave C.
- The 22 + 17 `(id) => void achievements.unlock(id)` closures: `ctx.unlock` / `ctx.increment` exist (from
  `JobsDeps`); rewriting the call sites is mechanical and left for the installers of wave D, which move those call
  sites anyway.

## Waves C and D on top of it

See "Status" below for what landed. The shape: `app/module.ts` (`GameModule`, `Frame`, `createRegistry`), adapters in
`app/modules/*.ts` registered in today's order, the frame walking a phase where the hand-written list was. The six
`let x | null` late bindings move with their installers (an installer returns the subsystem, `app.ts` assigns it).

## Status

Landed (branch `QMasterMoo/gta-gamectx`): everything in "How it is built"; wave C for the 'activities' and
'world-life' phases (`app/module.ts`, `app/modules/*`, 38 updates); wave D frame pieces `app/frame/{drive,weapons,radio}.ts`
(each owns the `let`s only it used: handbrake, drift, trail cooldown, `emoteHidGun`, the Largo counter). The rules for
`appWiring.test.ts`: a frame line `x.run(...); // wiring: app/<file>.ts` is replaced by that file's `.update(` calls
(statements, or adapter arrow bodies), so the snapshot is the same full order.

Wave D (branch `QMasterMoo/gta-refactor-4`): done, below. Not done (see the review's fourth-pass notes): blips, prompts and
interact as module hooks, 11A, 11B.

## Wave D: installers and frame steps

- **Boot context.** `createBootCtx(st)` makes the context with `st` and the five late-bound fields at null. Each installer
  destructures what earlier installers provided, builds its group verbatim, and ends with `provide(ctx, { ... })`, which
  assigns the fields and returns them typed as `Pick<GameCtx, K>`. app.ts intersects the returned types and fails to
  compile if a `GameCtx` field is provided by no installer. On localhost the context is a Proxy that throws on a read of a
  field no installer has set yet (a destructure that ran too early would otherwise hold `undefined`).
- **Forward references.** A closure that read a later `const` now reads `ctx.x` (`canLock` reads the menus, fishing's
  `onCatch` reads `ctx.winter`, `quests.ensureRideNear` reads `ctx.lockup` and `ctx.lockupProbe`, net's `onSeat` reads
  `ctx.entry`, online's `damage` reads `ctx.bullets`). The late-bound five are assigned to `ctx` on the line their `let`
  was assigned.
- **Shared lets.** The showroom's `showroomVehicle`, `stageHome`, `lightsPreview` are `ctx.showroom`; `onlineText`,
  `hurtTimer`, `setupGapHours`, `questFinishedThisSession` joined `PlayState`; frame-only lets moved into the frame step
  that owns them (`app/frame/shared.ts` for the three shared between steps).
- **Order.** Installers run in the old order with the same awaits between the same groups. Module evaluation order is
  kept by `app/importOrder.ts` (see its header).
- **Frame.** `frameBody` calls `input.begin` (clock, portal, intro and cutscene frames, holds, death clock), `interact.step`,
  `move.step`, `simulate.step`, `camera.step`, `hudState.step`, `present`. Each file says what it moved.
