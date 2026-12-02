Epic: FX10 wave 2 - E Pardonlin glows at night (G2#19)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
At `?time=night` the Grand Platz and Teacup Row are uniformly blue-dark: the lamp posts cast no pools, no window is lit
and the café string lights do not glow. After this issue a share of the town's windows glow warm at night, every lamp
post has a soft pool of light on the paving under it, the café terraces and the bandstand have a warm glow, and all of
it fades in at dusk and out at dawn. No real lights (point lights stay at zero).

## Read first
- `pardonlin/town.ts` (`buildPardonlinTown`: every building placement and prop is collected into `out` and built by
  `buildStaticCells(out, { lights: false, name: 'pardonlin-town' })`; `buildingFootprint`, `groundUnder`).
- `pardonlin/nightGlow.ts` (your stub: `stepPardonlinNight(night, dt)` is already called every frame from life.ts with
  the sky's night factor 0..1).
- `coast/nightLights.ts`: the coast's way of doing this (`nightGlowMat`, `lightPool` with a radial-gradient canvas
  texture, additive, on `LAYER.decal`, opacity = peak x night, hidden by day). Reuse its ideas, not its module state
  (write Pardonlin's own in nightGlow.ts; you may import its pure helpers if any are exported).
- `packages/prefabs/src/catalog/gta-euro-buildings-a.ts` .. `-d.ts`: kit buildings. Window panes are parts with
  `c: 'glass'` (boxes 0.06 deep, front face at local z = at[2] + d[2]/2, e.g. 3.07 for a townhouse); `mirror: true`
  parts appear at +x and -x. `getPrefab(id)` from `@lawn/prefabs` returns the def (parts, at, d, rot, mirror).
- `cull.ts` (`STATIC_CELL`, `registerCull`), `@lawn/depth` (`flatLayer`, `LAYER`).
- The lamp post prefab id is `euro-lamp-post` (345 in town; find its lamp height in `gta-euro-street*.ts`).

## Change
- `pardonlin/nightGlow.ts`:
  - `buildPardonlinNight(buildings: readonly EuroPlacement[], lamps: readonly { x: number; z: number }[], glows:
    readonly { x: number; z: number; r: number }[]): THREE.Group` (export it): 
    - window glow: for each building, its prefab's glass parts (with mirror), a seeded 30-45% of them per building
      (stable: hash of the building position, so the same windows are lit every night; ground-floor shop windows more
      often), each as a quad 0.012 m in front of the pane's front face, same size, transformed by the placement (x,
      ground y, z, yaw, scale). Merge per `STATIC_CELL` cell into one mesh per cell with ONE shared material: warm
      (0xffc878 to 0xffe0a8 via vertex colours for variety), `MeshBasicMaterial`, `flatLayer(..., LAYER.decal)`,
      colour scaled by night, `visible = night > 0.02`.
    - lamp pools: a soft additive disc (radius 3.2 m) under each lamp, on the ground (`heightAt` + 0.03), merged per
      cell, `LAYER.decal`, additive, `depthWrite: false`, opacity = 0.5 x night.
    - terrace / bandstand glows: the same disc texture, warmer and larger (radius 4-6 m) at the given spots.
  - `stepPardonlinNight(night, dt)`: ease towards `night` over about 3 s and update the two or three shared materials
    (no per-mesh work per frame).
  - Glass panes of the Opera Hall already glow (`glow: true` parts): skip ids whose glass is already a glow part.
- `pardonlin/town.ts`: in `buildPardonlinTown`, after the static cells, call `buildPardonlinNight` with the placed
  buildings (as placed, with their ground y), the `euro-lamp-post` props, and glow spots for every café terrace (props
  `euro-cafe-table` clustered: one spot per cluster) and the bandstand (-1500, -235); add the group to the scene. Keep
  `lights: false` for the static cells.
- `pardonlin/nightGlow.test.ts` (new): the window picker is stable and picks 30-45% overall; pools are one per lamp; no
  quad sits behind its pane (front face + 0.012).

## Contract
- `stepPardonlinNight(night: number, dt: number): void` keeps its signature (life.ts calls it).
- `buildPardonlinTown(scene, boxes)` keeps its signature.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder).
- Shots with `http://localhost:5510/?time=night`: `night-platz:-1500,-200,3.14`, `night-teacup:-1523,120,3.14` (desktop
  and one at `--size 390x844`), and a day shot `day-platz:-1500,-200,3.14` with `?time=noon` showing nothing changed by
  day. Lit windows read as a scatter of warm windows (not every window), pools under lamps, no flicker.
- `npm run zfight -- "http://localhost:5510/?time=night&at=-1500,-200,3.14"` reports nothing in your quads (if it times
  out, say so).

## Out of scope
Everything except `pardonlin/nightGlow.ts`, `pardonlin/nightGlow.test.ts` and the one call (plus imports) in
`pardonlin/town.ts`. Do not edit the prefab catalog, `coast/`, or life.ts.
