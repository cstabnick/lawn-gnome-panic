# Dead Grid: 2 m tiles, full tile sim in chunks

Status (update when merged):

- Done: 2 m tiles, kernel window 2048^2 with a re-laid-out memory map (generated from the old map, `src/sim/kernelLayout.test.ts` keeps the JS copies in sync), world generation at the new scale (regions 2048 tiles, chunks 1024, bands 32), the streamer at 2048, tiered population sweep over every chunk (`sweepDue`).
- Found and fixed along the way: herd hints were clamped to 1023 (animals spawned on water); kernel shift step was hard-coded to 512; loot block means divided by 64 (an 8x8 assumption).
- Done (rotation, E7): `WindowStreamer.visit(cx, cy)` runs full tile sim for a 2x2 chunk block outside the camera window: evict the window, `clearWindow()` in the kernel, admit the block, step 8 ticks, evict, restore the window. The scheduler visits one block every 16 sweeps, only blocks that are already generated (it prefetches the next one). Delta encoding runs in a module worker (`encodeWorker.ts`), so a visit waits only for copies and admits. Measured before this change: about 56 ms per chunk eviction, of which 51 ms was encoding; the worker removes that share, roughly halving the stall. The remaining admit work stays on the main thread.
- Not done: the visit still empties the camera window while it runs, so the world does not tick on the camera window for the length of a visit. Admit work is not on a worker. Full tile sim for every chunk is not reachable this way: the world has 16384 chunks, and generating each baseline takes about 1.4 s.
- Known costs: region creation about 6 s (terrain noise), chunk materialisation about 1.4 s, kernel per-tick work scales with cell count (4x the 1024 grid); measured 100 ticks at 811 agents on 2048^2 took about 0.45 s, not compared against 1024.
- Known gap: agent speeds, sight and interaction radii are in tiles and were not doubled, so agents cover half the physical distance per tick.

Original plan:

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
