# W4-12 gap: seat back per vehicle

Open question after W4-12: is the driving style's own pose (`drive-lean-cool` -0.2, `drive-casual` -0.12, `drive-elbow-out` -0.08) pushing the body through the seat back, which depends on each vehicle's seat-back distance?

## How it was measured

`src/anim/seatBackMeasure.ts` (`measureSeatBack`) builds each vehicle's prefab at its spec scale and casts rays straight back (-z, at x = seat x and +/-0.1) from the seat point (the rig pivot, at the feet) at three rig-space heights: hip (0.30, torso cone radius 0.24), shoulder (0.67, 0.18) and head (0.80, sphere radius 0.17). A body point at height `y` and depth `r` behind the pivot reaches a surface `d` metres behind after the rig rotates back by `asin(d / hypot(r, y)) - atan2(r, y)`. The smallest of the three is the vehicle's limit. Surfaces from every mesh count (double-sided), so a cab wall counts as a seat back. Only ground vehicles with a seat are measured (no aircraft, boats or standing rides).

Rule for `VehicleSpec.seatBack` (radians, positive = backward): absent when the limit is 0.3 rad or more (nothing close behind); otherwise the limit, floored at 0.12 (a vehicle whose geometry already touches the rider at rest cannot be made upright, and 0.12 leaves `drive-casual` alone). `seatBackMeasure.ts` and `seatBack.test.ts` keep the values honest: change a prefab and the test says the number is stale.

## Table

Gaps are ray distances in metres at hip/shoulder/head. "Own style" is the player's ride (the vehicle's own driving style) accelerating 0 to 10 m/s in 3 s, "npc worst" the worst of 16 seeds with the npc style pick (any of casual, elbow-out, sing-along, lean-cool). Lean = most backward `rig.rotation.x`, rad, before the clamp / after. Over = before the fix it exceeded the limit.

| vehicle | seat (x,y,z) | gaps h/s/head | measured limit | seatBack | own style | npc worst | over before |
| --- | --- | --- | --- | --- | --- | --- | --- |
| push-bike | 0,0.3,-0.6 | 0.18/none/none | 0.000 (hip) | 0.12 | 0.085 / 0.085 | 0.230 / 0.120 | npc |
| ride-on | 0,0.42,-0.52 | 0.33/0.33/0.33 | 0.213 | 0.21 | 0.200 / 0.200 | 0.200 / 0.200 | no |
| zero-turn | 0,0.45,-0.45 | 0.38/0.38/0.38 | 0.267 | 0.26 | 0.085 / 0.085 | 0.230 / 0.230 | no |
| combine | 0,3.4,0.45 | 0.90/0.90/0.90 | 0.896 | none | 0.000 / 0.000 | 0.000 / 0.000 | no |
| lowrider | 0,0.44,-0.52 | 0.36/0.36/0.36 | 0.251 | 0.25 | 0.230 / 0.230 | 0.230 / 0.230 | no |
| boot-float | 0,1.48,2.64 | 0.36/0.24/0.27 | 0.089 (shoulder) | 0.12 | 0.140 / 0.120 | 0.145 / 0.120 | yes |
| snail-coach | 0,1.04,1.5 | none | none | none | 0 / 0 | 0 / 0 | no |
| mulch-spreader | 0,0.9,0.08 | 0.24/0.45/0.59 | 0.000 (hip) | 0.12 | 0.085 / 0.085 | 0.230 / 0.120 | npc |
| hoa-van | 0,0.94,0.63 | none | none | none | 0 / 0 | 0 / 0 | no |
| taxi | 0.45,0.36,-0.2 | 2.00/2.00/1.34 | 0.896 | none | 0.165 / 0.165 | 0.165 / 0.165 | no |
| pot-rod | 0,0.39,-0.08 | 0.53/none/none | 0.896 | none | 0.165 / 0.165 | 0.165 / 0.165 | no |
| lawn-roller | 0,0.75,-0.48 | none | none | none | 0 / 0 | 0 / 0 | no |
| teacup-trundler | 0,0.3,0 | 0.56/none/none | 0.896 | none | 0.140 / 0.140 | 0.145 / 0.145 | no |
| barrow-buggy | 0,0.48,-0.15 | 0.38/none/none | 0.805 | none | 0.200 / 0.200 | 0.200 / 0.200 | no |
| bubble-mobile | 0,0.3,0 | 0.25/1.06/1.07 | 0.025 (hip) | 0.12 | 0.200 / 0.120 | 0.200 / 0.120 | yes |
| golf-cart | 0.42,0.72,-0.3 | 0.42/0.42/0.42 | 0.323 | none | 0.200 / 0.200 | 0.200 / 0.200 | no |
| spoke-gondola | 0,0.18,0 | 0.07/0.95/0.99 | 0.000 (hip) | 0.12 | 0.000 / 0.000 | 0.018 / 0.018 | no |
| euro-hatch | 0.27,0.4,-0.14 | 0.62/0.25/0.47 | 0.110 (shoulder) | 0.12 | 0.000 / 0.000 | 0.000 / 0.000 | no (forward style) |
| deux-pots | 0.27,0.41,-0.2 | 0.82/0.17/0.60 | 0.000 (shoulder) | 0.12 | 0.140 / 0.120 | 0.145 / 0.120 | yes |
| wespa | 0,0.58,-0.16 | none | none | none | 0.230 / 0.230 | 0.230 / 0.230 | no |
| dirt-bike | 0,0.58,-0.19 | none | none | none | 0.085 / 0.085 | 0.230 / 0.230 | no |
| baguette-trike | 0,0.6,0.12 | 0.68/none/none | 0.896 | none | 0.165 / 0.165 | 0.165 / 0.165 | no |
| crepe-van | 0.32,0.38,0.96 | 0.33/0.33/0.33 | 0.213 | 0.21 | 0.200 / 0.120 | 0.200 / 0.120 | yes |
| ranger-buggy | 0.256,0.496,-0.096 | 0.19/none/0.26 | 0.000 (hip) | 0.12 | 0.085 / 0.085 | 0.230 / 0.120 | npc |
| shell-camper | 0.324,0.558,0.846 | 0.20/0.34/0.34 | 0.000 (hip) | 0.12 | 0.085 / 0.085 | 0.230 / 0.120 | npc |
| cone-van | 0.32,0.38,0.86 | 0.23/0.23/0.23 | 0.000 (hip) | 0.12 | 0.085 / 0.085 | 0.230 / 0.120 | npc |
| bin-lorry | 0.3,0.5,1.3 | 0.31/0.35/0.35 | 0.230 | 0.23 | 0.200 / 0.120 | 0.200 / 0.120 | yes |
| fire-engine | 0.3,0.5,1 | 0.30/0.24/0.24 | 0.094 (head) | 0.12 | 0 / 0 | 0 / 0 | no (forward style) |

(tea-tray-sled has no seat back, a nominal 0.085 / 0.230 and no limit.)

## Update: vans gap

The crepe-van, cone-van and bin-lorry seat points were moved forward (`../w4-12-vans/measure.md`); their rows above carry the new seat, gaps and `seatBack` (their own-style, npc-worst and over-before columns are from before the move). Still at the floor: shell-camper (hip gap 0.20), ranger-buggy, push-bike, mulch-spreader, bubble-mobile, spoke-gondola.

## Findings

- **The lowrider is not over its limit.** Its seat back (the ride-on mower's seat post) is 0.36 m behind the rider at head height, a limit of 0.25 rad. Its style pose peaks at 0.23 rad (-0.2 plus 0.03 sway) with or without the W4-12 cap, so it keeps its pose, unchanged. The head clears the seat back by about 2 cm at the peak (see `shots/gap-after-lowrider-side.png`).
- Ten vehicles lean back further than their seat back allows for a player or a npc driver: for the player, boot-float, deux-pots, bubble-mobile, crepe-van and bin-lorry (their own style, 0.14 to 0.20 rad against 0.12); for npc drivers (any style, so up to the lean-cool 0.23), also push-bike, mulch-spreader, ranger-buggy, shell-camper and cone-van. After the clamp every one is at or under its limit.
- Vans and cabs (crepe-van, cone-van, bin-lorry, shell-camper) measure 0 at the hip: the cab wall is closer than the torso's own back at rest, so the seat point sits slightly inside the interior geometry. Leaning cannot fix that, which is why the floor is 0.12 and not 0. Moving those seats is a separate job (the seat points belong to W4-13's climb and the prefabs).
- Forward lean (braking, white knuckles, sleepy) is untouched, and flat cruising matches the style's own pose except where the style was over the limit.
- Shots, 390x844 at 2x, the lowrider accelerating, camera from the side: `shots/gap-before-lowrider-side.png` (no `seatBack`), `shots/gap-after-lowrider-side.png` (`seatBack` 0.25: the same pose), `shots/gap-tight-0.12-lowrider-side.png` (a 0.12 limit forced, to show the clamp biting).
