# W4-12 vans gap: which seats sit against their own wall

From `../w4-12/seat-back.md` (`measureSeatBack`, ray straight back from the seat point at hip 0.30 / shoulder 0.67 / head 0.80). "Hip gap" is the ray distance to the nearest surface behind the hip. The torso is 0.24 m deep, so any hip gap under 0.24 means the torso already touches the wall at rest and the measured lean limit is 0 (floored at 0.12).

## Seats with a hip gap under 0.15 m (the brief's list)

| vehicle | seat z | hip gap | measured limit | why it is zero |
| --- | --- | --- | --- | --- |
| crepe-van | 0.76 | 0.13 | 0.00 | cab back wall |
| cone-van | 0.76 | 0.13 | 0.00 | cab back wall (same cab as the crepe van) |
| bin-lorry | 1.0 | 0.01 | 0.00 | cab back wall, seat point inside it |
| spoke-gondola | 0 | 0.07 | 0.00 | open gondola with no steering control, no wheel to keep in reach; not a van or cab, left alone |

## Hip gap 0.15 to 0.24 (limit 0 too, but past the brief's threshold)

| vehicle | hip gap | note |
| --- | --- | --- |
| shell-camper | 0.20 | the windscreen is 0.23 m in front of the rider at chest height and a surface at shoulder height appears 0.02 m behind once the seat moves forward 0.1; moving the seat does not help, needs a prefab change |
| ranger-buggy | 0.19 | open buggy, moving 0.15 forward would give a 0.32 limit; not a van, outside this gap |
| push-bike, mulch-spreader, bubble-mobile | 0.18, 0.24, 0.25 | open rides, outside this gap |

Fire-engine (hip gap 0.30, head limit 0.09) shares the bin lorry's cab wheel and keeps its seat.

## Moves (how far, and why that far)

Forward = toward the wheel (+z). Probed at seat dz 0..0.4 with the prefab at its spec scale; the wheel is a body variant in `src/driveGrips.ts`, so it moves with the seat to keep the reach (`driveGrips.test.ts`: every grip 0.6..1.6 arm lengths from its shoulder).

| vehicle | seat z | new hip gap | new limit | seatBack | wheel |
| --- | --- | --- | --- | --- | --- |
| crepe-van | 0.76 -> 0.96 (+0.20) | 0.33 | 0.21 | 0.12 -> 0.21 | `CREPE_WHEEL` z 0.56 -> 0.643 prefab (+0.15 world) |
| cone-van | 0.76 -> 0.86 (+0.10) | 0.23 | 0.00 | 0.12 (kept) | none: its own prefab ring (`steer` pivot) cannot move; +0.10 is the most that keeps the grips 0.6 arm lengths from the shoulders |
| bin-lorry | 1.0 -> 1.3 (+0.30) | 0.31 | 0.23 | 0.12 -> 0.23 | new `BIN_LORRY_WHEEL` z 0.839 prefab (+0.25 world); the fire engine keeps `LORRY_WHEEL` |

Cone van: a bigger move (0.15) gave a 0.14 limit but put the wheel 0.06 m from the pivot, and 0.25 and more hits the freezer-side surface at shoulder height.
