# W4-4 slope driving

Goal: a vehicle climbs, descends and crosses a 15 degree slope without bouncing, sinking or surging.

| step | what | files |
|---|---|---|
| 1 probe | analytic strips and real-terrain strips driven on the sim and arcade chassis; numbers in `baseline.md` | `games/gnome-theft-auto/src/slope/` (`slopeTerrain.ts`, `slopeRig.ts`, `slope.probe.test.ts`, `slope.real.probe.test.ts`) |
| 2 cause | body spring read a steady climb as a bump; the chassis hopped at grade breaks | `baseline.md` "Cause" |
| 3 fix | `suspension.ts` climb high-pass (`SUSPENSION.climbSettle`); `simdrive.ts` `SIM_HUG` ground-follow | `suspension.ts`, `config.ts`, `simdrive.ts` |
| 4 tests | `slope.test.ts` (regression bounds) | `src/slope/slope.test.ts` |

Run: `npx vitest run src/slope` from `games/gnome-theft-auto`. Print the numbers: `npx vitest run src/slope/slope.probe --silent=false`.
