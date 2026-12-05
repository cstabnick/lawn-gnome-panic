# Terrain smoothing: the landscape reads as robotic and random

Request (user): "the topography also looks robotic and random. I think we need a little more smoothing."

## Diagnosis (from the code, not yet measured)
- `games/gnome-theft-auto/src/landforms/noise.ts`: `valueNoise` is value noise with a cubic fade. Value noise has
  axis-aligned grid artefacts (lattice-shaped bumps, straight creases along cell edges). That is the main "robotic" look.
- `fbm` stacks four octaves at gain 0.5, so the fine octaves add roughness at a scale the mesh can barely show. It reads
  as random noise rather than landscape.
- `ridged` gives hard crests (`1 - |n|`, squared). Used on mountain shoulders it makes sharp, ridged spikes.
- `landforms/macro.ts` (world landscape: mountain, ridges, hills, rim) and the region generators in `landforms/*.ts` all
  build on those primitives, so every region inherits the same grain.
- `terrain.ts` samples the height on a `TERRAIN.step` grid and interpolates linearly on the mesh triangles. Linear
  interpolation between coarse samples shows faceting on slopes.

## Plan (one epic, Sonnet lead, Haiku workers for the mechanical parts)
1. **Measure first.** A probe that samples `heightAt` on a grid across the world and reports roughness (mean absolute
   second difference), the share of slopes over 35 degrees, and the count of creases. Record the baseline in the roadmap.
2. **Gradient noise.** Replace `valueNoise` with 2D gradient (Perlin or simplex) noise in `noise.ts`. Same signature, so
   callers keep working. Keep it deterministic per seed.
3. **Domain warp.** Warp the input of `fbm` with a low-frequency gradient noise (two warps, small amplitude) so features
   curve organically instead of following the lattice.
4. **Less fine detail.** Cut `fbm` to 2–3 octaves for the relief, with a gain that tapers, and add a slow broad term. The
   fine octaves move to a separate, small-amplitude detail layer, only where the ground is meant to be rough.
5. **Soft crests.** In `ridged`, replace the hard `1 - |n|` with a smooth profile (e.g. `1 - |n|^p` with p near 1.5, or a
   smooth-max) so mountain shoulders round off.
6. **Smooth the final field.** After `applyStamps` and the masks, run one separable Gaussian blur over the sampled grid
   (radius ~2 steps), but keep the masked-flat areas exactly flat (roads, sites, Turfton, water). Otherwise roads and sites
   would be blurred out of their flats.
7. **Keep parity.** `wasmNaturalHeightAt` and `wasmBuildBaseHeightGrid` (`src/wasm/gtaWasm`) compute part of the height. Any
   change to the noise must be made in the Wasm kernel too, or the JS fallback will disagree with it. Check the parity tests
   (`terrain*.test.ts`) and rebuild the kernel if the kernel source changes.
8. **Goldens.** Regenerate `layout.golden.json` and any terrain goldens only after the change is checked by eye.

## Checks
- `npm run build -w games/gnome-theft-auto`, `npm test -w games/gnome-theft-auto` (`race-fizz-cup-final` and `sr-ring-road`
  can time out under load and pass alone).
- The probe from step 1: roughness and creases go down, the slope share over 35 degrees stays under the baseline.
- Shots (`node tools/gta-shots.mjs`) from the mountain, the Hatbrim and the Dust Flats: round shapes, no lattice.
- Roads, sites, Turfton and water still flat where they should be. `npm run zfight` where scenery sits on the ground.
- Phone performance: height sampling is baked into the grid, so runtime cost should not change. Measure with `gta-perf`.

## Order and risk
Runs after `feat/region-border-blend` (same world code: `levels.ts`, the scatter and the height). Risky: the Wasm parity
and the goldens. Do step 1 before any change so the result can be judged.
