# GTA rig and seated weight

Goal: gnomes' arms stop clipping into their torso, seated riders lurch forward when their vehicle brakes then settle back, and walking gnomes sway a little.

Cut: three small, file-disjoint changes. The whole epic is about 150 lines over a handful of files that all share one contract (`ARM_X`, `RideInfo.speed`, two config constants), so the lead did it in one pass instead of paying for worker round trips.

| Epic | Done when | Issues |
|---|---|---|
| 1 | build, `npm test -w packages/gnome`, `npm test -w games/gnome-theft-auto`, smoke | 3 (below) |

## Issue 1: arms clear the torso
- `packages/gnome/src/model.ts`: shoulder pivot `ARM_X = 0.30` (was 0.27: the hanging arm's inner face at 0.22 was inside the torso, radius up to 0.24).
- `games/gnome-theft-auto/src/anim/armClear.ts`: `armPenetration`, `clampArmZ` (tucked-in rows rest against the torso).
- `games/gnome-theft-auto/src/anim/animator.ts` `applyPose`: clamps arm z through `clampArmZ`.
- `games/gnome-theft-auto/src/anim/armClear.test.ts`: every pose row, applied through `applyPose`, keeps both arms clear.

## Issue 2: seated weight
- `anim/seatWeight.ts`: `stepSeatWeight(state, decelMs2, dt) -> lean`, an under-damped spring; `anim/seatWeight.test.ts`.
- `config.ts`: `SEAT_LEAN_MAX` (0.2 rad), `SEAT_LEAN_FULL_DECEL`.
- `anim/rideAuto.ts`: `RideInfo.speed` (optional); after the ride pose, the rig pitches by the lean about the feet; fed by `player.ts`, `traffic.ts`, `remotes.ts`. Feet and seat height unchanged.

## Issue 3: walk sway
- `packages/gnome/src/model.ts`: `WALK_SWAY` (0.04 rad side to side, one sway per two steps) and `WALK_LEAN` (0.03 rad), added to `rig.rotation` as a delta so poses set by other systems are kept. No new mesh or bones.

## Not done
Procedural get-in animation, NPC route following, profiler, Safari.
