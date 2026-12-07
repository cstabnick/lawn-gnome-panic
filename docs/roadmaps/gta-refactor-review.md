# Gnome Theft Auto: code review and refactor plan

Status: **partly implemented** (first pass: branch `QMasterMoo/consolidate-prs-416-410`, which replaces PRs 416 and
410; second pass `QMasterMoo/gta-refactor-2`; third pass `QMasterMoo/gta-gamectx`; fourth pass `QMasterMoo/gta-refactor-4`).
The section
"Implementation status" below says what landed and what is left. Everything else in this file is the original plan,
unchanged, and still the guide for the parts not done.

Scope: `games/gnome-theft-auto` at commit `e439b03f`. Line numbers are from that commit and will drift.

How it was made: eight Haiku reviewers each read one area (app wiring, HUD and map, world build, vehicles/traffic/police,
quests, cutscenes, activities, cross-cutting). The planner re-ran the counts that carry the plan and wrote this report.
Counts marked "about" come from pattern greps and are close, not exact.

## Implementation status

Baseline before any change (epic 1A), on the Windows dev machine: 7,314 tests (2 skipped), about 7.5 minutes for
`npx vitest run`; build chunks `app` 2,716 kB, `quests` 1,993 kB, vendor (three.js) 3,653 kB. After the work below: 7,359
tests in 706 files; chunks `app` 2,708 kB, `quests` 1,990 kB, vendor 3,653 kB (nothing here moves code between chunks);
`npm run build -w games/gnome-theft-auto`, `npm run quest-sim:suites` and `bash tools/smoke.sh` pass. In a full run two
quest tests (`quests/quests.test.ts` "no quest giver ... trapped inside a building", `quests/interiorGate.test.ts`) can
hit their 30 s timeout under load; each takes about 10 s alone and passes.

| Epic | State |
|---|---|
| 0 Cloud save keys | **Done.** The ten keys in 3.3, plus `gta-pl-flaneur-v1` and `gta-pl-queue-v1`, are in `GTA_SAVE_KEYS` with merge rules and save-change notifications. `gta-race-ghosts-v1` is device-only. `gta-w03-opening-v1` and `gta-w03-days-v1` are listed device-only in `saveKeysGuard.test.ts` until the owner decides (open decision 1 covers the rest). `saveKeysGuard.test.ts` fails on any new `gta-*-vN` key that is in neither list. |
| 1 Guard rails | **Done.** 1A baseline above; 1B `sizeBudget.test.ts` + `sizeBudget.allowlist.ts` (40 files over 600 lines listed, root capped); 1C `appWiring.test.ts` snapshots the `.update(` order in `frameBody`. |
| 2 Root folder moves | **Done.** 171 files (303 with tests) moved into `vehicle/ traffic/ police/ npc/ weapons/ glaze/ map/ terrain/ water/ worldBuild/ save/ services/ engine/`. Eight files remain at the root: `main app config types hud player net remotes`. The old paths in historical roadmaps under `docs/roadmaps/` were left as they were. `vehicle/kinds.ts` breaks the `vehicles.ts` to `glazeStore.ts` import; `police.ts` still imports `weapons/gunHold.ts`. The lockup `buildEstates` is now `buildLockupEstates`. |
| 3 Shared kit | **Mostly done.** `core/math.ts`, `core/dom.ts`, `core/flags.ts`, `save/store.ts` exist. Adoption: `clamp`, `lerp`, `mulberry32`, `el`, `injectStyle` and URL flags replaced in about 150 files where the body is identical (the rest carry a `// local on purpose:` comment saying how they differ). `defineStore` adopted in 33 modules; left alone: `trainer/mark.ts` (two keys in one write), `craft/craftRuntime.ts` and `vehicle/oddRides.ts` (in-memory fallback), the raw-string keys `gta-intro-seen-v1`, `gta-pl-queue-v1`. **Not done:** deriving `GTA_SAVE_KEYS` from the registry (3L): it stays an explicit list, and `saveKeysGuard.test.ts` checks every `defineStore` cloud key against it. Also not done: 3N config split, 3O types split, 3P achievement glue, flags adoption in `app.ts`/`main.ts`, the `lockup/ui.ts` and `lockup/runtime.ts` style blocks (their test mocks have no `getElementById`). |
| 4 `app.ts` | **Done in the fourth pass** (`app.ts` 87 lines, see below). First pass: **started.** Wave A done for the small rules: `app/rules/{culvert,steamVent,fraud,nearMiss}.ts` and `app/inputHolds.ts` (the eleven repeated input literals as named masks). `app.ts` is 3,306 lines (was 3,380). **Not done:** `hitTest`, death, theft, trespass, heat talk, vehicle entry, first person, map blips, dev starts, debug API (each reads dozens of closure variables and wants `GameCtx` first), waves B, C and D. |
| 5 `hud.ts` | **Foundation done (5A).** The module-level half moved verbatim into `hud/{hudCss,faces,markers,legendRows,minimapLogic,hudText,worldLayers,paintWorld}.ts`; `hud.ts` is 1,451 lines. **Not done:** 5B to 5F (the `createHud` closure). |
| 6 World build | First pass: not started. Second and third pass: 6B, 6C, 6E to 6I done; fourth pass: 6J (see below). 6A, 6D not done. |
| 7 Traffic, vehicles, police, NPCs | First pass: not started. Second and third pass: 7A to 7F done, 7G checked and dropped; fourth pass: 7H and 7I measured and dropped (see below). |
| 8 Quests | **8A done:** `quests/objectiveFlags.ts` is an exhaustive per-kind table (needs-a-ride, shoot-out) that `ensureRide.ts` and `hoaPolicy.ts` derive from; `OBJECTIVES` in `quests.ts` is typed per kind with no `as unknown as Maker` casts (one `never` cast remains in `startObjective`, where the kind-to-runner correlation is asserted); `questSim/checks.ts` is an exhaustive switch. Not done: 8B to 8G. |
| 9 Cutscenes | **9A, 9B, 9F done:** `cutscene/scenes/looks.ts` (`towards` in 40 files, `HOA_LOOK`, `PORCELAIN_GUARD_LOOK`), `story/combineProps.ts`, dead `direct.ts` helpers removed. Not done: 9C renames, 9D director split, 9E tables, 9G lazy scene chunks. |
| 10 UI kit | Partly, through epic 3 (`injectStyle`, `el`). Not done: `z-index` to `Z`, `ui/panel.ts`, `activityMode`. |
| 11 Tooling | 11A, 11B checked in the fourth pass and left (see below). **11C, 11D, 11E done:** `testing/audit/`, `KERNEL_SOURCE_HASH` in `wasm/kernelBytes.ts` with `wasm/kernelDrift.test.ts` (it fails with the rebuild command when `assembly/kernel.ts` changes), `engine/cullParity.test.ts`. Not done: 11A, 11B (need the module registry). |

**Second pass (follow-up PR).** Mechanical, behaviour-preserving moves only; bodies verbatim, old import paths kept by re-export.
- 4: `app/devStarts.ts` holds the dev/demo start flags (`app.ts` 3,306 to 3,207). Still not done: `hitTest`, death, theft, vehicle entry, debug API, `GameCtx`, waves B to D. They read dozens of `let`s; a deps-bag lift needs hand-typed structural types and was judged not worth it without `GameCtx`.
- 6: `worldBuild/{geometry,prefabTools,turftonLandmarks,worldConsts}.ts` out of `world.ts` (1,558 to 894); `layout.golden.test.ts` untouched. Not done: 6C road grid, 6E to 6J.
- 7D: `vehicle/{vehicleDamage,headlights,vehicleSync,vehicleCollide}.ts` out of `vehicles.ts` (1,004 to 442). `repaintVehicle` stays (cycle with `setVehicleLook`). Not done: 7A to 7C (`createTraffic` is one closure), 7E to 7I.
- 8D/8E: `quests/markers3d.ts`, `quests/questSaves.ts` (`quests.ts` 1,135 to 1,000). Not done: 8B, 8C, 8F, 8G.
- 9E: `cutscene/cueTracks.ts`, `cutscene/scriptConsts.ts`. Not done: 9C, 9D, 9G.
- 5B to 5F (`createHud` closure), epic 10 and 11A/B: not started.

**Third pass (GameCtx PR, stacked on the second pass).** Behaviour-preserving; design in
[gta-refactor/4-gamectx.md](gta-refactor/4-gamectx.md), worker issues in `docs/roadmaps/gta-refactor/`.
- 4 wave B: `app/ctx.ts` (`GameCtx` typed from the real factories, `PlayState` for the eleven shared `let`s). Lifted:
  `app/vehicleEntry.ts`, `app/rules/bullets.ts` (hitTest, blowUp), `app/rules/death.ts`, `app/firstPerson.ts`,
  `app/mapBlips.ts`, `app/debugApi.ts` (static import, still installed only with `?debug`, at the same point).
- 4 wave C (part): `app/module.ts` registry; the 'activities' and 'world-life' phases (38 updates) run as registered
  modules in today's order (`app/modules/*`). `appWiring.test.ts` splices a `// wiring: <file>` line's calls in place;
  the snapshot file is unchanged.
- 4 wave D (part): `app/frame/{drive,weapons,radio}.ts`. `app.ts` 3,207 to 2,332 lines.
- 5B to 5E: `createHud` split (`hud.ts` 1,450 to 395). 5F: 22 modules take `HudToast`.
- 6C, 6E, 6F (`world.ts` 894 to 473), 6G to 6I (`biomes.ts` 1,464 to 239). The layout golden is byte-identical.
- 7A to 7C (`traffic.ts` 1,263 to 276), 7E (`police.ts` 930 to 219), 7F (`npcs.ts` 860 to 476).
- 8B, 8C (`quests.ts` 1,000 to 854; `quests/payout.ts` tested), 8F (`objectivesRace.ts` 570 to 220), 8G (`QuestPlan` in
  `quests/types.ts`). 9C (m64/m70 files renamed by part; ids unchanged), 9D (`director.ts` 692 to 430).
- 10: z-index literals equal to a `Z` layer read `Z`/`zOf` (other values unchanged), `injectStyle`/`el` where identical,
  `activityMode`'s four never-set keys removed.

**Fourth pass (`QMasterMoo/gta-refactor-4`, stacked on the third).** Behaviour-preserving; details in
[gta-refactor/4-gamectx.md](gta-refactor/4-gamectx.md) "Wave D".
- 4 wave D: `app.ts` 2,332 to 87 lines. `app/install/{boot,world,render,player,life,shops,story,fleet,economy,online,homes,
  activities,start,tools}.ts` fill one boot context (`createBootCtx`, `provide` in `app/ctx.ts`) in today's order, with the
  six loading breaths still awaited between the same groups (the world build and the shader warm-up are the other two
  awaits, also in place). The groups are contiguous runs of the old construction order, so there are fourteen, not the six
  the plan named. Forward references read `ctx.x` when the closure runs; the late-bound five are assigned to `ctx` where
  their `let`s were. On localhost the context throws when a field is read before its installer ran. `app/importOrder.ts`
  side-effect-imports the old app.ts import list in its order, because module evaluation order is behaviour (the interior
  registry deals pockets in registration order). `frameBody` is seven lines over `app/frame/{input,interact,move,simulate,
  camera,hudState}.ts`; scene-only frames are `app/frame/liveWorld.ts`. The input holds after the explicit first branches
  are the `HOLDS` table (first match, today's priority). `appWiring.test.ts` splices wiring files recursively; snapshot
  unchanged. A headless fingerprint (collider count and hash, vehicles, parked kinds, interior pockets, scene children)
  and five start scenarios match the base branch.
- 6J: `worldBuild/solids.ts` `addSolids(world, owner, boxes)` (a free function: World fakes in tests need no change) and
  `worldBuild/postBuild.ts` `POST_BUILD_STEPS` (skyways, lock-up marking, lock-up estates, city dressing, homes) run by
  `runBuildStep`, which refuses a step out of order. There is no `WORLD_STEPS` list yet (the build is still the generator in
  `world.ts`), so the steps are "after buildWorldAsync" rather than "appended to WORLD_STEPS"; each runs at its old point
  because subsystems are built between them (the city dressing must see the colliders added before it, and the homes come
  after it). The installers' subsystem pushes and the skyway and city-dressing builders use `addSolids`; about thirty
  pushes inside subsystems (winter, golf, court, workplaces, critters, ...) still push their own boxes. Mountain routes,
  dirt country and Pebblewick stay subsystems (their factories return runtimes). Layout golden unchanged.
- 9G measured, not done: with the scene registry stubbed the `quests` chunk goes from 1,993.56 kB to 1,282.30 kB (about
  711 kB raw, 170 kB gzip), the `app` chunk is unchanged (2,733.66 kB). The saving is real, but the play path is
  synchronous (quests, the run machine, objectives, story marks and questSim read `SCENES[id]` on the spot), so lazy acts
  would delay a scene's first frame: a behaviour change. Needs the async play path decided first.
- 7H measured, not done: no multi-kind vehicle test repeats (the commonest pair, push-bike or dirt-bike, appears twice);
  aircraft and boats already go through `spec.flies` / `spec.boat`; the most repeated single kinds (`hoa-van` 15, `golf-cart`
  8, `zero-turn` 6) are behaviour of that kind, not a trait.
- 7I not done: `pardonlin/life` (pigeons pecking and flushing), `country/estatesLife` (site crews) and `golf/life`
  (scripted characters) share no wander step to extract.
- 11A left: `questSimInput` is a null check per frame; the trainer's Quest sim tab drives it without `?questsim`, so
  registering it only under the flag would break that tab. 11B left: the premise does not hold any more; `trainer/` has no
  imports from `birding/`, `fishing/`, `flora/`, `jobs/` or `skyTraffic/`. Those folders register their own trainer sections
  into `trainer/registry.ts` when they are built; a `debug` hook would only move that registration later.
- Flags adoption in the installers was not done: `core/flags.ts` parses `location.search` once, while the old code re-read
  it at each point (after `net.start`), so it is not obviously the same.
- Blips, prompts and interact were not made module hooks: the prompts are evaluated in one order (interleaved with
  `interactables.update` and the bag's buff), ranked for the HUD in another, and the gun counter has a prompt with no
  interact; the blips' list order is their draw order. Both stay as written blocks (`app/frame/interact.ts`,
  `app/mapBlips.ts`).

**Not done, and why** (each needs a behaviour or ordering decision, not a move; items above supersede the epic 4 and 6J
lines here):
- 4 wave C rest: the input-hold chain as `holdsInput` data, and blips, prompts and interact as module hooks (their order
  is interleaved with explicit calls). 4 wave D rest: `app/install/*` needs the context before construction (a boot
  context filled by installers); closures built early read subsystems built later (`canLock` reads `cutscene`,
  fishing's `onCatch` reads `winter`), so each group first needs getters for its forward references. The frame's
  input, prompts and HUD-state blocks stay in `frameBody`.
- 6D (the Turfton block loop) was not in scope. 6J (post-build regions as `BuildStep`s) changes the app.ts construction
  order around the `world.boxes` pushes and needs `world.addSolids` first.
- 7G: the police and npc versions of knock, ragdoll recovery, nudge and run-over differ (constants, ground probe, flee
  speed, hooks); only the run-over fling maths is identical. Sharing them would change behaviour. 7H and 7I not started.
- 9G: lazy scene chunks need an async play path and a bundle measurement first.
- 10: `ui/panel.ts` not created (no two of the five shop frames are identical). `golf/hud.ts` and
  `workplaces/shiftHud.ts` keep their style injection (their test mocks lack `head.appendChild`); `home/decorUi.ts` keeps
  its `deps.ui` fallback.
- 11A: `questSimInput` is also driven by the trainer's Quest sim tab without `?questsim`, so registering it only under the
  flag would break that tab. 11B needs per-activity modules with `debug` hooks (wave C rest).

Order of the next work, by pay-back (after the fourth pass): the async scene path and then 9G (about 711 kB off the
`quests` chunk), the `WORLD_STEPS` list (6 foundation) and 6D, 3N/3O (config and types splits), activity adapters moving
from `app/modules/*` into each folder's `module.ts`.

## 1. Summary

The game is 265,335 lines of non-test TypeScript in 1,336 files, plus 60,807 lines of tests in 705 files. It is not
uniformly sprawling. Most of the newer feature folders (`golf/`, `winter/`, `societies/`, `workplaces/`, `online/`) are
cohesive and follow a `runtime.ts` / `types.ts` / `save.ts` / `hud.ts` convention. The sprawl is concentrated in five
places:

1. **`src/app.ts` is the whole game's wiring in one module** (3,380 lines, 254 imports, 65 module-level `let`s, one
   921-line frame function). Every feature added since has paid a tax here: a constructor call, an update call, a blips
   entry, an input-hold entry, a pause entry. Nothing checks that a new feature made all five edits.
2. **179 non-test files sit loose at the `src/` root** (55,011 lines), next to 172 test files. Twenty of them start
   with `glaze`, ten with `gun`, nine with `map`, five with `traffic`.
3. **Six files are single closures of 600 to 1,400 lines**: `createHud` (1,379), `buildBiomes` (1,287),
   `createTraffic` (973), `createWatch` in police.ts (805), `buildWorldSteps` (728), `createQuests` (654).
4. **There is no shared kit**, so every feature re-makes the same small things: 30 local `clamp`s, 18 local
   `mulberry32`s (the same algorithm as `@lawn/level`'s), 13 DOM `el()` helpers, 46 `<style>` injections, 17 storage
   resolvers, 97 files that touch `localStorage`, 33 files that parse the URL.
5. **Content is shipped as eagerly-loaded code**: 24,000 lines of cutscene scenes and 12,700 lines of story quest and
   stage content are statically imported into the main chunk.

One finding is a likely bug, not a style point: **at least ten progress keys are not in the cloud save list** (section
3.3). It needs an owner decision and should not wait for the refactor.

The plan in section 5 is eleven epics. The first three (guard rails, root folder moves, shared kit) are mechanical and
unblock the rest. The centre of the plan is one new abstraction, a `GameModule` registry (section 4.1), which replaces
the hand wiring in `app.ts`.

## 2. Size map

| Area | Files | Lines | Note |
|---|---|---|---|
| `src/*.ts` (root) | 179 | 55,011 | engine, vehicles, world build, HUD, shops, saves: everything pre-folder |
| `src/cutscene/` | 136 | 29,874 | 5,683 engine, 23,977 scene content |
| `src/quests/` | 208 | 27,601 | 7,757 story rows, 4,924 story stages, about 3,360 objective runners |
| `src/pardonlin/` | 40 | 15,814 | includes generated `fill.data.ts` (3,605) |
| `src/workplaces/` | 43 | 9,277 | six jobs behind one `WorkJobRuntime` base |
| `src/golf/` | 16 | 5,559 | |
| `src/societies/`, `campus/`, `questSim/`, `jobs/`, `sound/` | 113 | 22,264 | 4,200 to 4,700 each |
| 55 other folders | 617 | about 100,000 | under 4,000 each |

File sizes (non-test): 11 files of 1,000 lines or more, 36 of 600 to 999, 87 of 400 to 599, 342 of 200 to 399, 860
under 200.

Files of 1,000 lines or more, and what this plan does with each:

| File | Lines | Plan |
|---|---|---|
| `pardonlin/fill.data.ts` | 3,605 | Generated by `fill.gen.test.ts` (`GEN_FILL=1`). Leave it. Mark `@generated`, exempt from the size budget. |
| `app.ts` | 3,380 | Epic 4: `src/app/` folder plus the module registry. Target: under 200 lines. |
| `hud.ts` | 2,595 | Epic 5: thirteen files under `src/hud/`. |
| `world.ts` | 1,566 | Epic 6: ordered build steps under `src/worldBuild/`. |
| `assembly/kernel.ts` | 1,481 | AssemblyScript, one compilation unit. Leave whole; add drift and parity checks (Epic 11). |
| `biomes.ts` | 1,463 | Epic 6: `ScatterCtx` plus one file per biome and per setpiece. |
| `traffic.ts` | 1,262 | Epic 7: path geometry, driver, population. |
| `quests/quests.ts` | 1,140 | Epic 8: run machine, payout, giver markers, typed objective registry. |
| `pardonlin/talk/leftBank.ts` | 1,098 | Dialogue data. Leave it; exempt as content. |
| `tubing/runtime.ts` | 1,077 | Epic 7 follow-up: split tow, riders, NPC riders once it is a `GameModule`. |
| `config.ts` | 1,026 | Epic 3: split by its own section headers; move single-feature tables next to the feature. |
| `vehicles.ts` | 1,004 | Epic 7: physics, view sync, damage, collisions. |

## 3. Findings

### 3.1 `app.ts` is a 3,380-line wiring module

Shape of the file:

| Lines | Content |
|---|---|
| 1-263 | 254 import statements |
| 265-1429 | Construction: every subsystem as a module-level `const`, in dependency order, with six top-level `await`s |
| 1430-2090 | Gameplay functions and state: enter/exit vehicle and rides, death, bullets, first person |
| 2092-3023 | `frame` and `frameBody` (921 lines) |
| 3025-3380 | Dev starts from about 30 URL params, position save, `?debug` object |

Problems, each with evidence:

- **Five hand-kept lists per feature.** A feature that wants a per-frame update, a map blip, an interact prompt, and to
  hold the controls while its panel is open must be added by hand to: the update block (`app.ts:2586-2647`, about 60
  consecutive `x.update(...)` calls), the blips array (`2955-2981`), the input-hold ternary chain (`2173-2207`, eleven
  branches, one of them an `||` of ten `isOpen()` calls), the driving chain (`2325-2331`) and the pause list
  (`2794-2805`). Nothing fails when one is missed.
- **The same glue closure is retyped at every call site.** `(id) => void achievements.unlock(id)` appears 22 times and
  `(id, by) => void achievements.increment(id, by)` 17 times. `hud.toast` is called 66 times from this file alone.
- **Gameplay rules live in the wiring file.** `hitTest` (bullets, barrel blasts, `1803-1894`), death and the hospital
  charge (`1896-1947`), the near-miss payout (`2728-2753`), Kiln-Shield fraud (`2676-2704`), the culvert shortcut
  (`2648-2668`), the trespass check (`2480-2488`), heat messages (`2492-2505`), theft consequences (`1538-1559`).
  None of them can be unit-tested where they are.
- **65 module-level `let`s**, most of them timers and cooldowns for those rules (`culvertCooldown`, `steamCooldown`,
  `fraudCooldown`, `nearMissStreak`, `driftT`, ...).
- **Order is load-bearing and unchecked.** Six subsystems are `let x: T | null = null` assigned hundreds of lines later
  (`cityHub`, `onlineSync`, `homeRuntime`, `workplaces`, `societies`, `stage`). Closures read consts declared after them
  (`canLock` at 422 reads `cutscene`, `introTour`, `garages`; `fishing`'s options at 636 read `winter`, declared at
  1379). Eleven late setters patch dependencies in (`setDamageHook`, `setChuteHook`, `setRepairHook`, `bindSkyTraffic`,
  `stageSets.bind`, ...). `world.boxes` is pushed to from seven places in app.ts after the world is built.
- **Dev tooling runs in the shipping frame loop.** `questSimInput` (`app.ts:111`) is called every frame at 2210. About
  250 lines of dev starts (`3046-3292`) are parsed at boot for every player.

What already works and should be kept: the `section('quests')` profiler marks already divide the frame into named
phases; `activityMode.ts` already centralises "an activity is on" for the gun and the touch layout; `ui/actions.ts`
already registers actions by name.

### 3.2 The activities almost share an interface, and app.ts papers over the differences

About 35 optional subsystems are wired into app.ts. The reviewers tabulated their entry points, deps and returned API:

- **Deps are nearly uniform.** `JobsDeps` (`jobs/types.ts:338`, 17 fields: scene, ui, world, hud, economy, phone,
  vehicles, player, play, unlock, increment, blocked, timeLabel, net, ...) is passed as-is to about 14 activities
  (jobs, tubing, golf, court, skate, winter, coast, campus, country, glen, societies, dewdrop). It is the game context
  in all but name. The others take a private subset of the same things.
- **Returned methods recur under different names and shapes:**

| Idea | Variants found |
|---|---|
| per-frame step | `update(dt)`, `update(dt, inp)`, `update(dt, x, z, ...)`, `update({ dt, ... })` |
| map markers | `blips()` in about 24, called one by one at `app.ts:2955-2981` |
| interact | `prompt/interact(x, z)` in 9, `(player)` in 4, `()` in 2 |
| "I hold the controls" | `isOpen()`, `active()`, `riding()`, `addressing()`, `viewing()`, `inputMode()` |
| vehicle takeover | `drives(v)` + `stepRider(v, inp, dt)` in tubing, coast, winter, skate |
| camera takeover | `applyCamera(dt)` in birding, golf, court |
| GPS | `waypoint()` in jobs, workplaces |
| teardown | none; `dispose()` exists only on sub-views |

- **Two folders already solved this locally.** `workplaces/types.ts:48` `WorkJobRuntime` (`update`, `isOpen`, `blips`,
  `waypoint?`) aggregates six jobs. `societies/config.ts:320` `SocietyPart` and `country/types.ts:237` `CountryPart`
  aggregate their parts the same way. The pattern is proven; it is not applied one level up.
- **`activityMode.ts` is half-adopted.** Its `ActivityKey` union lists 13 keys; `chef`, `gnomazon`, `lift` and `farm`
  are never switched on outside tests, and hunting, birding, jobs and lockup never call it.
- **Partial frameworks with one consumer:** `events/kit.ts` (404 lines, only `events/director.ts` imports it),
  `interiors/kit.ts` (477 lines, only `interiors/runtime.ts`, though its `InteriorKit` type is used by about 17
  builders).

### 3.3 Persistence: 97 files, about 90 keys, one hand-kept cloud list

- 97 non-test files touch `localStorage`. There is no shared store helper. About 17 files define their own
  `defaultStorage` / `getStorage` resolver; prefs files each define a `read`/`write` pair in try/catch.
- `GTA_SAVE_KEYS` (`saveIO.ts:7-46`, 38 entries) is the single list behind both export/import and the cloud save. It is
  maintained by hand.
- **Likely bug.** These keys hold progress, have no entry in `GTA_SAVE_KEYS`, and are not named in its "left out on
  purpose" comment (verified by grep against `saveIO.ts` and `cloudSave.ts`):

| Key | Owner |
|---|---|
| `gta-comedy-v1` | `workplaces/comedy/runtime.ts` |
| `gta-chef-menu-v1` | `workplaces/chef/runtime.ts` |
| `gta-fire-kinds-v1` | `workplaces/firefighter/runtime.ts` |
| `gta-living-v1` | `living/watches.ts` |
| `gta-dewdrop-v1` | `dewdrop/runtime.ts` |
| `gta-hobby-intros-v1` | `hobbyIntros.ts` |
| `gta-roofs-visited-v1` | `interiors/roofLife.ts` |
| `gta-unmown-checklist-v1` | `unmown/checklist.ts` |
| `gta-euro-rides-v1` | `euroRides.ts` |
| `gta-race-ghosts-v1` | `streetRace/ghost.ts` |

  Also reported and not re-verified: `gta-pl-*-v1` (`pardonlin/activities.ts:37-38`), `gta-w03-opening-v1`,
  `gta-w03-days-v1`, `gta-more-pins`. A player who signs in on a second device, or imports a save, loses these.
  Recommendation: sync all of them except `gta-race-ghosts-v1` (large, device-local by nature). This is the owner's
  call; Epic 3 makes the choice explicit per key so it cannot be forgotten again.
- Versioning is by key suffix only (59 keys carry `-vN`). Migration is ad hoc (`quests/questSave.ts:61`,
  `winter/save.ts`).

### 3.4 No shared kit

| Helper | Local definitions (non-test files) | Shared one that exists |
|---|---|---|
| `clamp` | 30 (52 counting `clamp01` and friends) | `@lawn/level` `math.ts` |
| `lerp` | 7 | `@lawn/level` `math.ts` |
| `mulberry32` | 18 | `@lawn/level` `mulberry32` (14 files already import it; `world.ts:84` is a byte-identical copy) |
| angle wrap / diff | about 35 | `collide.ts:332` `angleDiff` (22 importers) |
| segment distance | 13 | none |
| DOM `el(tag, cls, text)` | 13 functions plus 2 arrows | none |
| `<style>` injection | 46 files | `ui/style.ts` (4 importers) |
| `z-index` literals | 63 in 51 files, 26 distinct values | `ui/layers.ts` `Z` (7 importers) |
| prefab `localBox` + cache | 7 | none |
| `addMerged` geometry merge | 7 | none |
| cone / ring marker meshes | 5 in quests alone | none |
| URL flag parsing | 33 files, about 85 param names | none; README documents three |

There is one `AudioContext` (`audio.ts:60`) and one bus (`sound/bus.ts`). Audio is in good shape and is not in this
plan beyond moving files.

### 3.5 The `src/` root is a flat pile

179 non-test files. Families visible by name alone:

| Family | Files at root | Existing folder that should own them |
|---|---|---|
| `glaze*` | 20 | `src/glaze/` exists and holds one file |
| `gun*`, `weapon*`, `aimHud`, `casings` | 13 | none |
| `map*`, `bigMapView`, `hud`, `route` | 10 | `src/map/` exists and holds two files |
| `traffic*`, `errands`, `roundabout*`, `boatTraffic` | 9 | none |
| vehicle model and physics | about 18 | none (`@lawn/vehicle` is the shared package) |
| terrain, water, waves, paint | about 16 | `src/landforms/`, `src/paintRules/` are neighbours |
| world build (`world`, `biomes`, `scenery`, `settlements`, ...) | about 14 | none |
| saves and prefs (`saveIO`, `cloudSave`, `*Prefs`, `*Store`) | about 12 | none |
| `*Achievements.ts` glue | 6 | none |

`games/gnome-theft-auto/README.md` and `AGENT_INDEX.md` name many of these paths, so moves must update both.

### 3.6 God closures

| Closure | Lines | What is tangled inside |
|---|---|---|
| `createHud` (`hud.ts:1217`) | 1,379 | DOM build, minimap, big map (tiles, layout, legend, search, pointer input, 266-line draw), toasts, 179-line `set` |
| `buildBiomes` (`biomes.ts:177`) | 1,287 | placement helpers, 14 setpiece builders, four biome scatters, outer ring, six bands, fence, per-frame update |
| `createTraffic` (`traffic.ts:289`) | 973 | driver AI (`drive`, 182 lines), population, ghost hand-off, rider meshes, audio, toasts |
| `createWatch` (`police.ts:126`) | 805 | infantry AI, pursuit vehicles, roadblocks, HOA citations, heat, meshes built inline |
| `buildWorldSteps` (`world.ts:838`) | 728 | one generator with 18 yields; Turfton blocks hard-coded by `cx === 150 && cz === -150` |
| `createQuests` (`quests.ts:487`) | 654 | run state machine, payout, giver markers, save, cutscene gating, 19 inner functions over about 20 `let`s |
| `createNpcs` (`npcs.ts:251`) | 609 | `tick` alone is 199 lines |
| `createDirector` (`cutscene/director.ts:124`) | 569 | 30-field state bag; `update` is 185 lines |

Specific duplication between them: police.ts and npcs.ts each implement knock-into-ragdoll (`police.ts:186-199`,
`npcs.ts:334-350`), ragdoll recovery (`police.ts:289`, `npcs.ts:363`), the walk nudge (`police.ts:243`, `npcs.ts:224`)
and the fling on run-over (`police.ts:299-310`, `npcs.ts:416-430`). Six gnome-walker families (`npcs`, `vibeNpcs`,
`ambientGnomes`, `pardonlin/life`, `country/estatesLife`, `golf/life`) share no wander code.

`vehicles.ts` has one factory (`createVehicle`, called from 42 files), which is good. But `Vehicle` has about 50
fields, many of them feature bolt-ons, and per-kind behaviour is spread over 526 `kind ===` comparisons in 191 files
across 44 `VehicleKind`s.

### 3.7 World build

- `buildWorldAsync` builds static regions in a fixed order (`world.ts:1340-1380`); app.ts then builds or installs
  about ten more (homes, highways, mountain routes, outskirts, dirt country, city dressing) and pushes their colliders
  into `world.boxes` afterwards.
- There is no common builder signature. Six shapes are in use; `(scene, boxes) => void` is the commonest.
- Determinism is fragile and pinned: `layout.golden.test.ts` fixes the output, the Turfton PRNG stream is shared across
  the block loop, and `biomes.ts` replays generator version 1 before the outer ring. **Reordering any build step
  changes the world.** A registry that sorts or parallelises steps is off the table; an explicit ordered list is fine.
- Story set pieces (Thorne lobby, Mulch Club, City Hall) and gameplay (lamp knock-down physics, with unseeded
  `Math.random`) live inside the builder.
- Two unrelated functions are both named `buildEstates` (`country/estates.ts:391`, `lockup/estates.ts`).

### 3.8 Quests

- Good: quests are data objects; the objective solver table in `questSim` is exhaustively typed; questSim runs the real
  engine.
- The comment at `quests.ts:386` says "A new kind is one entry here". In practice it is six places: the `types.ts`
  union, `OBJECTIVE_KINDS` (19 entries, **every one cast `as unknown as Maker`**), `questSim/solvers/index.ts`,
  a `switch` with a `default:` in `questSim/checks.ts:50`, the `NO_RIDE_KINDS` string set (`ensureRide.ts:21`) and
  `SHOOTOUT_KINDS` (`hoaPolicy.ts:8`). The last three are not compile-checked.
- `raceRun` is 419 lines (`objectivesRace.ts:155-573`), `chaseFollowRun` 219.
- One story row is three files in three folders keyed by row number: `quests/story/NN-*`, `quests/stages/story/sNN-*`,
  `cutscene/scenes/story/mNN-*`. Four different files are named `kit.ts`.
- 55 files outside `quests/` import from it. Story source imports types from `questSim/`, so test tooling and content
  are coupled in the wrong direction.

### 3.9 Cutscenes

- 80% of the folder is scene content: about 255 `SceneScript` constants, 2,713 `cut(` calls, 2,039 `say` steps. 102 of
  106 content files contain no `if` or loop. The format is sound. Do not replace it with JSON.
- `m64`/`m64a` and `m70`/`m70a` are **not** old and new copies. Each pair splits one long story row by part, and both
  halves are registered. Do not merge them. Rename by part so the names stop suggesting a variant.
- Every scene is statically imported (`scenes/index.ts:4-25`, then `app.ts:51` and `quests/quests.ts:14`), so all
  24,000 lines sit in the main chunk.
- Small real duplication: `towards` is redefined in 38 scene files, `HOA_LOOK` in 7; `combineProp`/`deckProps` exist in
  both `m70` and `m70a`; `markOf`/`pathOf` exist in two kits with different signatures.
- Dead code: `direct.ts` `seedOf`, `pickAngle`, `varied`, `vary` have no caller outside their test. Scene ids
  `exit-lab`, `gun-lab`, `intro-demo` are never referenced.
- `script.ts` says "Pure types only" and exports runtime tables. `cueAudio.ts` mixes 155 lines of track data with the
  synth code.

### 3.10 Tooling

- `assembly/kernel.ts` duplicates eight TypeScript algorithms (noise, `regionAt`, height, distance fields, paint grid,
  chunk normals, culling). `npm run build` and `npm test` do not rebuild `src/wasm/kernelBytes.ts`, so the committed
  bytes can drift from the source. Parity tests cover seven of the eight; **no parity test for the cull kernel was
  found**.
- `src/testing/`, `src/trainer/`, `src/questSim/` and `src/audit/` live in `src/`. `trainer` and `questSim` are
  imported by production code; `audit` by nothing.
- 172 test files at the root sit beside their sources. That is fine and moves with them.

### 3.11 What is in good shape (leave alone)

Audio bus, `online/` (`SyncAdapter` + `SYS` registry), `anim/`, `sound/`, the level documents, `ui/actions.ts` and
`ui/layers.ts`, the workplace and society part patterns, the scene script format, the quest-sim harness.

## 4. The abstractions

Four small ones. Each replaces a hand-kept list with a registry that a test can check.

### 4.1 `GameModule`: the registry that replaces app.ts wiring

```ts
// src/app/module.ts
export interface Frame {
  dt: number; now: number;
  x: number; z: number;            // sim position (today's simX / simZ)
  player: Player; vehicle: Vehicle | null;
  input: InputState;               // raw input, before holds
  night: number; interior: string | null; onFoot: boolean;
}

export type InputHold = 'menu' | 'still' | 'no-gun' | ((raw: InputState) => InputState);

export interface GameModule {
  id: string;
  phase: 'sim' | 'activities' | 'world-life' | 'services' | 'late';   // today's section() marks
  update?(f: Frame): void;
  blips?(): Blip[];
  prompt?(f: Frame): string | null;
  interact?(f: Frame): boolean;
  holdsInput?(): InputHold | null;          // replaces isOpen/active/addressing/viewing/riding/inputMode
  pauses?(): boolean;                       // replaces the hand-kept pause list
  drives?(v: Vehicle): boolean;
  stepRider?(v: Vehicle, inp: InputState, dt: number): void;
  applyCamera?(dt: number): boolean;
  waypoint?(): Waypoint | null;
  debug?: unknown;                          // trainer / ?debug hook
}

export interface GameCtx { /* JobsDeps grown into the one context: scene, ui, world, hud, economy, phone,
  vehicles, player, play, achievements { unlock, increment }, input, camera, net, atmosphere, blocked, ... */ }

export function registerModule(m: GameModule): void;     // order of registration is order of update within a phase
```

Rules that make it safe:

- **Order is preserved, not derived.** Modules update in registration order within a phase. The first migration
  registers them in exactly today's order at `app.ts:2586-2647`.
- **Adapters first, native later.** An activity whose `update` takes `(dt, x, z, night)` is registered through a
  three-line adapter in its own folder (`golf/module.ts`). Its internals do not change in the same step.
- **Input holds become data.** The ternary chain at `2173-2207` becomes: named masks (`HOLD_MENU`, `HOLD_STILL`,
  `NO_GUN`, taken from the object literals that are repeated there today) and a first-match walk over modules in a
  fixed priority order. Dead, mount, shooter seat and taxi stay as explicit first branches.
- **A contract test** registers every module against a fake ctx and asserts: unique ids, known phase, and that a module
  with `prompt` has `interact`.
- `GameCtx` starts as `JobsDeps` renamed and widened, because 14 activities already take exactly that.

What does not fit, and stays explicit in the frame: player movement and vehicle stepping, `traffic`, `npcs`, `watch`
(they exchange results in a fixed order), camera, HUD state assembly, render. That is the engine core, about 15 calls.
`stunts` (its update returns a result), `taxi` (driving state) and `party` (network state) get adapters last or stay
explicit.

### 4.2 Save registry

```ts
// src/save/store.ts
export function defineStore<T>(opts: {
  key: `gta-${string}-v${number}`;
  sync: 'cloud' | 'device';          // must be stated; no default
  fallback: () => T;
  parse?: (raw: unknown) => T;       // validation / migration from older shapes
  merge?: CloudMerge<T>;             // today's MERGES table entry
  storage?: Pick<Storage, 'getItem' | 'setItem'>;   // tests
}): { load(): T; save(value: T): void; key: string };
```

`GTA_SAVE_KEYS` becomes "every registered store with `sync: 'cloud'`". `save()` calls `notifySaveChanged()` so the 37
call sites stop doing it by hand. A test greps `src/` for `gta-*-vN` literals outside `defineStore` and fails on any
new one. The ten keys in 3.3 each get an explicit `sync` choice.

### 4.3 Typed objective registry

```ts
type ObjectiveEntry<K extends ObjectiveDef['kind']> = {
  make(obj: Extract<ObjectiveDef, { kind: K }>, ctx: RunCtx): Run;
  needsRide: boolean;        // replaces NO_RIDE_KINDS
  shootout: boolean;         // replaces SHOOTOUT_KINDS
};
export const OBJECTIVES: { [K in ObjectiveDef['kind']]: ObjectiveEntry<K> };
```

Each `objectives*.ts` file exports its own entries; `quests/objectives/index.ts` joins them. The 19 casts go away, and
the `default:` in `questSim/checks.ts` becomes an exhaustive switch. A new kind is then the union, one entry and one
solver, all compile-checked.

### 4.4 Ordered build steps and a build context

```ts
// src/worldBuild/steps.ts
export interface BuildCtx { scene: THREE.Scene; boxes: Box[]; rng: () => number; solids: SolidsLog; /* ... */ }
export interface BuildStep { id: string; run(ctx: BuildCtx): void | Promise<void> }
export const WORLD_STEPS: readonly BuildStep[];      // explicit array, in today's order
```

Plus `world.addSolids(owner, boxes)` for the seven post-build pushes in app.ts, so there is one place that knows who
added which colliders. `biomes.ts`'s closure helpers (`addBox`, `free`, `scatter`, `drop`, `tree`, `village`, `park`)
become a `ScatterCtx` object passed to per-biome files. This is a file split with a context object, not a new engine.

## 5. Plan

Rules for every epic:

- **Behaviour-preserving.** No gameplay, tuning, text or visual change rides along. A refactor PR that changes the
  layout golden, a quest-sim result or a save shape is wrong.
- **Move and change are separate commits.** A commit either moves code verbatim or changes it. Reviewers can then read
  the move with `git diff --color-moved`.
- **One owner per file per epic.** `app.ts`, `types.ts` and `config.ts` are touched by the planner only, or by exactly
  one issue.
- **Gate for every issue:** `npm run build -w games/gnome-theft-auto` and the named test files. **Gate for every
  epic:** the full `npm test`, `npm run quest-sim:suites`, `bash tools/smoke.sh` on the dev server, the slice
  (`#minigame`) still plays, and for Epics 4 to 7 `npm run mp-audit` and a phone-viewport check.
- **No open sibling branches during Epic 2.** The folder moves conflict with everything.

| # | Epic | Depends on | Risk | Size (issues) | Worker fit |
|---|---|---|---|---|---|
| 0 | Hotfix: cloud save key decision | - | low | 1 | planner |
| 1 | Guard rails | - | low | 3 | planner |
| 2 | Root folder moves | 1 | low, high conflict | 9 | scripted, planner |
| 3 | Shared kit, save registry, flags, config split | 2 | low to medium | about 16 | Haiku, parallel by folder |
| 4 | `app.ts` into `src/app/` + `GameModule` | 3 | high | about 14, in four waves | mixed |
| 5 | `hud.ts` into `src/hud/` | 2 | medium | 8 | Haiku after foundation |
| 6 | World build split | 2, 3 | high (determinism) | 10 | Haiku, strict gate |
| 7 | Traffic, vehicles, police, NPC closures | 2, 3 | medium | 9 | Haiku after foundation |
| 8 | Quests | 3 | medium | 7 | Haiku after foundation |
| 9 | Cutscenes | 3 | low to medium | 7 | Haiku |
| 10 | UI kit adoption (CSS, z-index, `el`) | 3 | low | about 10 | Haiku, parallel by folder |
| 11 | Dev tooling and WASM checks | 4 | low | 5 | Haiku |

Epics 5 to 10 are independent of each other once 3 has landed. Epic 4 is the one that pays back most and should not
wait for them.

### Epic 0: cloud save keys (do first, separate PR)

Decide `cloud` or `device` for each key in 3.3 and add the cloud ones to `GTA_SAVE_KEYS` with a `MERGES` rule
(`cloudSave.ts`). Extend `saveIO.test.ts` with a test that lists every `'gta-…-vN'` literal in non-test `src/` and
fails unless it is in the list or in an explicit `DEVICE_ONLY` list. That test is the temporary guard until 4.2 exists.

### Epic 1: guard rails (planner)

- **1A Baseline.** Record in the PR: test count and time, `vite build` chunk sizes (main chunk in particular), cold
  load time from the perf overlay. Later epics compare against it.
- **1B Size budget ratchet.** `src/sizeBudget.test.ts`: every non-test file must be 600 lines or fewer unless it is in
  `SIZE_ALLOWLIST` with its current line count. A listed file may shrink (the test then asks for the number to be
  lowered) but not grow by more than 20 lines. Generated and content files (`fill.data.ts`, `pardonlin/talk/*`,
  `cutscene/scenes/**`, `quests/story/**`) go in an `EXEMPT` glob list. A second assertion caps the number of files
  directly in `src/` at today's count.
- **1C Wiring snapshot.** A test that reads `app.ts` as text and snapshots the ordered list of `.update(` call targets
  in `frameBody`. Epic 4 changes this file on purpose in each wave; the snapshot makes any accidental reorder visible
  in review.

### Epic 2: root folder moves (scripted)

Pure `git mv` plus import rewrites, done with a throwaway node script (run by the
planner, not committed), one commit per folder, each followed by `tsc --noEmit`. Tests move with their source. No
barrels: importers point at the real file.

| Target folder | Files moved from `src/` root |
|---|---|
| `vehicle/` | vehicles, vehicleBody, handling, simdrive, suspension, bodyRoll, driveGrips, driverHands, seats, seatCover, mount, mountBody, mountClipProbe, parking, waterlog, debris, boats, skim, swim, oddRides, euroRides, civilianMods, horns, undersides, npcChassis, collide |
| `traffic/` | traffic, trafficSim, trafficImpostors, trafficDirectors, trafficDirectorsView, errands, roundabouts, roundaboutIslands, boatTraffic, wake, route, pursuitRoute |
| `police/` | police, ambulance, bail, runOver |
| `npc/` | npcs, vibeNpcs, ambientGnomes, ambientRespawn, gnomes, ragdoll, animStride, bubbleClamp, encounters, critters (file; folder `critters/` stays) |
| `weapons/` | weapons, weaponWheel, aimHud, casings, gunHold, gunRig, gunSounds, gunMods, gunModStore, gunModKit, gunStore, gunShop, gunShopTheme, gunAchievements |
| `glaze/` (exists) | all 20 `glaze*.ts` |
| `map/` (exists) | mapIcons, mapPois, mapBuildings, mapSearch, mapLegend, mapPrefs, bigMapView, questMarkerPrefs |
| `terrain/` | terrain, terrainMesh, terrainPaint, textures, surfaces, regionBlend, regionThemes |
| `water/` | water, waterMesh, waterworks, waves, waveShader, waveOptions, boatWaves |
| `worldBuild/` | world, biomes, districts, settlements, scenery, landscaping, worldDetails, solidProps, solidClear, sites, propSpots, stageSets, stageClear, ramps, rampSkins, levels, brands (file) |
| `save/` | saveIO, saveHook, cloudSave, positionSave, viewPrefs, birdPrefs, ledger, economy, inventory, ownership, perks, perkEffects |
| `services/` | taxi, tessie, fleet, fleetRuntime, garages, vending, interactables, worldEvents, stunts, easterEggs, destructibles, hobbyIntros, introTour |
| `engine/` | camera, input, gamepad, keys, firstPerson, fx, audio, atmosphere, sunShadow, cull, quality, perf, perfOverlay, canvasMemory, crashReport, options, optionsRegistry, activityMode |
| stays at root | `main.ts`, `app.ts`, `config.ts`, `types.ts` (until Epics 3 and 4) |

The table covers about 160 of the 179 files. The implementer places the rest (for example `unmownGate`, `physicsAchievements`,
`wildAchievements`) by their imports.

Before moving, break the two cross-family imports the reviewers found: `police.ts` imports `gunHold.ts`;
`vehicles.ts` imports `glazeStore.ts` for `GLAZE_KINDS` and `isCraftKind` (move those two to `vehicle/kinds.ts`).
Update `README.md`, `AGENT_INDEX.md`, `docs/rendering.md` and any roadmap that is still live. Rename one of the two
`buildEstates`.

### Epic 3: shared kit, save registry, flags, config

Foundation (planner, types and small bodies):

- `src/core/math.ts`: re-export `clamp`, `lerp`, `mulberry32` from `@lawn/level`; add `clamp01`, `wrapAngle`,
  `angleDiff` (moved from `collide.ts`), `segDist`, `dist2`.
- `src/core/dom.ts`: `el(tag, cls?, text?)`, `injectStyle(id, css)` (idempotent, one `<style>` per id).
- `src/save/store.ts`: 4.2.
- `src/core/flags.ts`: `flag(name, { doc, kind: 'dev' | 'player' })` with one `URLSearchParams` parse; a generated
  table in the README lists every flag.

Issues (Haiku, parallel, cut by folder so no two touch a file):

- **3A-3F Kit adoption**, one issue per folder group: replace local `clamp`/`lerp`/`clamp01`/angle helpers and
  `mulberry32` copies with imports. **Rule: replace a local helper only if its body is identical to the shared one.**
  A local RNG with different constants, or a `clamp` with swapped argument order, stays and gets a one-line comment
  saying why. The layout golden and `gtaWasm.test.ts` must be unchanged.
- **3G-3K Store adoption**, one issue per folder group: turn each hand-rolled load/save pair into `defineStore`. The
  stored JSON shape must not change; each issue adds a round-trip test with a fixture of the old shape.
- **3L Cloud list.** Derive `GTA_SAVE_KEYS` from the registry; delete the temporary test from Epic 0; replace it with
  the literal-key guard in 4.2.
- **3M Flags adoption.** All 33 files read flags through `core/flags.ts`.
- **3N Config split.** `config.ts` (1,026 lines, 220 importers) splits along its own section headers into
  `config/world.ts`, `config/vehicles.ts`, `config/traffic.ts`, `config/guns.ts`, `config/police.ts`,
  `config/water.ts`, with `config.ts` kept as a re-export barrel for one release so the 220 importers move gradually.
  The 19 exports with a single importer (`PEDESTRIANS`, `RUNOVER_LINES`, `CRACK_LINES`, `CRITTERS`, `MULCH_CLUB`, ...)
  move next to that importer.
- **3O Types split.** `types.ts` (906 lines, 702 importers) the same way: `types/vehicle.ts`, `types/world.ts`,
  `types/hud.ts`, `types/input.ts`, `types/npc.ts`, barrel kept. Add `type Toast = Hud['toast']`.
- **3P Achievement glue.** One `AchievementSink` type in `core/`; the six root `*Achievements.ts` files move beside
  their features.

### Epic 4: `app.ts`

Four waves. `app.ts` has one owner per wave.

**Wave A: lift rules out, with explicit parameters (no context object yet).** Each becomes a pure or near-pure module
with a unit test, called from app.ts with the values it needs. Parallel, because each issue creates a new file and the
planner does the app.ts edits afterwards from the returned functions.

| New file | From `app.ts` | Notes |
|---|---|---|
| `app/rules/bullets.ts` | `hitTest` 1803-1894 | takes `{ npcs, vehicles, watch, critters, hunting, sky, ... }` targets |
| `app/rules/death.ts` | 1896-1947 | `crackedUp`, `wakeAtHospital`, hospital charge |
| `app/rules/nearMiss.ts` | 2728-2753 | owns `nearMissStreak` |
| `app/rules/fraud.ts`, `culvert.ts`, `steamVent.ts` | 2648-2704 | each owns its cooldown `let` |
| `app/rules/heatTalk.ts`, `trespass.ts` | 2480-2505 | |
| `app/rules/theft.ts` | `onYankedOut` 1538-1559 | |
| `app/vehicleEntry.ts` | 1501-1778 | `getIn`, `getOut`, `takeWheel`, mount stepping, rides |
| `app/firstPerson.ts` | 1949-1977 | |
| `app/inputHolds.ts` | the masks in 2173-2207 | exports `HOLD_MENU`, `HOLD_STILL`, `NO_GUN` and `applyHold` |
| `app/mapBlips.ts` | 2955-2990 | |
| `app/devStarts.ts` | 3046-3292 | loaded with `await import()` only when a dev flag is present |
| `app/debugApi.ts` | 3323-3380 | loaded only with `?debug` |

Expected result: app.ts at about 2,100 lines, most module-level `let`s gone.

**Wave B: `GameCtx` and boot.** Planner. `app/boot.ts` (renderer, scene, camera, quality, perf: 265-361) returns the
base of `GameCtx`. `JobsDeps` becomes `GameCtx` (alias kept). The 22 + 17 achievement closures become
`ctx.achievements`.

**Wave C: modules.** Foundation by the planner: `app/module.ts` (4.1), the registry, the contract test, and the frame
loop walking phases in registration order. Then one issue per activity group, each adding `<folder>/module.ts` (the
adapter) and nothing else. The planner then deletes the matching lines from app.ts in one commit per group and checks
the 1C snapshot. Order: the 14 `JobsDeps` activities first (they fit with the least change: jobs, tubing, winter,
skate, workplaces, golf, court, coast, campus, country, glen, societies, dewdrop, worldChanges), then shops and
economy (garages, gunStore, lockup, dealers, insurance, bag, pickups), then world life (vibeNpcs, easterEggs,
worldDetails, ambient gnomes, Pardonlin life, living, cityDressing), then hobbies (hunting, birding, fishing,
outskirts, raceTrack, streetRacing, mountainRoutes, dirtCountry).

**Wave D: construction groups and the frame.** `app/install/{world,shops,economy,online,activities,story}.ts`, each
`install(ctx): void` that constructs its subsystems and registers their modules. The six `let x | null` late bindings
become fields set on `ctx` by the installer that owns them, with a dev-only assertion if read before set.
`frameBody` splits into `app/frame/{input,move,simulate,hudState,render}.ts`. Target: `app.ts` under 200 lines:
boot, installers in order, start the loop.

Risks: ordering (covered by 1C and by keeping registration order), and the top-level awaits (keep the six await points
where they are; installers that need one are `async` and awaited in today's order).

### Epic 5: `hud.ts`

Foundation (planner): move the module-level half (lines 1-1215), which has no closure state, verbatim into

`hud/hudCss.ts` (37-241), `hud/faces.ts` (243-390), `hud/markers.ts` (432-599, 744-757), `hud/legendRows.ts`
(601-677), `hud/minimapLogic.ts` (684-725), `hud/hudText.ts` (727-742, 766-769), `hud/worldLayers.ts` (771-969),
`hud/paintWorld.ts` (971-1215).

The four `hud.*.test.ts` files re-point their imports. Then issues inside `createHud`:

- **5A `hud/toastQueue.ts`** (2219-2298): takes `last` and `loading()` as parameters.
- **5B `hud/minimap.ts`** (1413-1568): takes the background canvas holder and clock.
- **5C `hud/bigMap.ts`** (1573-2189 and 1815-1922): the entangled part. First step is to gather its 12 closure
  variables (`bigOpen`, `view`, `bigW`, `bigH`, `hiddenKinds`, `legendOn`, `ptrs`, ...) into one `BigMapState` object
  inside `createHud`, with no other change; second step moves the functions out, taking that object. Then split
  `bigMap.ts` into `bigMapTiles.ts`, `bigMapLegend.ts`, `bigMapInput.ts`, `bigMapDraw.ts`.
- **5D `hud/statusPanel.ts`**: the 179-line `set` (2359-2537) split by panel (status, flight, vehicle, objective,
  online), each `update(state, last)`.
- **5E** `createHud.ts` remains as DOM build plus composition, under 300 lines.
- **5F Narrow the dependency.** 28 files take a whole `Hud`; most use only `toast`. Change their deps to `Toast`
  (Epic 3O). Mechanical, parallel by folder.

`paintWorld` reads regional globals (`waterBodies()`, `trackSamples()`, `terrainFlat()`); leave that as is.

### Epic 6: world build

Gate for every issue: `layout.golden.test.ts` byte-identical, `gtaWasm.test.ts` green, `npm run zfight` clean. **Never
regenerate the golden in this epic.** If it changes, the issue is wrong.

Foundation (planner): `worldBuild/steps.ts` with `BuildCtx`, and `WORLD_STEPS` as the list of today's calls in today's
order, the generator reduced to a loop over it. `world.addSolids(owner, boxes)` replacing the app.ts pushes.

- **6A `worldBuild/prefabTools.ts`**: `localBox` + cache, `measure`, `instantiate`, `instanceParts`, `dropProp`; then
  the six other copies (biomes, scenery, settlements, landscaping, outskirts/build, flora/harvest) import it.
- **6B `worldBuild/geometry.ts`**: strip, bar, `addMerged` (7 copies), `groundPoly`, `scaleUvs`.
- **6C `worldBuild/roadGrid.ts`**: `world.ts` 95-123 and 896-1005.
- **6D `worldBuild/turfton/`**: the block loop (1008-1217) with one file per landmark (Thorne lobby and tower, Mulch
  Club, amphitheater, Patio Heights, greenhouse, culverts, City Hall, park). The shared PRNG is passed in and drawn in
  the same order, including the dry-run draws.
- **6E `worldBuild/lamps.ts`**: placement (1221-1331) and the knock-down runtime (1482-1563) as a `GameModule`.
- **6F `worldBuild/parked.ts`, `vending.ts`**.
- **6G `biomes/ctx.ts`**: the closure helpers (177-406) as `ScatterCtx`. Verbatim bodies, `this`-free object.
- **6H `biomes/setpieces/*.ts`**: 14 builders (586-969), one file each, plus the registry.
- **6I `biomes/{desert,forest,tundra,farmland,outerRing,bands,fence,props}.ts`**.
- **6J Post-build regions.** Homes, highways, mountain routes, outskirts, dirt country and city dressing become
  `BuildStep`s appended after `WORLD_STEPS` (still run from the app installer, in today's order), so there is one list
  of everything that adds colliders.

Not in this epic: moving hard-coded Turfton positions into level JSON. That is a data migration with its own risks;
record it as a later option.

### Epic 7: traffic, vehicles, police, NPCs

- **7A `traffic/paths.ts`**: the pure geometry (147-286), with tests moved from `traffic.test.ts`.
- **7B `traffic/driver.ts`**: `drive`, `blockerAhead`, `advance`, `coneErrand`, taking a `TrafficState` object.
- **7C `traffic/population.ts`**: `materialize`, `dematerialize`, `updateGhosts`, `pickKind`, `spotFor`.
- **7D `vehicle/` split of `vehicles.ts`**: `damage.ts` (34-235), `headlights.ts`, `create.ts`, `physics.ts`
  (`stepVehicle`, `stepPilotedPlane`, `stepOther`, `moveVehicle`), `meshSync.ts` (`syncVehicleMesh`), `collisions.ts`,
  `gimmicks.ts`. Physics files must not import three.js mesh builders; audio goes through a passed `play`.
- **7E `police/` split**: `infantry.ts` (`stepUnit`), `pursuit.ts` (`spawnPursuit`, `stepPursuits`), `roadblock.ts`,
  `heat.ts` (`tick`), `meshes.ts` (lightbar, cones, HOA ring).
- **7F `npc/` split**: `npcs.ts` `tick` into `states/{walk,flee,hostile,idle,ragdoll}.ts`.
- **7G `npc/pedBody.ts`**: the four behaviours duplicated between police and npcs (knock, ragdoll recovery, nudge,
  run-over fling) as shared functions over a small `PedBody` shape. Change-behaviour risk: compare the two versions
  line by line first and keep per-caller constants as parameters.
- **7H Vehicle traits.** Add boolean or enum traits to `VehicleSpec` for the most repeated kind tests (find them by
  counting the 526 comparisons by pattern: "is a boat", "is aircraft", "has doors", "two-wheeled") and replace the
  comparisons folder by folder. Long-running and optional; stop when the top five patterns are done.
- **7I Walkers.** Only after 7F: extract the wander step used by `pardonlin/life`, `country/estatesLife` and
  `golf/life` into `npc/wander.ts`. Lowest priority here; skip if the three have drifted apart.

### Epic 8: quests

- **8A Objective registry** (4.3): foundation by the planner in `quests/objectives/index.ts`, then one issue per
  runner file to export typed entries. Removes 19 casts; `NO_RIDE_KINDS` and `SHOOTOUT_KINDS` become fields;
  `questSim/checks.ts` becomes exhaustive.
- **8B `quests/runMachine.ts`**: start, step, finish, retry, abandon (597-717, 1064-1095) with a single `commit()`
  replacing the five `storeSaves; refreshPacing; notifySaveChanged` repeats. Unit-testable without three.js.
- **8C `quests/payout.ts`**: `payOut` (781-821) returns `{ acorns, debtPaid, bulletin }`; the caller applies it.
- **8D `quests/giverMarkers.ts`**: 519-557, 904-926, 975-984, 1133-1138.
- **8E `quests/markers3d.ts`**: one cone and one ring builder for the five copies.
- **8F `raceRun` split** into grid, lap tracking, AI field, results, each in `quests/race/`.
- **8G Decouple from questSim.** Move the `QuestPlan` type into `quests/types.ts` so story content stops importing
  from `questSim/`.

Optional, low value per line: `defineQuest()` / `giver()` helpers to shrink the 8-line giver entries in `defs.ts`.
Naming: give the four `kit.ts` files distinct names (`storyQuestKit`, `storyStageKit`, `storySceneKit`,
`sideSceneKit`).

### Epic 9: cutscenes

- **9A `scenes/looks.ts`**: `towards` (38 copies), `HOA_LOOK` (7), `FLOCK_LOOK`, guard looks.
- **9B `scenes/story/combineProps.ts`**: `combineProp`, `deckProps` out of m70; m70a and ch5 import it.
- **9C Rename by part**: `m64a-all-hats` to `m64-all-hats-p1p2`, `m64-all-hats` to `m64-all-hats-p3p4`, the same for
  m70, and the matching `quests/story/` and `quests/stages/story/` files. Scene ids do not change (they are in saves).
- **9D Director split**: `director/stage.ts`, `director/clock.ts` (pure), `director/overlay.ts`, `director/pose.ts`,
  `director/lights.ts`. The 30-field `Playing` bag stays as the shared state object.
- **9E Tables out**: `cueTracks.ts` from `cueAudio.ts` 80-235; runtime constants out of `script.ts`.
- **9F Delete dead code**: the four unused `direct.ts` helpers and their tests; decide on `exit-lab`, `gun-lab`,
  `intro-demo` (keep behind a dev flag or delete).
- **9G Lazy scene chunks.** `SCENES` becomes a map of id to act, and scene bodies load with `import()` per act the
  first time a scene of that act is requested (preloaded when its quest is offered). Needs the play path to accept a
  promise; `check.ts`, `pacing.ts` and questSim keep an eager all-scenes import for tests. Measure against the 1A
  baseline: do it only if the main chunk shrinks meaningfully. The same treatment applies to `quests/stages/story/`.

### Epic 10: UI kit adoption

After `core/dom.ts` exists. One issue per folder group, parallel:

- Replace the 13 local `el()` helpers.
- Replace the 46 `createElement('style')` sites with `injectStyle(id, css)`; CSS of more than about 40 lines moves to
  a sibling `*.css.ts` file.
- Replace `z-index` literals with `Z` from `ui/layers.ts`, adding named layers where the 26 values really differ.
- Add `ui/panel.ts` (frame, title, close button at 44 px, safe-area padding) and move the shop UIs that are
  near-copies onto it first: `fishing/shopUi`, `outskirts/shopUi`, `hunting/lodgeUi`, `craft/craftShop`, `dealers/ui`.
  The cleanup pass (issue 1E) already touched exactly these four files together, which is the sign they want one base.
- Finish `activityMode`: remove the four never-set keys or set them; have `GameModule.holdsInput` feed
  `activityHidesGun`.

### Epic 11: dev tooling and WASM

- **11A** `questSimInput` leaves the frame: registered as a `GameModule` only when `?questsim` is set.
- **11B** Trainer installs through the module `debug` hooks, not through direct imports from `birding/`, `fishing/`,
  `flora/`, `jobs/`, `skyTraffic/`.
- **11C** `src/audit/` (no production importer) moves under `src/testing/`.
- **11D WASM drift check**: `build-wasm.mjs` writes a hash of `assembly/kernel.ts` into `kernelBytes.ts`; a test
  recomputes it and fails if the source changed without a rebuild.
- **11E Cull parity test** for `updateCullWasm` against `cull.ts`.

## 6. What not to do

- Do not merge `m64`/`m64a` or `m70`/`m70a`. They are two halves, not two versions.
- Do not convert scenes or quests to JSON. They are already data, typed, with helper calls that JSON would lose.
- Do not sort, parallelise or "tidy" the world build order. Keep an explicit list.
- Do not replace a local RNG or math helper that is not identical to the shared one.
- Do not unify the NPC families in one go. Extract the shared body functions first (7G) and stop if it does not pay.
- Do not add barrels for the moved folders. They hide the dependency graph the moves are meant to expose.
- Do not combine a file move with an edit, or a refactor with a feature.

## 7. Open decisions for the owner

1. **Cloud save keys (3.3):** sync all but `gta-race-ghosts-v1`? Recommended: yes.
2. **Lazy scene loading (9G):** worth the async play path? Recommended: measure first in 1A, decide then.
3. **Folder names in Epic 2:** the table is a proposal; the names matter less than doing it in one quiet window.
4. **Size budget (1B):** 600 lines as the ceiling for new files? Recommended: yes, with the exemptions listed.

## 8. Checked and not checked

Checked by the planner against the code: file and line counts, the app.ts section map and frame block, the input-hold
chain, the blips list, the helper clone counts in 3.4, the ten missing save keys, the 19 objective casts, the absence
of a wasm build step in `build` and `test`, the identical `mulberry32` in `world.ts` and `@lawn/level`.

Taken from the reviewers and not re-verified line by line: section maps inside `hud.ts`, `world.ts`, `biomes.ts`,
`traffic.ts`, `police.ts`, `npcs.ts`, `quests.ts` and `director.ts`; the per-activity table behind 3.2; the count of
kind comparisons; the cutscene duplication counts; the dead-code list in 3.9; the four extra save keys in 3.3.
An implementer should re-read the ranges before cutting.

Not done: no build, test or bundle measurement was run for this review (1A does that), and nothing was tried in a
browser.
