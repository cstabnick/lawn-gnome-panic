# W5-1 baseline: NPC cars through the player's stopped car

Probe: the 7x7 test grid, 64 cars wanted, the player's car stopped in a lane at (-2.5, 30), 120 s at 30 fps, real
`TRAFFIC` values (maxLive 20, liveRadius 150). Seeds 1, 2, 3. "Separation" = centre distance minus both car radii;
below 0 means the footprints overlap. A ghost is an off-screen stand-in car (`trafficSim.ts`).

## Before the fix (head 35d574b0)

| seed | worst ghost separation (m) | frames a ghost overlapped the player | worst live-car separation (m) | frames a live car overlapped | max live NPCs |
|---|---|---|---|---|---|
| 1 | -2.76 | 37 | -0.37 | 36 | 20 |
| 2 | -2.24 | 13 | -0.25 | 34 | 20 |
| 3 | -2.08 | 10 | -0.50 | 67 | 20 |

A ghost at -2.76 m has its centre almost on the player's car: it drove straight through. Ghosts never queued
(0 frames stopped within 12 m).

The live-car overlaps (up to 0.5 m of the radius circles) are a live car crawling round the stopped car at 2 to 7 m/s
(`blockerAhead` pass-around); they are circle brushes, not drive-throughs, and are the same after the fix. Not changed.

## After the fix

Ghost separation never below +1.0 m in any seed (0 overlap frames); max live NPCs 20; ghosts queue behind the car
(seed 3: 549 ghost-frames stopped within 12 m). Live-car brushes unchanged (-0.33 to -0.50 m).
