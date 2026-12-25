# W4-20 vehicle clearance: shell-camper, open rides, cone-van

Method as `../w4-12/seat-back.md`: `measureSeatBack` casts rays straight back (-z, x = seat x and +/-0.1) from the seat point at rig heights hip 0.30 / shoulder 0.67 / head 0.80, at the spec scale, every surface double-sided. New helper `measureAhead` (`src/anim/seatBackMeasure.ts`) casts the same rays forward (+z) and reports the first surface and the head clearance (ray distance minus the head sphere radius 0.17). Metres. "Hip gap" is the distance to whatever is behind the hip (the seat's own backrest counts).

## Before (measured on `gta-wave-3` c21a142b)

| vehicle | seat (x,y,z) | hip / shoulder / head gap behind | back limit | ahead of head (part hit) | head clearance |
| --- | --- | --- | --- | --- | --- |
| shell-camper | 0.324,0.558,0.846 | 0.20 / 0.34 / 0.34 | 0.000 (hip) | 0.47 (windscreen) | none: the head sits inside the 0.83 m deep glass block (z 0.49..1.31 world) |
| ranger-buggy | 0.256,0.496,-0.096 | 0.19 / none / 0.26 | 0.000 (hip) | none (open) | open, nothing ahead but the wheel (0.36 at the hip) |
| push-bike | 0,0.3,-0.6 | 0.18 / none / none | 0.000 (hip) | none (open) | open, handlebar 0.36 at the hip |
| bubble-mobile | 0,0.3,0 | 0.25 / 1.06 / 1.07 | 0.025 (hip) | 1.07 (shell) | 0.90 |
| cone-van | 0.32,0.38,0.86 | 0.23 / 0.23 / 0.23 | 0.000 (hip) | 0.47 (windscreen) | none: the head sits inside the glass block, as the camper (not in W4-20's brief; left) |

Every hip gap is already at or over the 0.15 m threshold of the vans gap. The lean limit stays 0 for any gap under the torso's own 0.24 m depth, which is what the seat moves below buy back.

## Changes

| vehicle | change | result |
| --- | --- | --- |
| shell-camper | glazing in `gta-shell-camper`: the 0.8 x 0.46 x 0.46 `windscreen` block becomes a 0.04 thick front pane at z 0.71 (y 0.57..0.93) plus a 0.02 thick `cab-glass` pane on each side (x +/-0.39, mirrored). Body, roof, curtains, dash and seat untouched | the front pane is 0.40 m ahead of the head: head clearance 0.23 m (was inside); the rear shoulder and head gap behind is unchanged at 0.34 |
| ranger-buggy | seat z -0.096 -> 0.004 (+0.10), the passenger seat with it; `seatBack` 0.12 -> 0.19 | hip gap 0.19 -> 0.29, back limit 0.000 -> 0.189; the wheel (a prefab `steer` pivot) is 0.26 m ahead at the hip and the driveGrips reach test passes |
| bubble-mobile | seat z 0 -> 0.05 (+0.05); `seatBack` 0.12 -> 0.21 | hip gap 0.25 -> 0.30, back limit 0.025 -> 0.211; the rim grips stay in reach |
| cone-van | prefab `stripe` 0.9 x 1.16 -> 0.98 x 1.2 (see below) | no z-fight pair |
| push-bike | not moved | see the reason below |

Reason (push-bike): the hip gap is already 0.18 m (at least 0.15), and the handlebar is a prefab `handle` pivot that cannot follow the seat. A +0.10 m move would give a 0.157 back limit but puts the grips 0.57 arm lengths from the shoulders (the reach test needs 0.6), and a +0.05 move only reaches a 0.000 limit (hip gap 0.23, under the torso depth), so the seat stays and `seatBack` stays at the 0.12 floor.

Reason (ranger-buggy), checked at +0.15 and +0.20: the back limit rises to 0.32 / 0.39 (no `seatBack` needed) but the wheel ends up 0.21 / 0.16 m ahead, too close for the hands; +0.10 is the largest that keeps the grips in reach.

Reason (bubble-mobile): +0.10 and more gives a limit past 0.45, but 0.05 is already 0.30 behind the hip; no more is needed, and the rim grips are fixed in the prefab.

Reason (cone-van): the seat was moved in W4-12 vans (hip gap 0.23, `../w4-12-vans/measure.md`); a further move puts the wheel in the rider's chest (0.00 m at +0.10). It stays.

## Cone-van z-fight

`npm run zfight -- "http://localhost:9301/?offline&no-intro&debug" --json` on a dev server of this branch (port 9301).

| | cone-van pairs | all pairs |
| --- | --- | --- |
| before | 1: `body` vs `stripe` (`gta-cone-van`), +x face, gap 0.036 world (0.02 prefab), fights beyond 246 m | 68 |
| after | 0 | 62 |

Fix: the `stripe` box was 0.02 proud of the body on its x faces, near the door slab (x 0.435..0.465). It is now 0.98 x 1.2 (0.05 proud of the body, 0.015 proud of the door), still wrapped round the body. No pair involving the cone-van or camper appears after. The other pairs differ between the two runs only in what the world had streamed in by the 8 s scan (the zero-turn lamp and the hat-rail pairs left; three `water-foam:river-upper` pairs came in), none involve a vehicle.

## Shots

`shots/before-shell-camper-side.png`, `shots/after-shell-camper-side.png`: the camper driven by the player, 390x844 at 2x, UI hidden, the showroom camera from the side-front. Before: the glass block washes over the whole cab, the head inside it. After: only the front pane (in front of the face and the wheel) and thin side panes remain.
