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
`games/hedge-protocol/src/view/actors.ts` draws everything that moves in a stage: the player's gnome, Neatline
troopers, security cameras, their vision cones, '?' / '!' marks, stun stars, pebbles in flight and noise rings.

## Read first
- `games/hedge-protocol/src/types.ts`: `World`, `Player`, `Pose`, `Guard`, `GuardMode`, `Pebble`, `Noise`.
- `games/hedge-protocol/src/config.ts`: `GUARD.viewRange`, `GUARD.viewHalfAngle`, `SECURITY_CAM`, `PLAYER.throwTime`.
- `games/hedge-protocol/src/cast.ts`: `TROOPER_LOOK`.
- `packages/gnome/src/types.ts` lines 120-180: `GnomeLook`, `PlayerState`, `GnomeModel` (`object`, `rig`, `arms`, `legs`, `hat`, `update(p, dt)`).
- `packages/gnome/src/gear.ts`: `buildGear(slot, prefabId)` (place a head item on `model.rig`, a hand item on `model.arms.right`).
- `packages/depth/src/layers.ts`: `LAYER`, `flatLayer`.
- `games/hedge-protocol/src/view/actors.ts`: the stub (keep signatures).

## Change
`games/hedge-protocol/src/view/actors.ts`, `createActors(scene, world, playerLook)`:
- Player: `createGnomeModel(playerLook)` from '@lawn/gnome'. Each `update`, feed `model.update(state, dt)` with a
  reused `PlayerState` { position (x, 0, z), velocity (vx, 0, vz), facing, grounded: true, jumpsUsed: 0 }.
  Poses: 'crawl' — tilt `model.rig.rotation.x` to ~1.25 (lying forward) and lower it so the body is near the ground;
  smooth in/out over 0.15 s. 'ornament' — do NOT call `model.update` (freeze), set a statue pose: left arm raised
  waving (arms.left.rotation.x ≈ -2.6), right arm down, and give the model a faint pale tint pulse? No: keep colours;
  instead show a small "still" icon is not needed — just the pose. Hurt flash: while `player.invuln > 0` blink the model
  (visible toggles every 0.08 s). Dead: `model.setDead(true)`.
- Troopers (kind 'guard'): `createGnomeModel(TROOPER_LOOK, { overrideEquipment: ['head', 'hand'] })`, hide `model.hat`
  if present, add `buildGear('head', 'hp-turf-helmet')` to `model.rig` and `buildGear('hand', 'acorn-rifle')` to
  `model.arms.right` (another worker adds 'hp-turf-helmet' now: wrap in try/catch and fall back to a dark green
  half-sphere helmet mesh at head height if it throws). Drive with `model.update` using the guard's position delta as velocity.
  'stunned': lie down (rig.rotation.z ≈ 1.4, lowered) with 3 small yellow stars circling above the head.
- Security cameras (kind 'camera'): `buildPrefab('hp-security-cam')` (another worker adds it; same try/catch fallback:
  a dark box with a lens cylinder) on a short wall bracket at y ≈ 1.6, rotated to `guard.facing`.
- Vision cones: for each guard a flat fan mesh (triangle fan, 16 segments) at y = 0.04 with radius = view range and
  half-angle = view half-angle (from `GUARD` / `SECURITY_CAM`; in 'chase' mode hide it), material
  `MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false })` put on `flatLayer(mat, LAYER.marker)`.
  Colour: patrol/search/investigate pale yellow 0xfff2a0, suspicious orange 0xffa040, `seesPlayer` brighter (opacity
  0.35), chase red 0xff3030, stunned hidden. Rotate to `guard.facing` (yaw 0 = +z). Clip the cone against walls cheaply:
  per segment, shorten the ray to the first sight-blocking cell (`lineOfSight` from `src/sim/grid.ts` while stepping
  out in 0.25 steps) and rebuild the fan's positions each frame (reuse one BufferGeometry per guard).
- Marks: a sprite above each guard's head (canvas texture with a bold '?' in orange, or '!' in red): '?' while
  'suspicious' or 'investigate'; '!' for 1.2 s when the guard enters 'chase' (pop-in scale animation), then hidden.
- Pebbles: a small grey sphere per `world.pebbles` entry, at lerp(x0→tx, z0→tz) by t/dur with an arc
  y = 0.4 + 1.6 * 4 * s * (1 - s). Pool the meshes.
- Noises: an expanding ring on `LAYER.marker` (RingGeometry), radius 0.2 → 1.2 over its 1 s life, fading out. Pool them.
- `setVisible(v)` toggles the whole group. `dispose()` removes and disposes geometries/materials you created
  (not prefab meshes). Guards are created once from `world.guards` at construction.
- Shadows: models `castShadow`.

## Contract
`interface ActorsView { group: THREE.Group; update(world: World, dt: number): void; setVisible(visible: boolean): void; dispose(): void }`,
`createActors(scene: THREE.Scene, world: World, playerLook: GnomeLook): ActorsView`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/view/stageView.ts`, `src/view/bossView.ts`, `src/sim/*`, `packages/*` (the hp-* prefabs are another worker's).
