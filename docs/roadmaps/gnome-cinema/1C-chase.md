Epic: 1 Trailer
Depends on: none
Port: 5223

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue (shot contract, set helpers, prefabs,
gnome posing, how to snap screenshots). `fx.ts` is a stub while you work (draws nothing) and another worker is filling
it in: call the Fx methods anyway, exactly per the contract.

## Goal
`games/gnome-cinema/src/shots/chase.ts` provides act two: a high-speed gun chase between the hero's red getaway car
and Hat Watch (police) cars on a road, a slow-motion jump, and the classic walk-away-from-the-explosion hero shot.

## Read first
- `games/gnome-cinema/src/shots/chase.ts`: the stub (keep its export name and keys).
- `games/gnome-cinema/src/sets.ts`: helpers (`road`, `ground`, `skyDome`, `addLights`, `heroGnome`).
- `games/gnome-cinema/src/config.ts`: `ShotCtx`, `Shot`, `ShotFactory`, `ChaseShotId`.

## Change
- `games/gnome-cinema/src/shots/chase.ts`: `export const CHASE_SHOTS: Record<ChaseShotId, ShotFactory>`.
  Shared set (local `chaseSet(ctx)`): golden-afternoon sky `skyDome(scene, 0x3a78c8, 0xffd9a0)`, `addLights` with a
  low warm sun, `ground(scene, 0x6aa84f, 1600)`, `road(scene, 1600, 9)`, and roadside scenery repeated along z every
  12-20 m on both sides at x = ±7..±14: `broadleaf-tree`, `cone-pine`, `lamp`, `round-bush`, `mailbox` via
  `buildPrefab` (seeded pseudo-random, no `Math.random` needed but allowed). `scene.fog = new THREE.Fog(0xffd9a0, 60, 400)`.
  Cars: hero car `buildPrefab('gta-getaway-car', { scale: 2.2 })` driving along +z at 38 m/s (move the car and the
  camera together; the world stays put), with the hero gnome seated in it (gnome `object` parented to the car group,
  seat around (0.15, 0.35, -0.1) in the car's unscaled local space; check by snapshot and adjust so only head and
  shoulders show above the doors). Two Hat Watch cars behind (same prefab, `tint: 0x1f3a7a`, a roof light bar of a
  red and a blue small `MeshBasicMaterial` box that alternate brightness 6 times a second), 8-14 m back, weaving
  slightly (sin on x). Spin nothing else; bob the car bodies ±0.03 for speed. Wheels: if the prefab has groups
  `wheel-0..3` (`getObjectByName`), spin them (`rotation.x += speed / 0.35 * dt`).
  - `'chase-road'` v0: low camera at bumper height (y 0.6) ahead of the hero car, looking back at it, the police cars
    behind; `fx.speedLines(scene, camera, ctx.dur)`; `sfx('screech')` at u=0.05. v1: helicopter-style high side
    shot, camera 25 m up and 20 m to the side tracking along. v2: wheel-level side shot, very close, motion obvious
    (scenery whipping past).
  - `'chase-gun'` v0: over-the-shoulder from just behind/beside the hero who leans out of the window, twisted back,
    right arm straight back toward the pursuers holding `buildHeld('gta-pistol')` (see _common.md for the hand
    anchor and `setEquipmentOverride`). He fires 4-6 times across the beat: each shot = `fx.muzzle(scene, gunTipWorld,
    dirToPoliceCar)`, `sfx('shot')`, then 0.08 s later `fx.sparks(scene, policeHoodWorld)` and `sfx('hit')` (no
    damage to gnomes, ever: rounds hit the car's bonnet and bumper only). Arm recoil (rotation kick 0.3 decaying).
    v1: reverse angle from the police car's bonnet looking forward at the hero firing toward camera. v2 (montage,
    ~1 s): tight on the gun hand and the hero's face, two quick shots.
  - `'chase-jump'` v0: the road ends at a ramp-like hump (a simple wedge built from a box rotated 12 degrees is
    terrain, fine to build) and the hero car launches; time slows: at u=0.3 to 0.8 the playback speed of the action
    drops to 0.2x (keep a local `simT` advancing by `dt * speed`), the car arcs through the air in profile against
    the sky, rolling slightly; the hero, half out of the window, raises his left arm in a calm thumbs-up. Land at u≈0.9
    with `fx.puff` and `sfx('hit')`. Camera: side-on, low, tracking. v1 (montage): from under the car as it flies
    overhead.
  - `'chase-hero'` (one variant): the hero walks toward the camera along the road at normal walking pace (swing legs
    and arms with sin, `legs?.left.rotation.x`), sunglasses-cool, while behind him the getaway car (parked 8 m back)
    explodes at u=0.15: `fx.explosion(scene, carPos + (0,1,0), 5)`, `sfx('boom')`, hide the car, and keep the fire
    going with an `fx.explosion` size 2 every 0.6 s and `fx.puff` smoke. He does not look back. Camera low (y 0.7),
    slowly pulling back as he walks toward it, so he stays the same size, framed centre with the fireball behind.
    Sunset sky for this one: `skyDome(scene, 0x6a4a8a, 0xff9a50)`.
  For any unknown variant use variant 0. Every shot must read at dur 1 and dur 4.

## Contract
`export const CHASE_SHOTS: Record<ChaseShotId, ShotFactory>` with keys `'chase-road' | 'chase-gun' | 'chase-jump' | 'chase-hero'`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- Snapshots on your port 5223 (see _common.md) of every shot and variant (`&variant=1`, `&variant=2`) at 0.5, 2 and
  3.5 s, plus `chase-gun&variant=2&dur=1`: cars, hero and gun are in frame and readable, the hero sits in the car,
  nothing is black. Fireballs and muzzle flashes do not show until fx.ts lands; expected. No console errors.

## Out of scope
All other files: `fx.ts`, other shots, overlay, score, lobby, and the planner's files listed in _common.md.
