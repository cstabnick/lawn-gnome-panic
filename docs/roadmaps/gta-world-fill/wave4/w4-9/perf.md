# W4-9 perf

`node tools/gta-perf.mjs http://localhost:7601/ --glowcars 8 --legs '<Turfton + Fells, 2 legs>' --query '&time=night'` (390x844 @2x, 40 m/s, 8 lowriders with underglow on a ring round the player; new `--glowcars` flag). Baseline = same build with `&nolights` (no pool; the cars keep the emissive glow). Avg frame ms, Turfton / Fells legs.

| Pool (medium tier) | without pool | with pool | change |
|---|---|---|---|
| 4 lights | 15.7 / 15.7 | 21.9 / 18.3 | +39% / +17%: over budget |
| 2 lights | 14.7 / 15.1 | 15.1 / 15.4 | +3% / +2% |
| 2 lights, slower machine (other jobs running) | 38.0 / 34.6 | 37.6 / 30.5 | within noise |
| 1 light | 14.7 / 15.1 | 18.1 / 15.8 | noisy (first leg hitch) |

Every point light is paid per fragment by every lit material in a very large scene, so the phone count was lowered from 4 to 2.
Final `POOL_SIZE`: min 1, low 2, medium 2 (phone default), high 8 (desktop; measured at 1280x800, see perf-desktop.md). `?glowlights=N` overrides, `?nolights` turns the pool off.
The baseline is the same tree with the pool off, not a separate `gta-wave-3` checkout; the new halo and strips are in both runs.
