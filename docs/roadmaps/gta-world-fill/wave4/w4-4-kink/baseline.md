# W4-4 kink: baseline and result

Probe: `games/gnome-theft-auto/src/slope/kink.probe.test.ts` (`npx vitest run src/slope/kink.probe --reporter=verbose`),
driving the 30 m 15 degree test ramp at an 8 m/s speed hold on the sim chassis. `rampUp` = flat to 15 degrees at the foot,
then the crest at 30 m; `rampDown` = the same ramp driven the other way. Per-wheel lift = how far the wheel's lowest point
at full droop is above the ground while it is off the ground; compression = the largest wheel spring compression minus its
median; pitchSpan = peak-to-peak chassis pitch (a 15 degree grade change is 0.262 rad by itself).

## Before any change

| vehicle, scenario | lift FL / FR / RL / RR (m) | frames off ground | compression (m) | pitchSpan (rad) | bounce (m) |
|---|---|---|---|---|---|
| ride-on rampUp | 0.044 / 0.044 / 0 / 0 | 9 / 9 / 0 / 0 | 0.092 | 0.265 | 0.086 |
| ride-on rampDown | 0.066 / 0.066 / 0 / 0 | 8 / 8 / 0 / 0 | 0.095 | 0.264 | 0.095 |
| golf-cart rampUp | 0.041 / 0.041 / 0 / 0 | 9 / 9 / 0 / 0 | 0.095 | 0.264 | 0.081 |
| golf-cart rampDown | 0.062 / 0.062 / 0 / 0 | 8 / 8 / 0 / 0 | 0.098 | 0.263 | 0.089 |

The pitch has no spike: its span is the grade change.

## Cause

Not a stale probe: `VehicleController.step` casts each wheel's ray from the mount at the start of the tick and the lift
lasts 8 to 9 ticks, not one. Not a stiff rest length or damper either: the wheels have no mass, the wheel position is
the ray distance, so a ground that drops away leaves the wheel off the ground at once whatever the rebound damper is.

It is the body's vertical speed. At the crest the body still carries the old grade's climb rate (2.1 m/s) while the
ground has levelled, so the front pair leaves it; at the foot the body must be accelerated to 2.1 m/s through the front
springs (compression 0.17 against 0.078 at rest). `simdrive.ts applyAir` already eased the body's vertical speed toward the
ground's (`SIM_HUG`) but only after a wheel was off the ground, with the ground's rate taken 0.1 s ahead of the centre of
mass, and it eased at 12 per second.

## Fix (`simdrive.ts`, `SIM_HUG`)

The easing runs every frame (not only with a wheel up), the ground's rate is the mean grade under the two axles
(read over +-0.3 m) times the ground speed, `rate` 12 to 18 per second. Steady slopes are untouched (body already at
the ground's rate), flat terrain is skipped (`terrainFlat`). Tried and dropped: a pitch-follow torque (no gain), an axle
look-ahead of 0.05 to 0.2 s (bounce 0.11 to 0.23), rates of 22 to 40 per second (the chassis rings, lift returns).

## After

| vehicle, scenario | lift front pair (m) | frames off ground | compression (m) | pitchSpan (rad) | bounce (m) |
|---|---|---|---|---|---|
| ride-on rampUp | 0.004 | 6 | 0.072 | 0.263 | 0.072 |
| ride-on rampDown | 0.015 | 4 | 0.071 | 0.263 | 0.081 |
| golf-cart rampUp | 0.000 | 4 | 0.074 | 0.263 | 0.073 |
| golf-cart rampDown | 0.009 | 2 | 0.073 | 0.263 | 0.081 |

Wheel lift is down 77 to 100 percent (halved: yes). Body compression is down 22 to 25 percent (halved: no). The rest of it
is the front spring taking the foot of a 15 degree wall at 8 m/s, in the shared `@lawn/vehicle` spring and damper
(bump damper 2400 to 4200 N s/m); changing it would change every game, so it stays.
