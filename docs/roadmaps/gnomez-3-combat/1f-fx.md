Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
Combat effects for GnomeZ 3: a weapon trail ribbon, impact bursts per FxKind, a finisher shockwave ring on the ground, camera shake and hitstop.

## Read first
- `games/gnomez-3/src/view/combatFx.ts`: the stub you replace (keep the `CombatFx` interface and `createCombatFx` exactly).
- `games/gnomez-3/src/combat/types.ts`: `FxKind` = 'none' | 'slash' | 'thump' | 'spark' | 'shockwave' | 'sour-flare'.
- `packages/depth/src/layers.ts`: `flatLayer(material, LAYER.<name>)` and `LAYER` (import from '@lawn/depth'). Repo rule: anything laid flat on the ground takes a draw layer, not just a small lift (z-fighting).

## Change
- `games/gnomez-3/src/view/combatFx.ts` — `createCombatFx(scene)`:
  - **trail(x,y,z,color)**: append the point to the current ribbon (max 24 points, newest first). Draw a ribbon: a `THREE.Mesh` with a dynamic `BufferGeometry` (preallocated position attribute for 2*24 vertices, index for the strip), `MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide, vertexColors or color })`, width 0.12 m, built between each point and the same point lifted 0.12 m along +y, alpha fading along its length (use a vertex alpha via `color` attribute + per-vertex opacity is not supported in MeshBasicMaterial, so instead fade by shrinking width toward the tail). `endTrail()` stops appending; the ribbon then fades out over 0.15 s (material opacity) and is hidden. Reuse one ribbon mesh; do not allocate per frame.
  - **impact(x,y,z,kind,heavy)**: a burst at the point. Pool of up to 64 small particles (one shared `THREE.InstancedMesh` of a small box or octahedron, `MeshBasicMaterial`), each with velocity, life 0.25-0.45 s and gravity 9 m/s^2; hide dead ones by scaling their matrix to 0. Per kind: slash 6 pale-yellow sparks flying sideways; thump 8 brown-dust puffs (slower, larger); spark 10 bright orange fast sparks; shockwave = thump plus a ground ring; sour-flare 12 pale green (0xd8f5b8) motes rising plus a green ground ring; none nothing. heavy doubles the count and adds 40% speed.
  - **Ground ring** (shockwave, sour-flare): a `THREE.RingGeometry(0.9, 1, 40)` rotated flat (-PI/2 on x), at y + 0.02, material `flatLayer(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), LAYER.marking)`; expands from scale 0.3 to 3.2 over 0.35 s while fading. Pool 4 rings.
  - **Shake**: heavy impacts add trauma 0.6, normal 0.2, `hurt(amount)` adds amount; trauma decays 2.5/s, clamped 0..1. `shake()` returns an offset of `0.12 * trauma^2` metres in x/y/z driven by three sines of different frequencies (about 37, 43, 51 Hz) of an internal time, so it is smooth and deterministic.
  - **Hitstop**: heavy impacts set a hitstop of 0.08 s (impact does not know hitStopS; the caller may call impact once per hit — take the max, do not add). `timeScale()` returns 0.05 while hitstop > 0, else 1. `update(dt)` counts hitstop down in REAL dt.
  - `update(dt)`: advance particles, rings, trail fade, trauma, hitstop. `dispose()`: remove meshes from the scene, dispose geometries and materials.
  - No allocation per frame in update (reuse vectors/matrices).
- `games/gnomez-3/src/view/combatFx.test.ts` (new, vitest; three.js works in node): with a `new THREE.Scene()`: impact heavy -> timeScale() 0.05 and returns to 1 after update(0.1); shake magnitude > 0 after a heavy impact and ~0 after 2 s of updates; a shockwave adds a visible ring that is hidden after 0.5 s; trail + endTrail does not throw and the ribbon hides after 0.3 s; dispose removes every child it added.

## Contract
The stub's `CombatFx` interface and `createCombatFx(scene: THREE.Scene): CombatFx`, unchanged.

## Done when
- `cd games/gnomez-3 && npx vitest run src/view/combatFx.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
Every other file. Do not touch the camera module; the game adds `shake()` to the camera itself.
