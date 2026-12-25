# W3-1 terrain smoothing (roadmap)

Source: `docs/roadmaps/gta-world-fill/terrain-smoothing.md` (diagnosis and plan). Row: `wave3/TASKS.md` W3-1.

| Epic | Done when | Issues |
|---|---|---|
| 1 Baseline | `roughness.probe.test.ts` runs; `baseline.md` records roughness, creases, steep share before any change | 1 (haiku-worker: probe) |
| 2 Noise and blur | gradient noise, warp, tapering fbm, soft ridged, blur, in JS and the Wasm kernel together; probe improves; parity tests pass | 1 (lead: one coherent change across `noise.ts`, `macro.ts`, `terrain.ts`, `assembly/kernel.ts`) |
| 3 Verify | goldens regenerated after the probe and the shots; vitest, build, tsc, full test, smoke | lead |

Decisions
- Noise is replaced in the JS and the AssemblyScript kernel with identical arithmetic (16 fixed unit gradients, no sin/cos, so both sides agree bit for bit). The kernel is rebuilt with `npm run build:wasm -w games/gnome-theft-auto`; no byte is hand-edited.
- Octave lattices are rotated (0.8/0.6) and offset per octave, so Perlin's zero at every lattice point does not line up across octaves.
- The blur runs on the natural-height grid before the road, trail and site flattening, so every flat is re-applied exactly after it.
