# W4-12 repro: seated body goes back through the seat on acceleration

Probe: `games/gnome-theft-auto/src/anim/seatThrough.test.ts`. It uses the real `createPlayer`: runs the mount sequence
(`beginMount` / `stepMount` / `drawMount`) to the end, then `updateRiding` for 5 s while the vehicle speed ramps 0 to
10 m/s over 3 s (60 fps), and records the rig's `rotation.x` (negative = leaning back into the seat back). "Back cm" is
the head's distance behind the hips, `0.9 * sin(lean)`.

## Numbers BEFORE the fix

Most backward rig.rotation.x (frame it happens on, steady value once speed is constant), against the same ride standing still.

| vehicle | driving style | standing still | accelerating | frame | settled at 10 m/s | head back |
| --- | --- | --- | --- | --- | --- | --- |
| golf-cart, ride-on | drive-casual (-0.12) | -0.120 | **-0.205** | 31 | -0.120 | 18 cm |
| lowrider, wespa | drive-lean-cool (-0.2) | -0.230 | **-0.310** | 134 | -0.199 | 27 cm |
| taxi, pot-rod | drive-elbow-out (-0.08) | -0.080 | -0.165 | 31 | -0.080 | 15 cm |
| hoa-van, euro-hatch | white-knuckle (+0.3) | none (leans forward) | none | - | +0.300 | 0 |

The backward lean is well over 0.1 rad, so it is the seat lean path (not some other body motion).

## Hypotheses

1. **Entry speed term leaks into the seated pose: rejected.** `solveEnterSignals` returns early once `seated > 0`, with
   `body = lean + ENTER_SPEED_LEAN * speedK * active + CLIMB_TUCK * climb`. The sequence ends the frame it is seated, and
   `endMount` (`pose.last`) cancels the layer. The first riding frame reads rotation.x = -0.01, and the lean afterwards
   follows the vehicle speed only.
2. **`rideAuto` `base` bookkeeping accumulates: rejected.** The trace is flat while the speed is flat (golf cart: -0.2000
   every 15 frames from frame 75 to 180) and returns to the style's own pose after the ramp (-0.12). No growth, also with
   the walk sway left in the rig (`model.update` adds sway deltas to rotation.x; they decay in under half a second).
3. **Seat lean sign or size: sign and size are right, but they stack.** Acceleration gives the intended small backward
   lean (backFraction 0.4 of SEAT_LEAN_MAX = -0.08, plus a -0.005 spring overshoot). `rideAuto` then adds it on top of
   the driving style's own resting body pose, which for `drive-casual` is -0.12, `drive-lean-cool` -0.2 and
   `drive-elbow-out` -0.08. Nothing limits the sum, so a lowrider driver ends 0.31 rad back (27 cm of head travel, past
   the seat back) and a golf cart driver 0.205.

## Confirmed cause

`src/anim/rideAuto.ts`: the seat-weight lean is added to `base` (the style's pose) without a limit on the total
backward angle.

## Fix

Limit what the seat adds: the seat may push the body back only until the whole rig reaches `-SEAT_LEAN_MAX`. If the
driving style is already further back than that, the seat adds nothing more backward (it never pulls the style forward).
Forward lean on braking is unchanged.
