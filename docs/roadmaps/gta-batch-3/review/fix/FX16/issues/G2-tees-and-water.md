Epic: FX16 wave 1
Depends on: none
Issue: G2 (Sonnet: needs taste; iterate on screenshots)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
Hedgeworth's tee boxes look crafted (mown-striped, a darker fringe, soft corners, small per-hole markers, a ball washer or bench at some tees), and its two water hazards read at a glance from their tees: hole 6 "The Drip" (a par 3 water carry) and hole 3's Hosepipe Pond.

## The findings (editor's text)
- G6#6: every tee is a flat, unlit, saturated lime square with hard edges. The two tee markers are blue spheres about the size of the gnome's head. On hole 7 the lime square sits on the potting-shed roof like a sticker. Fix: make tees a mown-striped rectangle with a darker fringe and soft corners, coloured like the fairway stripes but lighter. Scale the markers to about 0.35, or give each hole its own marker (acorns, thimbles, a pair of snail shells on the Drip): a cheap place for jokes. Add a small ball washer or tee bench by some tees.
- G6#24: from the 6th tee (-1282, 932) you see the giant birdbath standing on grass and a field of reed mounds. The Drip's water is a flat decal at ground level, hidden behind its own ring of reeds every 6 m. Fix: keep the line from the tee to the green clear of reeds; reeds only on the far and side banks; the water reads lower than its bank (an edge ring on `LAYER.decal`) with a lighter, glinting surface; add the leaking hosepipe's ripples so it reads at a glance. Check hole 1's Hosepipe Pond the same way (it is hole 3's pond: `HOLES[2].ponds`).

## Read first
- `games/gnome-theft-auto/src/golf/greens.ts`: the whole file (about 310 lines). `buildCourseGround(scene)` draws per hole: tee (`square(...)` with `flat(TEE, LAYER.area)`), fairway and stripes, fringe, green, cup, bunkers, ponds (`hazardDisc` + a `reed-bed` ring every 6 m), flag, two `tee-marker` prefabs; it returns `{ boxes: [], update() {} }` (the `update(dt, t)` stub is new and is already called every frame by `golf/runtime.ts`: put the water animation in it).
- `games/gnome-theft-auto/src/golf/greens.test.ts`: existing tests (every flat material on a draw layer; prefab groups listed in `PREFAB_GROUPS` are skipped by the flat-mesh test: add any new prefab group name there).
- `games/gnome-theft-auto/src/golf/types.ts` lines 100-245: `HOLES` (`index`, `number`, `tee`, `teeY` (hole 7: tee on the shed roof, 2.6 m), `path`, `green`, `ponds`), `TEE_HALF_M = 2.5`.
- `packages/depth/src/index.ts` (or wherever `LAYER` / `flatLayer` live: `grep -rn "export const LAYER" packages/depth`).

## Change (only `golf/greens.ts` and `golf/greens.test.ts`)
1. Tee box (every hole): keep the tee surface on the ground at the same height as now (`LIFT + (h.teeY ?? 0)`: the ball sits at `courseGroundY`, so do NOT raise it). Replace the single lime square with: a darker fringe (a rounded rectangle 0.5 m larger on every side, colour about 0x4f9a36, `LAYER.area`), the tee itself as a rounded rectangle (corner radius about 0.6 m, `LAYER.edge`) in a lighter fairway green (about 0x86c860, lighter than STRIPE 0x6dbd49 but far less saturated than today's 0x74c454 lime), and 3-4 mown stripes across it in alternating light/dark (about 0x93d26c and 0x7ab855, `LAYER.marking`), each stripe a strip inside the tee following the terrain (sample heights with `heightAt` on a small grid like `square()` does). Orient the tee rectangle and its stripes along the hole's first leg (`h.path[0] -> h.path[1]`), 5 m long x 4.4 m wide. Use `MeshLambertMaterial` (lit) instead of `MeshBasicMaterial` for these tee pieces so they are not flat unlit colour; still through `flatLayer`. Hole 7's tee (on the shed roof) gets the same, lifted by `teeY`; it should read as a mat laid on the roof: make its fringe a dark brown coir border (0x6b4f2e) instead of grass.
2. Tee markers, per hole (2 per tee, at ±2.2 m across the aim line, 0.6 m BEHIND the tee centre so the address spot stays clear): hole 1 `tee-marker` at scale 0.35, hole 2 `acorn`, hole 3 `thimble-tee-marker` (new prefab, lands in parallel; guard with `getPrefab` and fall back to `tee-marker` at 0.35), hole 4 `acorn`, hole 5 `tee-marker` 0.35, hole 6 (the Drip) a pair of `snail-shell`, hole 7 `thimble-tee-marker`, hole 8 `acorn`, hole 9 `tee-marker` 0.35. Pick scales so each marker is about 0.25-0.35 m tall (check a prefab's height with `prefabBox(id)` from `../homes/pieces`). Keep them in the group named `hedgeworth-tee-markers`.
3. Tee furniture: a `ball-washer` beside the tee (3.6 m to the side, off the aim line) on holes 1, 4 and 8, and a `bench` (or `log-bench`) 4 m behind the tee facing the hole on holes 2, 5 and 9. Put them in a new `buildStaticCells` group `hedgeworth-tee-furniture` (add it to `PREFAB_GROUPS` in the test). Skip hole 7 (roof). These are not on the aim line or the tee itself, so no colliders are needed (`buildStaticCells` adds none).
4. Water (every pond: hole 3's and hole 6's):
   - Reeds: no reed anywhere within 8 m of the straight segment from the hole's tee to its green centre. Keep reeds (`reed-bed`, plus `reed-clump` for variety if it exists: `getPrefab('reed-clump')`) only on the side banks and the far bank outside that corridor, in irregular clumps (2-4 together, gaps between clumps), not an even ring.
   - Bank: an annulus ring from `r` to `r + 1.4` round the water (use the existing `annulus` helper with the pond's wobble shape if you can, else plain), a muddy-bank colour (0x6b5a3a) on `LAYER.edge`, slightly ABOVE the water (water at `heightAt + 0.03`, bank inner edge at `+0.05`, outer edge at `+0.02`), so the water reads as lower than its edge.
   - Surface: a lighter, glinting water material (`MeshStandardMaterial`, colour about 0x5fb0d8, roughness 0.08, metalness 0.15, a little emissive 0x0b2a3a so it is never dark) on `LAYER.decal`.
   - Ripples: 3-4 thin rings (`THREE.RingGeometry`) on `LAYER.marker`, transparent, white-blue, that expand from radius 0.2 to 2.5 m and fade, staggered, at the point where the leaking hosepipe drips: for hole 6 at the pond's west-north edge (pond centre + (-0.6r, -0.6r)), for hole 3 near its centre. Animate them in the returned `update(dt, t)` (scale and opacity from `t`). Plus a slow gentle shimmer: modulate the water's emissive intensity a little with `t`.
   - The giant birdbath and the Drip's sign stand in `golf/bottomGarden.ts`: do not touch them.
5. Tests in `greens.test.ts`: keep the existing ones (add new prefab group names to `PREFAB_GROUPS`); add: (a) no reed placement within 8 m of hole 6's tee→green segment (export a pure `export function pondReeds(): { id: string; x: number; z: number }[]` or similar so it is testable without the scene); (b) the tee markers are not within 1.5 m of the tee centre; (c) every new flat material is on a draw layer (the existing test covers this once your meshes are in the hole groups).

## Look and iterate
Shoot before and after (server already running; `_env.md`), out dir `docs/roadmaps/gta-batch-3/review/shots/FX16/G2/`: `golf6:-1290,932,1.5708` (from behind the 6th tee toward the Drip: the water and its ripples must read at a glance), `maze:-1318,839,0` (the 5th tee), `pond3:-1324,616,0.55` (hole 3 from its tee toward the pond), `roof:-1173,946,1.5708` (beside the shed). Iterate until the tees look mown and crafted, the markers are small and fun, and the Drip's water is plainly visible from its tee.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/golf/` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in `golf/greens.ts`.
- The screenshots show the result above.

## Out of scope
`golf/yard.ts` (issue G1: it no longer puts reed-beds round greens), `golf/bottomGarden.ts`, `golf/types.ts`, `golf/course.ts` (ball physics must not change), `golf/runtime.ts`, `golf/view.ts`, every other file.
