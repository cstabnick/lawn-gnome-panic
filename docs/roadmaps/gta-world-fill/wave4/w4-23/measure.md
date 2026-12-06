# W4-23 cone-van windscreen

Method as `../w4-20/measure.md`: `measureAhead` and `measureSeatBack` (`src/anim/seatBackMeasure.ts`) cast rays from the seat point at the rig's hip, shoulder and head heights, every surface double-sided, head sphere radius 0.17. Metres, world scale.

## Before (`gta-wave-3` 009d3cfb)

| vehicle | seat (x,y,z) | hip gap behind | ahead of head (part) | head clearance |
| --- | --- | --- | --- | --- |
| cone-van | 0.32, 0.38, 0.86 | 0.23 (0.23 / 0.23 / 0.23 at hip, shoulder, head), back limit 0.000 | 0.472 (windscreen: the ray starts inside the block and hits its far face) | none: the head sits inside the 0.4 deep glass block (prefab z 0.34..0.74, seat z 0.42), the clearance of 0.30 the helper prints is to the exit face |

The hip gap is already over the 0.15 m threshold (W4-12 vans moved the seat), so the seat does not move.

## Change

`gta-cone-van` in `packages/prefabs/src/catalog/gta-living-rides.ts`: the `windscreen` block 0.8 x 0.31 x 0.4 at z 0.54 becomes a 0.04 thick front pane (0.8 x 0.31 x 0.04 at z 0.71, y 0.43..0.74, so it does not share a face with the nose top at y 0.42) plus a 0.02 thick `cab-glass` pane each side (x +/-0.40, mirrored). Body, nose, roof, dash, stripe (W4-20) untouched.

## After

| vehicle | ahead of head | head clearance | hip gap |
| --- | --- | --- | --- |
| cone-van | 0.382 (front pane near face) | 0.212 (was: inside the glass) | 0.23, unchanged |

zfight: no pair for the van after the fix (a first try with the front pane at z 0.70 and the side pane 0.4 long flush with the roof rear made `windscreen`/`dash` and `cab-glass`/`cab-roof` pairs; moved to z 0.71 and a 0.38 long side pane). Total pairs 64 in this run, none a vehicle; the W4-20 camper pair count stays 0.

## Shots

`shots/before-cone-van-{front,side}.png`, `shots/after-cone-van-{front,side}.png`: the van driven by the player, 390x844 at 2x, UI hidden, showroom camera 7 m out.

The after shots were taken with the front pane at z 0.70 (0.01 m behind the final z 0.71); the look is the same.
