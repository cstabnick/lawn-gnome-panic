Epic: 1 Trailer
Depends on: none
Port: 5224

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue (shot contract, set helpers, prefabs,
gnome posing, how to snap screenshots).

## Goal
`games/gnome-cinema/src/shots/calm.ts` provides act three's quiet moments, the "calm before the storm" beats of an
action trailer, and the backdrop under the end card. Slow, warm, beautiful; a contrast to the explosions around them.

## Read first
- `games/gnome-cinema/src/shots/calm.ts`: the stub (keep its export name and keys).
- `games/gnome-cinema/src/sets.ts`: helpers.
- `games/gnome-cinema/src/config.ts`: `ShotCtx`, `Shot`, `ShotFactory`, `CalmShotId`.

## Change
- `games/gnome-cinema/src/shots/calm.ts`: `export const CALM_SHOTS: Record<CalmShotId, ShotFactory>`.
  - `'calm-sunset'` v0: the hero sits on a `bench` (prefab) on a hill top at golden hour, seen from behind and to the
    side, looking out over a valley at a huge low orange sun (a big `MeshBasicMaterial` disc/sphere far away with
    `fog: false`, `toneMapped: false`) and a far-off town silhouette (a row of dark boxes on the horizon is fine:
    distant terrain). `skyDome(scene, 0x3b3a7a, 0xff9e5e)`, warm `addLights` from the sun's direction, `ground`
    green-gold, a few `broadleaf-tree` and `flowering-bush` around, the parked red `gta-getaway-car` (scale 2.2)
    beside the bench. Sit the gnome: `legs.left/right.rotation.x` -1.4, object at seat height ~0.5 on the bench. A
    very slow dolly-in (camera moves maybe 1.5 m over the beat). 20-30 fireflies or pollen motes (tiny additive
    points or spheres) drifting. v1: a close profile of the hero's face against the sun, then he slowly turns his head
    toward the camera at u=0.6 (rotate `model.rig` or the whole `object` y by ~0.6) — a determined look.
  - `'calm-meadow'` v0: top-down-ish shot: the hero lies on his back in a flower meadow (rotate `object` so he lies
    flat: rotation.x = -PI/2, lifted so he rests on the grass), arms behind head, the `parachute-canopy` (prefab,
    tint any) lying collapsed beside him (lay it on its side: rotation.z = PI/2, scale 0.9, low on the ground),
    flowers scattered (`flowering-bush`, `flower-pot` optional, or small coloured spheres as petals on the grass),
    `lawn-flamingo` for a laugh. Camera starts high above looking down and slowly rises/rotates (a crane-up).
    Bright midday sky `skyDome(scene, 0x4a90e0, 0xd8f0ff)`. A couple of slow `cloud`s whose shadows are not needed.
  - `'end-card'` (one variant): a dark, moody stage the overlay's title text sits over: near-black `scene.background`
    (0x07070c), a single spotlight (`THREE.SpotLight`, angle 0.4, penumbra 0.6, intensity ~80, from above-front) on
    the hero standing heroically (fists on hips: arms `rotation.z` ±0.6, `rotation.x` 0.4) next to the red getaway
    car (scale 2.2) parked at an angle, slow orbit of the camera around them (about 25 degrees over the beat), framed
    in the lower-middle of the screen so the top third is free for the title text. A faint haze: a few large dark
    translucent spheres or `scene.fog = new THREE.Fog(0x07070c, 8, 30)`.
  For any unknown variant use variant 0. Every shot must read at dur 1 and dur 7.

## Contract
`export const CALM_SHOTS: Record<CalmShotId, ShotFactory>` with keys `'calm-sunset' | 'calm-meadow' | 'end-card'`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- Snapshots on your port 5224 (see _common.md) of `calm-sunset` (v0 and v1), `calm-meadow`, `end-card&dur=7` at
  0.5, 2, 3.5 s: hero readable and in frame, sun visible in the sunset shot, nothing black except the end-card
  background, the end-card's hero in the lower half. No console errors.

## Out of scope
All other files: `fx.ts`, other shots, overlay, score, lobby, and the planner's files listed in _common.md.
