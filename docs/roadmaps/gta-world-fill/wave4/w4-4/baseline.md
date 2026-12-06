# W4-4 slope driving: baseline (before any fix)

Probe: `games/gnome-theft-auto/src/slope/slope.probe.test.ts` (analytic strips, `slopeTerrain.ts`) and `slope.real.probe.test.ts`
(60 m strips of the real terrain of 12 to 15 degrees mean grade, found by scanning the grid). Driver: a proportional
speed hold at 8 m/s (throttle = 0.35 + 0.6 * error), steering back onto the strip heading, 60 Hz. Vehicles: `ride-on`
and `golf-cart` (different chassis), on the sim chassis (the player's: `stepSimDrive`) and the arcade chassis
(`stepVehicle`, traffic and the Arcade mode).

Metrics (m, m/s): bounce = peak-to-peak of the body height above the mean ground under its two axles (0.6 m either side of the centre); vyDev = standard deviation of
the body's vertical speed minus the ground's; speedDev / speedEnd = standard deviation / mean of the forward speed
on the incline; sink = how far the lowest height fell under the median; wheels = fewest wheels touching in a frame
(sim); heaveMean = the mesh body spring's mean offset (`suspension.ts`, fed as `vehicles.ts` feeds it).

## Analytic strips, ride-on, sim chassis

| scenario | bounce | vyDev | speedDev | speed | sink | wheels | heaveMean |
|---|---|---|---|---|---|---|---|
| flat | 0.000 | 0.000 | 0.000 | 8.38 | 0.000 | 4 | 0.000 |
| 15 deg up (steady) | 0.000 | 0.000 | 0.000 | 8.20 | 0.000 | 4 | -0.016 |
| 15 deg down (steady) | 0.000 | 0.000 | 0.000 | 8.56 | 0.000 | 4 | +0.016 |
| 15 deg across | 0.000 | 0.000 | 0.000 | 8.39 | 0.000 | 4 | 0.002 |
| ramp foot (flat to 15 deg) | 0.140 | 0.122 | 0.020 | 8.20 | 0.048 | 0 | -0.005 |
| ramp crest (15 deg to flat) | 0.165 | 0.134 | 0.053 | 8.54 | 0.056 | 0 | +0.005 |
| smooth hill (flank 15 deg) | 0.030 | 0.004 | 0.130 | 8.37 | 0.009 | 4 | 0.000 |

The golf-cart rows match within 10% (ramp foot 0.128 / 0.165, crest 0.158 / 0.175, wheels 2).
Arcade chassis: bounce, vyDev and sink are 0 everywhere (it snaps to the ground); speedDev 0.09 to 0.13 on downhills
(0.00 to 0.04 uphill); heaveMean -0.017 up, +0.017 down.

## Real terrain, sim chassis, 60 m strips (ride-on; golf-cart within 10%)

| strip | dir | bounce | vyDev | sink | wheels | heaveMean |
|---|---|---|---|---|---|---|
| s0 (rough, local grade 0.04 to 0.34) | up | 0.056 | 0.075 | 0.007 | 2 | -0.013 |
| s0 | down | 0.083 | 0.114 | 0.029 | 2 | +0.013 |
| s1 | up / down | 0.035 | 0.034 / 0.036 | 0.033 | 4 | -0.013 / +0.012 |
| s2 (smooth) | up / down | 0.009 / 0.014 | 0.012 / 0.011 | 0.003 | 4 | -0.015 / +0.014 |
| s3 | up / down | 0.039 / 0.043 | 0.039 / 0.036 | 0.017 / 0.034 | 4 | -0.015 / +0.015 |

Speed on the real strips: 8.2 up and 8.5 down (speedDev 0.01 to 0.05).

## Cause

- A steady 15 degree strip, up, down or across, is smooth on the sim chassis. Per-wheel ground casts mean the cause
  is not (a) single-point ground sampling, and the speed does not drift (not (b): up 8.2, down 8.5 against 8.4 flat),
  and no sink on the downhill (not (c): sink 0.000).
- Every bounce appears where the grade changes (ramp foot and crest, rough strip s0): the wheel contact count drops to
  0 to 2 and the body hops 5 to 17 cm, with a vertical speed error of 0.08 to 0.13 m/s. At a grade break at 8 m/s the
  chassis is thrown off the ground like a jump: its extra airborne pull (`SIM_AIR`) is the same as for a ramp jump.
- Second, smaller fault: the mesh body spring (`suspension.ts`) adds `-dy * bumpToHeave` every frame, so a constant
  climb is treated as a constant bump: the body sits 1.3 to 1.7 cm low going uphill and high going downhill.

## After the fix (same probes)

Two changes: `suspension.ts` ignores the steady part of the ground's climb rate (`SUSPENSION.climbSettle`, 0.4 s average),
and `simdrive.ts` `applyAir` eases the body's vertical speed toward the ground's while a wheel is off the ground close
to it (`SIM_HUG`: gap under 0.45 m, relative speed under 3 m/s, 12 per second). A pull-down instead of the easing was
tried first and made the landing harder (vyDev 0.34), so it was dropped.

| scenario (ride-on, sim) | bounce before / after | vyDev before / after | sink | heaveMean before / after |
|---|---|---|---|---|
| steady 15 deg up / down / across | 0 / 0 | 0 / 0 | 0 / 0 | -0.016, +0.016, 0.002 / 0.000 |
| ramp foot | 0.140 / 0.086 | 0.122 / 0.096 | 0.048 / 0.048 | -0.005 / 0.000 |
| ramp crest | 0.165 / 0.095 | 0.134 / 0.099 | 0.056 / 0.056 | +0.005 / 0.000 |
| real strip s0 up / down | 0.056 / 0.048, 0.083 / 0.079 | 0.075 / 0.078, 0.114 / 0.116 | 0.005, 0.027 (same) | -0.013, +0.013 / 0.000 |

Speed variation was never a fault: the speed on a steady slope is steady (speedDev 0.000), up 8.2 and down 8.6 m/s against
8.4 flat for a 8 m/s hold, so there was nothing to fix and `slope.test.ts` pins it. Not fixed: sink at a grade break
(the body compresses 5 cm when the front wheels meet the new grade; it is the suspension, `@lawn/vehicle`), and a hard
15 degree kink at 8 m/s still lifts a wheel pair (it is a 15 degree wall; the real terrain's grade changes are smooth
and bounce 1 to 4 cm).
