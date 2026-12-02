Epic: FX15 wave 1 (the Unmown)
Depends on: none (foundation done: `src/unmown/clearings.ts`, the `buildTallGrass` stub, the `straw` ground paint)
Worker: Sonnet (taste + perf)

(Paste `_env.md` here.)

## Goal
The Unmown stops being a mown lawn (review G6#1, blocker; decision D16): a dense instanced tall-grass field, 1.2-2 m,
over the Long Meadow and the preserve's margins, culled per cell, with only a mown strip along each trail. "The corner
the Tall One stopped mowing": the paths must read as the only cut ground.

## Read first
- `games/gnome-theft-auto/src/unmown/clearings.ts`: LONG_MEADOW, OLDROOT, MARSH_WATER, PRESERVE rects, CLEARINGS, MOWER_STRIPE, MOWN_STRIP, inRect (the contract; do not edit it).
- `games/gnome-theft-auto/src/unmown/tallGrass.ts`: the stub you fill. Keep the exported signature `export function buildTallGrass(scene: THREE.Scene): void` (living/build.ts calls it after the hides, marsh, trails and vignettes).
- `games/gnome-theft-auto/src/flora/render.ts`: how the game draws many plants as one `THREE.InstancedMesh` per part per 64 m cell and registers each cell group with `registerCull(group, 'prop', { owned: true })` from `src/cull.ts`. Reuse that pattern (cell culling), not the flora store itself.
- `games/gnome-theft-auto/src/unmown/trails.ts`: `planTrailDressing` (trail furniture spots; the grass must not bury them) and the trail polylines.
- `games/gnome-theft-auto/src/levels.ts` `trails()` (every `trail/...` path: id, points, width) and `regionAt(x, z)` (=== 'the-unmown').
- `games/gnome-theft-auto/src/living/config.ts`: STATION, UNMOWN_HIDES, BOARDWALK, PLATFORM, LAST_DANDELION. `src/unmown/hides.ts` SPECS: each hide's `look` point (Reedmere (-1160,-1665), Meadow (-560,-1640), Wood (-1690,-1500)).
- `games/gnome-theft-auto/src/unmown/vignettes.ts` `unmownPeople()` (where the rangers and visitors stand) - read only.
- `games/gnome-theft-auto/src/living/place.ts` `roadDist`, `seeded`.
- `packages/prefabs/src/catalog/gta-golf-dressing.ts` `seed-head-grass`, `gta-landscaping.ts` `ornamental-grass`, `gta-wild-life.ts` `giant-grass-blade` (the look to match: thin blades in two greens and straw, oat seed heads).

## Change
- `games/gnome-theft-auto/src/unmown/tallGrass.ts`:
  - `export function planTallGrass(): { x: number; z: number; yaw: number; h: number; kind: number }[]` - pure, deterministic (`seeded(...)`), no three.js. Covers:
    - the Long Meadow, densest (aim about one clump per 2-3 m², tune for perf);
    - the rest of the preserve (PRESERVE rects, only where `regionAt(x,z) === 'the-unmown'`), a little sparser, thinning to patches near the station and the lane;
    - NOT: inside OLDROOT (the wood has its own undergrowth; a few clumps on its edge only), on water (`waterAt` from `src/terrain.ts` not null) or inside MARSH_WATER grown by 2 m (Reedmere has reeds), within 4 m of a road (`roadDist`), within `trail half-width + MOWN_STRIP` of any trail centre line (`trails()` whose points lie in the preserve, plus the Reedmere boardwalk legs BOARDWALK + PLATFORM), in any CLEARINGS circle, inside MOWER_STRIPE (grow right up to its sides: it must read as one cut stripe in tall grass), within 9 m of a hide centre, inside the station rect + 6 m, within 1.5 m of a `planTrailDressing()` piece, within 2.5 m of an `unmownPeople()` spot;
    - each hide's view: no clump taller than 0.6 m inside a 30 m long, 8 m wide corridor from the hide centre toward its `look` point (short clumps are fine, so the window frames a grass edge and then the habitat).
  - Heights: most clumps 1.2-1.6 m, one in five 1.7-2 m with seed heads; within 1 m outside the mown strip, a ragged shorter fringe (0.5-0.9 m) so the cut edge is soft, not a wall.
  - `buildTallGrass(scene)`: build two or three low-poly clump geometries in code (crossed thin blade quads/triangles, DoubleSide, vertex colours: dark olive root, green and straw tips, a few oat seed-head triangles on the tall kind; about 12-24 triangles each, base at y 0, 1 m tall so instance scale.y = h). Self-generated geometry is allowed here: a field this dense cannot be prefab instances (a prefab tuft is 100-300 triangles); say so in the file header. One `MeshLambertMaterial({ vertexColors: true, side: DoubleSide })` shared. Bucket the plan into 64 m cells; per cell and kind one `InstancedMesh` (matrix: position (x, heightAt(x,z) - 0.05, z), yaw, scale (w, h, w) with w 0.9-1.3), `castShadow = false`, `receiveShadow = true`, `frustumCulled = true` with a correct bounding sphere (`computeBoundingSphere()` after setting matrices). Group per cell, `registerCull(group, 'prop', { owned: true })`, add to a root group `unmown-tall-grass` added to `scene`.
  - Optional (only if cheap): a gentle wind sway in the vertex shader via `material.onBeforeCompile` (tip moves, root fixed), driven by a time uniform you advance yourself; skip it if it costs perf or complexity.
- `games/gnome-theft-auto/src/unmown/tallGrass.test.ts` (new): planTallGrass is deterministic; no clump in a CLEARINGS circle, the MOWER_STRIPE, on a trail's mown band, in a hide corridor above 0.6 m; the Long Meadow holds at least 10 000 clumps; total clumps below a cap you choose for perf (e.g. 120 000).

## Perf (GR9, hard limit)
Phone frame time at the densest spot may rise by at most 15%. The lead measures with `node tools/gta-perf.mjs`; you keep the
budget by: no shadows from the grass, instanced cells only, 64 m cells culled at the 'prop' class distance, and at most
~20 triangles per clump. If in doubt, prefer fewer, larger clumps over more, smaller ones.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/unmown/tallGrass.test.ts src/living` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/U1/): `meadow:-560,-1500,3.1416`, `meadow-in:-600,-1560,3.1416` (inside the field), `station:-1560,-1190,3.1416`, `mower:-600,-1575,3.1416`, `meadow-hide:-560,-1488,3.1416` and one at `--size 390x844`: tall grass reads as waist-to-shoulder-high cover, trails as the only cut ground with a soft edge, the mower's stripe reads, the Last Dandelion clearing and the hide's view stay open. Compare with `FX15/before/meadow.png`. Iterate on colours and density until it looks like a wild meadow, not a carpet of identical spikes.

## Out of scope
Every other file. `src/unmown/vignettes.ts`, `marsh.ts`, `hides.ts`, `trails.ts`, `living/config.ts`, `clearings.ts` belong to other issues or the lead.
