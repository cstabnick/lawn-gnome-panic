# Dead Grid: 2 m tiles, full tile sim in chunks

Status: plan only. No workers launched. Scope confirmed with the user.

## Decisions (from the user)

- Every chunk gets full tile-level simulation (water, fire, roads, loot, claims, agents), not only the population sweep. Non-window chunks are simulated in rotation (time-sliced "visits"), not all at once.
- The whole world doubles per axis: 1 tile = 2 m (was 4 m). The kernel window doubles too: 2048².
- Loaded and near chunks get simulated more often than far or unloaded ones (tiered cadence, deterministic).

## Scale constants (derived, keeps the physical world at 262 km)

| Constant | Now | New |
|---|---|---|
| `metersPerTile` | 4 | 2 |
| `regionSize` (tiles per region) | 1024 | 2048 |
| `CHUNK` (tiles per chunk) | 512 | 1024 (= one old region's tile span; a region is 2×2 chunks, as today) |
| `WINDOW` (kernel window) | 1024 | 2048 (= 2×2 chunks, so the window math stays 2×2) |
| `BAND` | 16 | 32 |
| `MAX_GRID_DIM` / `MAX_GRID_N` | 1024 / 1,048,576 | 2048 / 4,194,304 |
| wasm memory | 512 pages (32 MB) | recomputed from the layout (about 1.5k pages, about 96 MB; confirm) |

Physical world is unchanged: 64×64 regions × 4 km.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| E0 Scale foundation | constants live in one place; `npm test` and build pass at the old values | 1 (done by planner) |
| E1 Kernel 2048² | `assembly/sim.ts` builds with 2048 grid, offsets generated from one layout table, memory sized from it; sim tests pass | 3 |
| E2 World 2 m | world gen, macro, materialize, roads, fauna/flora, interiors, store and delta use the new constants; world tests pass | 4 |
| E3 Full sim in chunks | rotation scheduler visits non-window chunks for full tile sim; tiered cadence by distance band; streamer tests pass | 3 |
| E4 UI and smoke | stream panel, world map show new cadence stats; `tools/smoke.sh` and phone viewport check | 2 |

## Open risks

- E3 is the hard part. Full tile sim of a non-resident chunk needs it in the kernel window, so each visit is a window shift plus an evict/admit cycle (already implemented for 512 strips; now 1024). Visit cost must be time-sliced across frames.
- The kernel memory layout hard-codes 228 offsets in `assembly/sim.ts`. E1 must generate them, not edit them by hand.
- Per-tick tile work is about 4× the current cost. Expect a lower max speed on the same hardware.

## Epic details

To be written before launch (each issue needs the exact file list and signatures after re-reading `assembly/sim.ts` offsets and `src/sim/streamer.ts` shift code).
