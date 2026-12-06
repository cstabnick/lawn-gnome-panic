# W4-4b: where the grade-break compression comes from

Spring as the vehicle sees it (`handling.ts vehicleConfig`: casual preset scaled by `spec.radius / REFERENCE_RADIUS`, geometric
suspension, then `tuneVehicle`): spring `k` about 32000 N/m x scale, travel 0.28 m x scale, bump damper 2400 N s/m, rebound
4800 N s/m (the `@lawn/vehicle` `PRESETS` values, scaled). The wheels have no mass; the front spring force is
`k x + c_bump * rate`, so at the foot of a 15 degree wall at 8 m/s the body's 2.1 m/s vertical speed change is taken by the
spring and the bump damper. The game already passes these numbers in, so they can be changed game-side.

Levers tried (probe `kink.probe.test.ts`, ride-on rampUp; the W4-4 state was compression 0.072):

| change | compression | front lift | pitchSpan |
|---|---|---|---|
| none | 0.072 | 0.004 | 0.263 |
| spring x1.3 | 0.068 | 0.021 | 0.283 |
| spring x1.6 | 0.065 | 0.032 | 0.309 |
| bump damper x0.6 | 0.083 | 0.006 | 0.283 |
| travel x1.3 | 0.072 | 0.003 | 0.263 |
| bump damper x1.4 | 0.064 | 0.003 | 0.262 |
| bump damper x1.6 (alone: hill bounce 0.058, rejected) | 0.062 | 0.003 | 0.262 |
| bump x1.4 + rebound x0.8 (chosen) | 0.064 | 0.003 | 0.263 |
| bump damper x2.5 | 0.062 | 0.001 | 0.262 |

A stiffer spring lowers compression but brings the wheel lift and pitch back, so it is rejected. The bump damper (compression
stroke only) lowers compression without either side effect and leaves rebound, spring rate, travel and static sag unchanged.

## Fix

`SUSPENSION_GAME = { bumpDamper: 1.4, reboundDamper: 0.8 }` in `src/simdrive.ts`, applied in `createChassis` after `vehicleConfig` (so `handling.ts` and its legacy-equality test are untouched). Bump x1.4 alone raises the smooth-hill bounce to 0.0511 (limit 0.05); rebound x0.8 brings it back (x1.5 or x1.6 bump fails even so). No shared package is touched.

## After (peak compression, m; baseline in brackets)

ride-on rampUp 0.064 (0.092), rampDown 0.063 (0.095); golf-cart rampUp 0.065 (0.095), rampDown 0.064 (0.098). All at most
0.7 of baseline (0.65 to 0.70; the test bound is 0.7). Front wheel lift 0.000 to 0.015 m (still at most half of baseline), pitchSpan 0.263 rad.
The rebound x0.8 also takes the smooth-hill bounce under its 0.05 limit; flat-ground and steady-slope tests are unchanged.
