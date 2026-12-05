# NPC route following: probe results (W2-1)

Probe: `games/gnome-theft-auto/src/routeFollow.probe.test.ts` (from `games/gnome-theft-auto`: `npx vitest run src/routeFollow.probe --silent=false`).
It builds the whole world, plans a node route with `planRoute` between the road nodes nearest two points, spawns one NPC car on it with
`traffic.spawnConvoy` (no other traffic) and steps `traffic.update` at 30 Hz with the focus following the car (so the sim chassis is on).
Lateral error is the distance from the car to the planned lane line (each segment offset by `laneOffset` to the right), worst over the drive.
A stuck event is speed under 1 m/s for over 3 s before the car is within 14 m of the end. Limits: error under 4 m, 0 stuck, reached.

## Before and after

The baseline run (before any change) passed every route, so no steering change was made: before and after are the same code.
`handling.ts` and `traffic.ts` are untouched.

| Route | Length | ride-on err | zero-turn err | combine err | stuck (all kinds) | reached |
|---|---|---|---|---|---|---|
| City: west end (-120,-120) to the east shops (120,60), 8 nodes | 420 m | 1.52 m | 1.51 m | 2.73 m | 0 | yes |
| Ring Road: ring-nw (-346,-171) to ring-se (200,400), 32 nodes | 1061 m | 1.82 m | 1.83 m | 3.30 m | 0 | yes |
| Country road: (0,250) to Cloverfield Farms (40,570), 12 nodes | 358 m | 1.71 m | 1.72 m | 2.26 m | 0 | yes |

The worst points are at corners (the fillet arc cuts the lane corner; the combine's wide turn radius gives its larger figure). The combine's
3.30 m at a sharp Ring Road bend (-399,-1) is the closest to the 4 m limit.

## Not covered

These are lane paths on the road graph, not the HUD route (`route.ts`, which draws the player's waypoint line and does not steer NPCs).
Other traffic and the player were absent, so the blocker, pull-out and wedge-reverse logic did not run. Skyway deck routes were not driven.
