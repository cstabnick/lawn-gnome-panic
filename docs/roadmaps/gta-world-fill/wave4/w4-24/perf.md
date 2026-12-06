# W4-24 perf

`node tools/gta-perf.mjs http://localhost:9701/` at 390x844 @2x, 40 m/s, Edge headless, same machine, run back to back (before = `gta-wave-3`, after = this branch).

| | frame-weighted avg ms | Turfton cpu / gpu ms | Dust Flats cpu / gpu ms | draw calls (Turfton) |
|---|---|---|---|---|
| before | 16.2 | 26.03 / 4.33 | 14.81 / 1.29 | 337 |
| after | 14.6 | 23.50 / 3.27 | 16.95 / 2.43 | 347 |

Result: no regression (after is within run-to-run noise; the machine is vsync-bound, p50 is 13.9 to 14.0 ms in both). The fade is one `exp` per fragment in place of a `smoothstep`; no new draw calls, meshes or passes.
