Epic: 1 Trailer
Depends on: none
Port: 5221

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue.

## Goal
`games/gnome-cinema/src/fx.ts` implements the `Fx` interface: explosions, muzzle flashes, sparks, smoke puffs and
speed lines that the shots call. Today it is a stub whose methods do nothing.

## Read first
- `games/gnome-cinema/src/config.ts`: the `Fx` interface (verbatim in _common.md).
- `games/gnome-cinema/src/fx.ts`: the stub.
- `games/gnome-cinema/src/director.ts`: calls `fx.update(dt)` every frame and `fx.clear()` on every cut (the old scene is
  then thrown away).

## Change
- `games/gnome-cinema/src/fx.ts`: keep `export function createFx(): Fx`. Implement with plain three.js:
  - A pool-free list of live particles `{ obj: THREE.Object3D; scene; vel: Vector3; life; maxLife; spin?; grow?; fade? }`.
    `update(dt)` moves, ages, scales and fades them and removes dead ones from their scene. `clear()` removes all
    (call `obj.removeFromParent()`), and disposes geometries/materials it created per particle (share a few geometries
    module-level: a low-poly IcosahedronGeometry(1, 1) for puffs, a BoxGeometry for debris; materials per particle
    because opacity fades per particle).
  - `explosion(scene, at, size)`: a white-yellow core sphere (MeshBasicMaterial, `toneMapped: false`, additive
    blending) that swells to ~1.2*size and fades in 0.35 s; 10-16 orange `MeshBasicMaterial` fire puffs flung outward
    that turn dark grey (lerp colour) and rise as smoke over ~2.5 s, growing to ~size; 8-12 dark debris boxes thrown
    out with gravity (-9.8) and spin; one `THREE.PointLight(0xffa040, intensity ~ 40*size, distance ~ 12*size)` that
    fades over 0.6 s. Must read clearly from 5 m and from 60 m (size 1 to 6).
  - `muzzle(scene, from, dir)`: a bright yellow star (two crossed thin additive planes or a small sphere) at `from`
    living 0.06-0.08 s, plus a tracer: a thin stretched box 1.5 long along `dir`, flying at 120 m/s for 0.15 s.
    Orient with `quaternion.setFromUnitVectors(new Vector3(0,0,1), dir)`.
  - `sparks(scene, at, count = 12)`: tiny yellow additive boxes with random outward velocity 4-9 m/s, gravity, 0.35 s.
  - `puff(scene, at, size)`: 3-5 light grey translucent spheres that grow to ~size and fade over 1.2 s, drifting up.
  - `speedLines(scene, camera, seconds)`: for `seconds`, keep ~40 thin white translucent streaks (boxes 0.02 x 0.02 x 3)
    placed in a cylinder of radius 2-6 around the camera's forward axis, 10-40 m ahead, moving toward and past the
    camera fast (60 m/s along the camera's view direction, re-spawned ahead when behind). Read the camera's world
    position and direction every update (`camera.getWorldDirection`). They should not hide the subject in the centre:
    nothing closer than radius 2 from the axis.
  Keep everything lightweight (no shadows, no textures).

## Contract
`export function createFx(): Fx` with `Fx` exactly as in `src/config.ts`. Do not change config.ts.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- `games/gnome-cinema/src/fx.test.ts` (new, vitest; three.js objects work in node without a DOM): create a Scene,
  call each method once (for speedLines pass `new THREE.PerspectiveCamera()`), expect `scene.children.length > 0`;
  call `update(0.1)` 40 times (4 s, longer than speedLines' 1 s you pass) and expect the scene to be empty (lights
  included); and expect `clear()` right after an `explosion` to empty the scene.
  Run: `cd games/gnome-cinema && npx vitest run src/fx.test.ts`.
- Optional by eye once the shots land: `?shot=sky-explode` on port 5221 (see _common.md).

## Out of scope
Every other file in games/gnome-cinema (shots, overlay, score, lobby are other workers' files).
