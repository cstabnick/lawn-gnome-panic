# Gnome Cinema: what every issue shares

Read this whole file before you start. It is part of your issue.

## Environment

- Repo root: `/home/user/lawn-gnome-panic` (Linux, `node` and `npx` on PATH, packages already installed: never run `npm install`).
- Game: `games/gnome-cinema` (three.js 0.187, TypeScript strict, Vite). It plays a ~62 s in-engine trailer for
  Gnome Theft Auto, starring the player's own gnome, inside a cinema front page. It is opened from Club Gnome.
- **Other workers edit other files of `games/gnome-cinema` at the same time.** Edit only the files your issue lists
  under Change. Never commit, never run `npm run build` (it writes `dist/`), never edit `src/config.ts`,
  `src/main.ts`, `src/director.ts`, `src/stage.ts`, `src/sets.ts` (the planner owns them). If you think one of them
  needs a change, say so in your report instead.
- Every shared interface is in `games/gnome-cinema/src/config.ts`. Read it first. Your file must keep exporting exactly
  the names and signatures its stub exports today.
- Type-check (safe in parallel): `npx tsc --noEmit -p games/gnome-cinema` from the repo root.

## Seeing your work (shots, overlay, lobby)

From `games/gnome-cinema`, start your own dev server on **your issue's port** (listed in your issue; never another):

```bash
cd /home/user/lawn-gnome-panic/games/gnome-cinema
npx vite --port <PORT> --strictPort > /tmp/claude-0/vite-<PORT>.log 2>&1 &
sleep 4
mkdir -p /tmp/claude-0/<issue-id>
node snap.mjs "http://localhost:<PORT>/?shot=sky-chute&variant=0" /tmp/claude-0/<issue-id>/chute 0.5 2 3.5
```

`snap.mjs` writes one PNG per time (seconds after load) and prints console errors. Open the PNGs with the Read tool
and look at them: is the subject in frame, lit, not black, not tiny? Fix and re-snap. `?shot=<id>` loops that one
shot with `dur` 4 s; add `&dur=1.2` for the short montage length and `&variant=1` / `&variant=2` for the alternative
angles. `?autoplay=1` plays the whole trailer. The plain URL shows the cinema front (lobby). At the end:
`pkill -f "vite --port <PORT>"`.

## Repo rules that apply

- No external assets: everything is built in code or comes from `@lawn/prefabs` (`buildPrefab(id, { scale, tint })`).
  Do not hand-build a mesh for an object a prefab already covers (plane, car, parachute, gun, bench, tree...).
  Effects (fire, smoke, sparks, clouds, light bars) and terrain are fine to build in code.
- Lore house style: gnomes are fired clay. They never bleed; at worst they chip or crack. No gore. Silly, loud, sporty.
- 3D: no z-fighting. Anything flat lying on the ground or on another flat surface needs a draw layer:
  `flatLayer(material, LAYER.decal)` from `@lawn/depth` (`LAYER` = ground 0, tint 1, area 2, road 3, edge 4,
  marking 5, decal 6, marker 7). Give each layer its own material. Boxes that touch must not share a face.
- UI: append your own container to the `#ui` element you are given. Never restyle or hide `#ui` itself. Mobile:
  touch targets at least 44 px, fits a 390x844 portrait and 844x390 landscape phone, respects
  `env(safe-area-inset-*)`, no hover-only UI.

## The shot contract (from `src/config.ts`)

```ts
export interface ShotCtx {
  scene: THREE.Scene;            // brand new and empty for every beat
  camera: THREE.PerspectiveCamera; // reset to fov 50, near 0.1, far 2000, at the origin before the factory runs; aspect is set by the stage
  look: GnomeLook;               // the player's gnome: build the hero with heroGnome(ctx.look)
  fx: Fx;
  sfx(name: SfxName): void;      // 'boom' | 'shot' | 'whoosh' | 'chute' | 'screech' | 'hit'
  dur: number;                   // this beat's length, seconds; must look right from 0.8 s to 8 s
  variant: number;               // 0 = main framing; 1, 2 = alternative angles for the montage; unknown -> treat as 0
}
export interface Shot { update(t: number, dt: number): void } // t = seconds since the cut (0..dur)
export type ShotFactory = (ctx: ShotCtx) => Shot;

export interface Fx {
  explosion(scene: THREE.Scene, at: THREE.Vector3, size: number): void; // fireball + smoke + debris, ~2.5 s
  muzzle(scene: THREE.Scene, from: THREE.Vector3, dir: THREE.Vector3): void; // flash + tracer
  sparks(scene: THREE.Scene, at: THREE.Vector3, count?: number): void;
  puff(scene: THREE.Scene, at: THREE.Vector3, size: number): void;       // grey smoke/dust puff
  speedLines(scene: THREE.Scene, camera: THREE.Camera, seconds: number): void;
  update(dt: number): void;  // the director calls it
  clear(): void;             // the director calls it on each cut
}
```

The factory builds everything into `ctx.scene` once; `update` moves things and places the camera every frame. Use the
progress `u = t / ctx.dur` (0..1) for anything that must finish inside the beat, so a 1 s montage version still shows
the key moment. Fire one-off events (an explosion, an sfx) once, with a boolean flag, when `u` passes a threshold.
Wrap nothing in try/catch: the director already does.

## Set helpers (`src/sets.ts`, read-only for you)

```ts
skyDome(scene, top: number, bottom: number): THREE.Mesh      // gradient sky sphere r=900, also sets scene.background
addLights(scene, { sky?, ground?, sun?, sunIntensity?, sunDir?: Vector3 }): THREE.DirectionalLight
cloud(size: number, seed?: number): THREE.Group               // white puffy cloud about `size` wide (add it yourself)
ground(scene, color: number, size = 600): THREE.Mesh          // flat plane at y=0 on LAYER.ground
road(scene, length = 800, width = 8): THREE.Group             // asphalt along z, centre x=0, dashed line, layered
heroGnome(look: GnomeLook): GnomeModel                        // the player's gnome, feet at origin, facing +z
ease(x: number): number                                       // smoothstep 0..1
```

## The gnome model (`@lawn/gnome`)

`heroGnome(ctx.look)` returns a `GnomeModel`: `{ object: THREE.Group; rig: THREE.Group; arms: { left, right }; legs?: { left, right }; hat?; ... }`.
Add `model.object` to the scene. The gnome is about 1.3 units tall, feet at y=0, facing +z at rotation.y 0. Pose by
hand: `arms.left.rotation.x` swings an arm forward/back (0 = hanging; about -2.8 = straight up; -1.5 = forward),
`rotation.z` spreads it sideways; `legs.left.rotation.x` swings a leg (legs may be undefined: use `?.`).
`rig.rotation` tilts the body. Do not call `model.update()`; pose directly.

## Prefabs you can use (`import { buildPrefab, buildHeld } from '@lawn/prefabs'`)

All have their origin on the ground under the object and face +z (nose toward +z).

| id | what | size at scale 1 | notes |
|---|---|---|---|
| `crop-duster` | yellow single-wing prop plane | wing span 7, length ~5, height ~1.6 | pivot group `prop` (propeller): `g.getObjectByName('prop')!.rotation.z += 40 * dt` |
| `hedge-hopper` | red sporty monoplane | similar | pivot group `prop` |
| `parachute-canopy` | striped yellow/red dome on 4 lines | 2.9 wide dome at y 3.0, lines down to y 1.2 | origin at the feet of a 1.3-tall gnome: put it at the gnome's position, same scale as the gnome |
| `gta-getaway-car` | red hatchback with spoiler | 0.9 wide, 2.0 long, 0.8 tall | use `scale: 2.2` so a gnome fits inside; `tint` recolours the body (0x1f3a7a = Hat Watch blue) |
| `gta-pistol` | pistol | small | use `buildHeld('gta-pistol')`, add it to `model.arms.right` at position (0, -0.32, 0.02) with rotation.x = -PI/2 (the hand anchor in arm-pivot space), and call `model.setEquipmentOverride?.('hand', true)` so the player's own hand gear hides; barrel along the prefab's +y |
| `bench`, `broadleaf-tree`, `cone-pine`, `flowering-bush`, `round-bush`, `lamp`, `lawn-flamingo`, `mailbox`, `flower-pot` | scenery | gnome-scaled (bench seat ~0.5) | |

The Hat Watch is Gnome Theft Auto's police. Its cars are `gta-getaway-car` tinted 0x1f3a7a; give them a flashing
red/blue light bar on the roof built from two small boxes with `MeshBasicMaterial` (an effect, fine to build in code).
