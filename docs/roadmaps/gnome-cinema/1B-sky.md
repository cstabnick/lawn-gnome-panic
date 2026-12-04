Epic: 1 Trailer
Depends on: none
Port: 5222

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue (shot contract, set helpers, prefabs,
gnome posing, how to snap screenshots). `fx.ts` is a stub while you work (its methods draw nothing) and another worker
is filling it in: call the Fx methods anyway, exactly per the contract.

## Goal
`games/gnome-cinema/src/shots/sky.ts` provides the four skydive shots of act one: the plane in the sky, the jump, the
parachute opening while the plane explodes behind the hero, and the explosion close-up. This is the trailer's opening;
it must look like an action-movie poster come alive.

## Read first
- `games/gnome-cinema/src/shots/sky.ts`: the stub (keep its export name and keys).
- `games/gnome-cinema/src/sets.ts`: helpers.
- `games/gnome-cinema/src/config.ts`: `ShotCtx`, `Shot`, `ShotFactory`, `SkyShotId`.

## Change
- `games/gnome-cinema/src/shots/sky.ts`: `export const SKY_SHOTS: Record<SkyShotId, ShotFactory>` with four factories.
  Shared set for all four (a local function `skySet(ctx)`): `skyDome(scene, 0x2f6fd0, 0xbfe3ff)` (high-altitude blue),
  `addLights` with a warm sun, a layer of 25-40 `cloud(size 20-60, seed i)` spread below (y -40 to -120) and a few
  around, `scene.fog = new THREE.Fog(0xbfe3ff, 80, 600)`; far below a `ground(scene, 0x5f9a45, 4000)` at y -800 is
  optional. The plane is `buildPrefab('crop-duster', { scale: 1.6 })` flying along +z at 30 m/s (move the whole set
  relative to the camera or move plane and camera together; clouds may stream backward to sell speed). Spin its `prop`
  group every frame.
  - `'sky-plane'` (variant 0): wide tracking shot from beside and slightly below the plane; it roars past left to
    right; the hero gnome stands in the cockpit area / on the wing (on top of the wing at about y 2.1 in scaled units)
    holding on, hat flapping (wobble `model.rig.rotation.z`). Camera slowly pushes in. Play `sfx('whoosh')` at u=0.1.
  - `'sky-jump'` (variant 0): the hero leaps off; camera falls with the hero looking up at him from below-front, the
    plane shrinking above him into the sky. Hero in freefall pose: body pitched forward (`rig.rotation.x` ~ 1.2), arms
    and legs spread (arms `rotation.z` ±1.2, `rotation.x` -1.6). `fx.speedLines(scene, camera, ctx.dur)` at the cut.
    `sfx('whoosh')` at u=0.05.
  - `'sky-chute'`: the hero falls toward camera; at u=0.3 the `parachute-canopy` (scale 1, at the hero's feet
    position, parented to the hero's `object` so it moves with him) pops open: scale it from 0.1 to 1 with an overshoot
    bounce in 0.35 s, hero jerks upward (rig tilts back upright, arms go up to hold the lines: arms `rotation.x` -2.6),
    `sfx('chute')`. At u=0.62 the plane, still visible behind and above him (place it 40-60 m behind, in frame),
    explodes: `fx.explosion(scene, planePos, 6)`, `sfx('boom')`, hide the plane and let the explosion's debris sell it, plus 2-3 trailing `fx.puff` calls over the next 0.6 s. The hero does NOT look
    back (that is the joke): he faces camera, calm. Camera: slow push-in on the hero, slight shake for 0.4 s after the
    boom (random offsets of 0.15 m decaying).
    Variant 1 (montage): side-on silhouette, the canopy already open from t=0 (pop at u=0 instead), the explosion at
    u=0.25 large in the background.
  - `'sky-explode'`: close on the plane (camera 12-18 m away, plane filling half the frame) exploding at u=0.15:
    `fx.explosion` size 5, a second one at u=0.4 on the wing tip (size 3), `sfx('boom')` on each, plane hidden after
    the first; camera shakes then drifts back; the open parachute with the hero drifts small in the corner of frame.
    Variant 1 (montage): a lower angle, explosion at u=0.1.
  For any unknown variant use variant 0. Make sure every shot looks right at dur 1 and dur 4.

## Contract
`export const SKY_SHOTS: Record<SkyShotId, ShotFactory>` with keys `'sky-plane' | 'sky-jump' | 'sky-chute' | 'sky-explode'`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- Snapshots on your port 5222 (see _common.md) of each shot at 0.5, 1.5, 2.5, 3.5 s, plus `sky-chute&variant=1&dur=1.2`
  and `sky-explode&variant=1&dur=1`: the hero and the plane are in frame and readable, the sky is not black, the
  parachute opens. Fireballs will not show until fx.ts lands; that is expected. No console errors.

## Out of scope
All other files: `fx.ts`, other shots, overlay, score, lobby, and the planner's files listed in _common.md.
