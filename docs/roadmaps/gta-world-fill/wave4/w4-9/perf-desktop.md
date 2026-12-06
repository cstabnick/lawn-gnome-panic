# W4-9 perf, desktop tier (8 pooled lights)

`node tools/gta-perf.mjs http://localhost:8402/ --desktop --glowcars 8 --legs '<Turfton + Fells, 2 legs>' --query '&time=night&quality=high'` (new `--desktop` flag: 1280x800 @1x, no touch; tier pinned to `high`, so the pool is 8). 8 lowriders with underglow on a ring round the player, 40 m/s. Baseline = same build with `&nolights` (no pool; emissive glow stays). Runs interleaved pool, nolights, pool, nolights on one machine (headless Edge, a slow GPU: about 40 ms frames, so the numbers are GPU-bound, a worst case for per-fragment lights).

Avg frame ms, Turfton / Fells legs (Turfton is only about 45 frames, so noisy; Fells is about 315):

| Run | with pool (8) | without pool |
|---|---|---|
| 1 | 47.6 / 39.8 | 45.2 / 38.9 |
| 2 | 44.4 / 40.0 | 53.6 / 38.5 |
| mean | 46.0 / 39.9 | 49.4 / 38.7 |

Change: Turfton -7% (noise: the run-2 no-pool leg hitched), Fells +3.1%. Both within the 10% budget; the pool shows no measurable cost beyond noise. Draw calls are the same (about 1050-1180 avg) with and without.

Decision: keep `POOL_SIZE.high = 8`. No code change to the pool.
