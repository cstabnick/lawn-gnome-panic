# W5-6 pop rest: probe

## pot-rod

Seat [0,0.39,-0.08], worst one-frame step 0.203 m (enter) at angle 0, frame 90.

Body boxes (vehicle-local min / max):

- [-0.3,0.262,-0.785] / [0.3,0.33,0.765]
- [-0.477,0.35,-0.585] / [-0.3,0.65,0.215]
- [0.3,0.35,-0.585] / [0.473,0.65,0.215]
- [-0.3,0.65,-0.735] / [0.3,0.91,-0.48]
- [0.3,0.8,-0.735] / [0.623,0.91,0.315]
- [-0.527,0.65,-0.735] / [-0.3,0.8,0.315]
- [0.3,0.65,-0.735] / [0.523,0.8,0.315]
- [-0.577,0.8,-0.735] / [-0.3,0.91,0.315]

| frame | local x | hips y | local z | posture |
|---|---|---|---|---|
| 84 | -0.79 | 0.840 | -0.08 | upright |
| 85 | -0.77 | 0.860 | -0.08 | upright |
| 86 | -0.76 | 0.880 | -0.08 | upright |
| 87 | -0.74 | 0.901 | -0.08 | upright |
| 88 | -0.72 | 0.922 | -0.08 | upright |
| 89 | -0.70 | 0.943 | -0.08 | upright |
| 90 | -0.58 | 1.146 | -0.08 | upright |
| 91 | -0.57 | 1.150 | -0.08 | upright |
| 92 | -0.55 | 1.156 | -0.08 | upright |
| 93 | -0.52 | 1.162 | -0.08 | upright |
| 94 | -0.49 | 1.131 | -0.08 | upright |
| 95 | -0.45 | 1.101 | -0.08 | upright |
| 96 | -0.42 | 1.073 | -0.08 | upright |

## snail-coach

Seat [0,1.04,1.5], worst one-frame step 0.164 m (exit) at angle 0, frame 20.

Body boxes (vehicle-local min / max):

- [-1.32,0,-2.5] / [1.346,0.9,2.53]
- [-1.169,1.2,-2.5] / [1.195,2.6,0.77]
- [-0.867,2.6,-1.393] / [0.893,3.78,0.77]
- [0.3,1.2,0.77] / [1.195,2.56,2.58]
- [-1.169,1.84,0.77] / [0.3,2.56,2.58]
- [0.3,0.9,-2.5] / [1.245,1.2,2.53]
- [-1.169,1.84,1.574] / [0.34,2.56,2.329]
- [-1.169,0.98,-2.5] / [-0.3,1.2,1.6]

| frame | local x | hips y | local z | posture |
|---|---|---|---|---|
| 14 | -0.24 | 1.372 | 1.56 | upright |
| 15 | -0.28 | 1.369 | 1.57 | upright |
| 16 | -0.32 | 1.366 | 1.58 | upright |
| 17 | -0.36 | 1.363 | 1.59 | upright |
| 18 | -0.40 | 1.359 | 1.60 | upright |
| 19 | -0.45 | 1.345 | 1.61 | upright |
| 20 | -0.44 | 1.181 | 1.81 | upright |
| 21 | -0.51 | 1.166 | 1.80 | upright |
| 22 | -0.55 | 1.152 | 1.78 | upright |
| 23 | -0.60 | 1.138 | 1.77 | upright |
| 24 | -0.64 | 1.124 | 1.76 | upright |
| 25 | -0.68 | 1.111 | 1.77 | upright |
| 26 | -0.72 | 1.098 | 1.78 | upright |

## Cause and fix

- pot-rod (enter, frame 90): the plan arrives at the rim wall (0.91 m high) and the lookahead asks what lift that point needs. The solver answers "none" because backing off 0.2 m along the route is cheaper than lifting 0.65 m, but the body is already lifted and cannot back off, so the real solve snaps from 0.45 to 0.65 m up. Fix: for pot-rod the lookahead asks for the lift alone (`LIFT_KINDS`, `liftOnly` in `solveBody`), and the lift closes no faster than 1.5 m/s (`BAR_KINDS`), because the clamp that closes the offset at the end of the climb ran at 2.5 m/s and dropped the body in one frame.
- snail-coach (exit, frame 20): the straight line from the seat to the door runs through the window sill box; the only clear spot is 0.2 m to the side (the door gap), which the solver reached in one frame. Fix: the plan's hips swing 0.3 m sideways along vehicle z over the first 0.5 m out of the seat (`DOOR_SWING`, `hipsLocal` in `mount.ts`), zero at the seat, so the seat points and the seated pose do not move.

## After

Worst one-frame hips step over 8 angles in plus one exit: pot-rod 0.036 m (was 0.203), snail-coach 0.036 m (was 0.164). The fixes are keyed by kind, so other kinds run the same code as before.
