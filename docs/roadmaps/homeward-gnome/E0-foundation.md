# E0 Foundation

Goal: `games/homeward-gnome` exists, builds, and runs a gnome standing in an empty world, with every shared type,
constant, event and module signature in place, so every E1 worker owns exactly one area and codes against the same
shapes.

Done when: `npm run build -w games/homeward-gnome` passes, `npm run lore` passes, `npm test -w packages/prefabs` passes,
`bash tools/smoke.sh "http://localhost:5212/?nosave" hg-root` passes with the dev server up.

Order: E0.1, then E0.2, then E0.3 and E0.4 in parallel, then E0.5. This is the one queue in the plan: the scaffold must
exist before files go in, and the stubs import the types. Almost all of it is copying verbatim blocks out of
`contracts.md`, so the planner may do E0 itself instead of launching workers (the decompose skill's preference for
verbatim foundations); the issues are written so a worker can do it either way.

Every issue: read `docs/roadmaps/homeward-gnome/_env.md` first.

## E0.1 Scaffold and registrations

~~~~text
Epic: E0 Foundation · Issue E0.1: scaffold and registrations
Depends on: none
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. You are the only worker running; you may run npm install once at the
end (step 9).

## Goal
A new three.js game folder games/homeward-gnome, copied from games/giant-pup and emptied, with its dependencies, port
5212, a placeholder main.ts, and its rows in the repo's indexes (AGENT_INDEX, lore settings, party backlog), plus seven
empty prefab catalog files registered in @lawn/prefabs.

## Read first
- games/giant-pup/package.json, vite.config.ts, tsconfig.json, index.html (the copy source)
- AGENT_INDEX.md lines 32-45 (the games table) and the giant-pup row
- docs/lore/settings.md line 10 (the `the-yard` row)
- packages/party/README.md "## Backlog" table
- packages/prefabs/src/catalog/index.ts (imports at the top, the CATALOG array at the bottom)

## Change
1. From the repo root: `npm run new -- homeward-gnome --from giant-pup`.
2. Delete every file in games/homeward-gnome/src/ and games/homeward-gnome/thumbnail.jpg. Keep public/favicon.svg.
3. games/homeward-gnome/src/main.ts: one line `console.info('Homeward Gnome: foundation');` (E0.5 replaces it).
4. package.json: description "Carry parcels across the rain-washed Far Beds on a gnome's back: balance the load, read the
   ground, build what the route needs."; scripts add `"test": "vitest run"`; dependencies exactly:
   `@lawn/achievements, @lawn/cloudsave, @lawn/depth, @lawn/gamepad, @lawn/gnome, @lawn/level, @lawn/oakcount,
   @lawn/prefabs, @lawn/procedural` (all `"*"`) and `"three": "0.187.0"`; devDependencies add `"vitest": "5.1.0"`
   (keep @types/three, typescript, vite as they are).
5. vite.config.ts: port 5212. tsconfig.json: add `"resolveJsonModule": true` to compilerOptions.
6. index.html: `<title>Homeward Gnome</title>`; background `#8fb8a0`. Keep the `#game` canvas and the `#ui` div and
   their styles exactly.
7. README.md (replace): title "Homeward Gnome", one paragraph pitch (copy the first paragraph of
   docs/design/homeward-gnome/README.md), "Run: `npm run dev -w games/homeward-gnome` (port 5212)", "Design:
   docs/design/homeward-gnome/", "Plan: docs/roadmaps/homeward-gnome.md". CREDITS.md (replace): "No external assets.
   Everything is built from @lawn/prefabs or generated in code; sounds are synthesised with WebAudio."
8. Registrations:
   - AGENT_INDEX.md games table: a row after `giant-pup`:
     (one line, copy as is)
     | `homeward-gnome` | Homeward Gnome | three | 5212 | no (designed: async shared pieces, see docs/design/homeward-gnome/README.md) | | Strand-style carrier game in the Yard's Far Beds: load a hod, keep your balance across wet lawn, creek and rockery, build planks, bridges, ropes and zip lines that stay in the world. Contracts `docs/roadmaps/homeward-gnome/contracts.md`; pure rules `src/rules/`, walk layer `src/walk/`, dev params `?loc= ?job= ?rain=1 ?god ?nosave ?touch` |
   - docs/lore/settings.md line 10: append `, homeward-gnome` to the `the-yard` games list.
   - packages/party/README.md Backlog: add the row
     `| parcel-dash | homeward-gnome | 45 s: four carriers with the same lopsided stack race across a short wet lawn to a gnome on the far side; the stick steers, slowing down steadies you, a fall drops you back at the last waypost (built from rules/load, rules/balance, rules/move) | later |`
   - Seven empty prefab catalog files in packages/prefabs/src/catalog/, each exactly
     `import type { PrefabDef } from '../types';` + a blank line + `export const <NAME>: PrefabDef[] = [];`:
     `homeward-gnome-gear.ts` (HOMEWARD_GEAR), `homeward-gnome-pieces-a.ts` (HOMEWARD_PIECES_A),
     `homeward-gnome-pieces-b.ts` (HOMEWARD_PIECES_B), `homeward-gnome-scenery-a.ts` (HOMEWARD_SCENERY_A),
     `homeward-gnome-scenery-b.ts` (HOMEWARD_SCENERY_B), `homeward-gnome-rewards.ts` (HOMEWARD_REWARDS),
     `homeward-gnome-rewards-neck.ts` (HOMEWARD_REWARDS_NECK). Import all seven in catalog/index.ts (after the last
     import) and add one line to the CATALOG array before its closing `];`:
     `  ...HOMEWARD_GEAR, ...HOMEWARD_PIECES_A, ...HOMEWARD_PIECES_B, ...HOMEWARD_SCENERY_A, ...HOMEWARD_SCENERY_B, ...HOMEWARD_REWARDS, ...HOMEWARD_REWARDS_NECK,`
9. `npm install` from the repo root (links the new workspace).

## Done when
- `npm run build -w games/homeward-gnome` passes.
- `npm run lore` passes. `npm test -w packages/prefabs` passes.
- `git status` shows only games/homeward-gnome/, AGENT_INDEX.md, docs/lore/settings.md, packages/party/README.md,
  packages/prefabs/src/catalog/ (8 files) and package-lock.json.

## Out of scope
Any game code beyond the one-line main.ts. Any other game.
~~~~

## E0.2 Contract files

~~~~text
Epic: E0 Foundation · Issue E0.2: contract files
Depends on: E0.1
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. You are the only worker running.

## Goal
The five shared contract files exist exactly as decided in contracts.md.

## Read first
- docs/roadmaps/homeward-gnome/contracts.md §2, §3, §4, §5 (the `locations.ts` and `rng.ts` blocks)

## Change (create, copying each verbatim block exactly; do not "improve" anything)
- games/homeward-gnome/src/types.ts: contracts §2.
- games/homeward-gnome/src/config.ts: contracts §3.
- games/homeward-gnome/src/events.ts: contracts §4.
- games/homeward-gnome/src/world/locations.ts: contracts §5 "src/world/locations.ts".
- games/homeward-gnome/src/rules/rng.ts: contracts §5 "src/rules/rng.ts".
- games/homeward-gnome/src/contracts.test.ts (new, small): imports config and types and checks: every JOBS entry's
  giverAt and receiverAt is a key of PLACES; every ITEMS prefab is a non-empty string; PIECES has all 10 PIECE_KINDS;
  HOD_SLOTS has all 6 HOD_SLOT_IDS; `createBus()` delivers an emitted 'rested' payload to a listener and stops after
  the unsubscribe function is called; `nextRandom({ rng: 1 })` is in [0, 1) and the same seed gives the same value.

## Done when
- `npx tsc --noEmit -p games/homeward-gnome` passes.
- `cd games/homeward-gnome && npx vitest run src/contracts.test.ts` passes.

## Out of scope
Every other file.
~~~~

## E0.3 Rules and world stubs, stepWorld, data skeletons

~~~~text
Epic: E0 Foundation · Issue E0.3: rule and world stubs, stepWorld, data skeletons
Depends on: E0.2
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. One other worker (E0.4) is creating files under src/walk, src/view,
src/ui, src/audio, src/fx and src/settings.ts, src/dev.ts, src/achievements.ts, src/cloud.ts, src/data/lines.ts at the
same time. Do not create or edit those.

## Goal
Every pure module under src/rules and src/world exists with its final exported signature and a trivial body, the
verbatim stepWorld, createTerrain, the two data JSON skeletons, and real newWorld/newSim, so the whole simulation
type-checks and runs (doing nothing yet).

## Read first
- docs/roadmaps/homeward-gnome/contracts.md §5 (level JSON, paint JSON, world/index.ts), §6 (every signature with its
  stub body in the trailing comment, plus the real newWorld/newSim block), §7 (stepWorld)
- games/homeward-gnome/src/types.ts, src/config.ts, src/events.ts

## Change (create)
- src/data/far-beds-1.level.json and src/data/far-beds-1.paint.json: verbatim from contracts §5.
- src/world/index.ts: verbatim from contracts §5.
- src/world/terrain.ts, src/world/ground.ts, src/world/water.ts: the §6 signatures with the stub bodies.
- src/rules/load.ts, balance.ts, stamina.ts, surface.ts, wet.ts, move.ts, fall.ts, weather.ts, place.ts,
  placeLines.ts, build.ts, pieces.ts, climb.ts, jobs.ts, economy.ts, interact.ts, npcs.ts, save.ts, story.ts, seed.ts:
  one file each with exactly the §6 exports for that file (interfaces included: MoveResult in move.ts, Disturb in
  balance.ts, EnvChange in weather.ts, PlaceQuery and PlaceResult in place.ts, Heights in terrain.ts). Each function
  body is the stub given in its trailing comment; where the comment says "real in stub", write the real one-liner
  (emptyHod: all six slots null; emptyWetness: `new Array(WET_W * WET_D).fill(0)`). Prefix unused parameters with `_`.
  Every stub file starts with a one-line comment: `// <what it does>. Stub until <issue id> (docs/roadmaps/homeward-gnome/E1-areas.md).`
  using the owner ids from §6 (W1, W2, W3, R1..R19, E2.1).
- In src/rules/save.ts write newWorld and newSim for real, verbatim from §6 (they import emptyWetness from ./wet,
  emptyHod from ./load, initEnv from ./weather, initNpcs from ./npcs, SPAWN from ../world/locations, DAY_LEN from ../config).
- src/rules/world.ts: verbatim from contracts §7.
- src/rules/world.test.ts: build a flat stub Terrain object literal (heightAt 0, normalAt [0,1,0], slopeAt [0,0],
  slopeDeg 0, groundAt 0, coverAt 0, pitAt false, waterAt depth 0, zoneAt 'soaks', bounds of MAP), `newSim(newWorld(1),
  terrain, { id: 't', name: 'T' })`, a zero InputState, `createBus()`; call stepWorld 600 times with dt 1/60 and check
  sim.t is 10 within 1e-6, nothing throws, and saveWorld(sim) parses as JSON with v === 1.

## Contract
contracts §6 and §7, exactly. Other workers in E1 will replace each stub body and must find these exact names.

## Done when
- `npx tsc --noEmit -p games/homeward-gnome` shows no errors in src/rules, src/world or src/data (errors in files
  E0.4 is creating may appear; ignore them).
- `cd games/homeward-gnome && npx vitest run src/rules/world.test.ts src/contracts.test.ts` passes.

## Out of scope
src/walk, src/view, src/ui, src/audio, src/fx, src/main.ts, src/ctx.ts, src/input.ts.
~~~~

## E0.4 Walk, view, UI, audio and app stubs

~~~~text
Epic: E0 Foundation · Issue E0.4: walk, view, UI, audio and app stubs
Depends on: E0.2
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. One other worker (E0.3) is creating src/rules/*, src/world/* (except
locations.ts) and src/data/*.json at the same time. Do not create or edit those.

## Goal
Every non-rule module exists with its final exported signature: the verbatim walk layer, view/UI/audio contracts,
pick.ts, pieces.ts, settings.ts, and stubs for everything else, so the app can be wired in E0.5.

## Read first
- docs/roadmaps/homeward-gnome/contracts.md §8 (walk), §9 (view), §10 (UI and lines.ts), §11 (audio, fx), §12
  (settings.ts verbatim, dev.ts, achievements.ts and cloud.ts stubs)
- packages/procedural/README.md (Contract)
- packages/gnome/src/types.ts lines 120-180 (GnomeLook, GnomeModel, PlayerState)

## Change (create)
- Verbatim: src/walk/layer.ts (§8), src/view/types.ts, src/view/pick.ts, src/view/pieces.ts (§9), src/ui/types.ts (§10),
  src/audio/context.ts (§11), src/settings.ts (§12).
- src/walk/signals.ts: the WalkSignals interface verbatim from §8, and `toSignals(sim, t)` returning every field with a
  zero value (arrays of zeros of the right length; stamina 1; pos = sim.carrier.pos; facing = sim.carrier.facing;
  mode = MODE_CODE[sim.carrier.mode]).
- src/walk/gait.ts, upper.ts, armClear.ts, special.ts: the §8 signatures with their stub bodies (GaitOut and UpperOut
  interfaces exported from gait.ts and upper.ts).
- src/view/sky.ts, ground.ts, grass.ts, water.ts, props.ts, ghost.ts, cargo.ts, npcs.ts: the §9 table exports
  returning `{ update() {} }`.
- src/view/pieceMeshes.ts: `buildFixedPiece` returns `new THREE.Group()`, `setFixedWear` does nothing.
  src/view/pieceLines.ts: `buildLinePiece` returns `new THREE.Group()`, `updateLinePiece` does nothing.
- src/view/carrier.ts: `createCarrierView(v)`: `const model = createGnomeModel(getMyGnome()?.look ?? CARRIER_LOOK)`,
  add `model.object` to v.scene, `hands = new THREE.Object3D()` added to model.rig at (0, 0.45, 0.25),
  `walk = createCarryWalk()`, hod null; update(dt) calls `model.update({ position: new THREE.Vector3(...sim.carrier.pos),
  velocity: new THREE.Vector3(), facing: sim.carrier.facing, grounded: true, jumpsUsed: 0 }, dt)`. Return
  `{ root: model.object, model, hod: null, hands, walk, update }`. Also export the stub
  `applyCarryPose(model: GnomeModel, pose: Pose<Part>): void {}` (Pose from '@lawn/procedural', Part from '../walk/layer').
- src/view/camera.ts: `createCamera(v, cv, cam)`: each update places v.camera 5 m behind and 2.2 m above the carrier
  (behind = opposite of facing: `pos - (sin f, 0, cos f) * 5`) and looks at the carrier + (0, 0.8, 0); `yaw()` returns
  `sim.carrier.facing`. Zero cam.dx/dy/zoom each update.
- src/ui/hud.ts, touch.ts, pack.ts, build.ts, map.ts, jobs.ts, dialog.ts, pause.ts: the §10 table exports returning
  `{ update() {} }`, except hud.ts, which appends `<div id="hg-hud"></div>` to u.root (so the smoke marker exists).
- src/data/lines.ts: `export const LINES: Record<string, { who: GnomeId; text: string }[]> = {};` and
  `export function lineFor(key: string, n: number) { const l = LINES[key]; return l && l.length ? l[n % l.length] : null; }`.
- src/audio/sfx.ts, ambience.ts, music.ts; src/fx/footprints.ts, splashes.ts, rain.ts: the §11 table exports, stubs.
- src/dev.ts: DevFlags and `parseDevFlags(search)` (URLSearchParams: `loc` only if one of the three LocationIds, `job`
  only if d1..d5, numbers via Number() else null, booleans by presence: `rain` = value '1', `god`, `nosave`, `touch`;
  `quality` 0/1/2 else null, `pieces` and `hod` by presence) and `applyDevFlags(sim, t, f)` doing loc, day, clock,
  rain and god exactly as §12 says (leave a `// job: E2.4` comment for job), plus:
  - `pieces`: push 10 pieces (one per PIECE_KINDS entry, in that order) into sim.world.pieces, the i-th anchored at
    x = -100 + 5 * i, z = 60, y = t.heightAt(x, z); span kinds get b = a + (2, 0, 0) (stones: b = a + (3, 0, 0); ladder
    and rope: a = top at y + 1.5, b = foot = (x + 0.6, y, z); zip: b = (x + 20, y, z), a.y = y + 3; ropeBridge:
    b = a + (6, 0, 0)); rot 0, msg 3 for the waypost, variant 'flags' for the path, wear = PIECES[kind].wear except the
    plank (wear 10, so it shows "worn") and the ladder (wear 0, "broken"); builtDay 1; by `{ id: 'dev', name: 'Dev Carrier' }`;
    origin 'shared' for even i, 'mine' for odd i; tips 0; ids `dev-<kind>`.
  - `hod`: set sim.carrier.hod slots directly (no autoPack): low `{ kind: 'seedSack', count: 3, condition: 1, soak: 0 }`,
    mid plank x2, high letter x1, hookL rope x1, others null.
- src/achievements.ts and src/cloud.ts: the §12 stubs.
- Every stub file starts with `// <what it does>. Stub until <issue id> (docs/roadmaps/homeward-gnome/E1-areas.md).`
  (owners: §8 A1-A4, §9 V1-V12, §10 U1-U9 and L3, §11 S1-S3 and F1-F3, §12 E2.2/E2.3).

## Contract
contracts §8-§12 exactly: E1 workers replace each stub body and keep these names and signatures.

## Done when
- `npx tsc --noEmit -p games/homeward-gnome` shows no errors in the files you created (errors in src/rules or
  src/world while E0.3 is mid-edit: ignore).

## Out of scope
src/rules/*, src/world/* (except reading locations.ts), src/data/*.json, src/main.ts, src/ctx.ts, src/input.ts.
~~~~

## E0.5 Main loop, context and basic input

~~~~text
Epic: E0 Foundation · Issue E0.5: main loop, context and basic keyboard input
Depends on: E0.3, E0.4
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. You are the only worker running; port 5212 is yours.

## Goal
The game boots: the player's gnome stands in the (still empty) world, the fixed-step loop runs stepWorld, every view,
UI and audio system is created and updated, panels pause the sim, and WASD/QE/Shift/Space/F/G work.

## Read first
- docs/roadmaps/homeward-gnome/contracts.md §12 (ctx, input, main.ts steps 1-15, keyboard map)
- games/homeward-gnome/src/view/types.ts, src/ui/types.ts, src/rules/world.ts, src/world/index.ts, src/dev.ts
- packages/oakcount/README.md (loadOakcount, getAcorns, spendAcorns, earnAcorns)

## Change
- src/ctx.ts: the Ctx interface from §12 (types only).
- src/input.ts: `createInput(c: InputCtx)` (InputCtx exported from this file as in §12). Basic version: keydown/keyup
  listeners on window tracking codes; `read(dt)` returns an InputState where move = WASD/arrows rotated by the camera
  yaw (`c.rig.yaw()`: forward is (sin yaw, cos yaw), right is (-cos yaw, sin yaw)), normalised to length <= 1; lean =
  (E ? 1 : 0) - (Q ? 1 : 0); brace = Shift; hurry = Space; interact += 1 on each F keydown (not on repeat); setDown += 1
  on G; eat += 1 on C; build all zero/null. Merge c.touch when c.touch.active (touch move/lean/brace/hurry override when
  non-zero; interact/setDown are summed with the keyboard counters). Ignore keys while c.panels.current() is not null,
  except Escape, which closes the panel. preventDefault on Tab and Space.
- src/main.ts: replace the placeholder with the 15 steps of contracts §12, in that order, importing every create*
  function from its module. The panel manager and the UiActions object live in main.ts. JSON imports:
  `import levelJson from './data/far-beds-1.level.json'` cast to `FarBedsLevel`, and the paint file cast to `PaintDoc`.

## Done when
- `npm run build -w games/homeward-gnome` passes and `npm test -w games/homeward-gnome` passes.
- With `npm run dev -w games/homeward-gnome` running: `bash tools/smoke.sh "http://localhost:5212/?nosave" hg-root hg-hud`
  passes (no console errors).
- The phone screenshot recipe in _env.md (port 5212) shows the gnome (it may be dark: lights come in E1 V1).
- In the browser console, `__hg.sim.t` grows over time.

## Out of scope
Every other file. Gamepad, mouse and build input come in E1 U3.
~~~~
