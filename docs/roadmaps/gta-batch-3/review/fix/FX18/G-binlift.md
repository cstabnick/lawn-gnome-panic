Epic: FX18 Jobs and racing · Issue G: the bin lift lines up in 3D and the panel gets out of its way
Depends on: none · Worker: Sonnet (taste) · Port: 5585

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
"Lift bin" is offered only when the bin stands beside the lorry's arm, the 3D arm really carries the bin, and the lift UI
becomes a lower-third strip on desktop (the real arm carries the action) with the 2D diagram kept only on portrait phones.

## Findings
- G8#12: with `?binround=lift` the bin stands on the far pavement while the arm swings on the near side; after Grab the 3D bin
  stays on the kerb while the 2D diagram shows it on the claw. The lift opens for any bin within `GARBAGE.stopRadius` (5 m)
  of the lorry centre, either side or behind (`garbage/runtime.ts` `nearFull()`).
  Fix: only offer "Lift bin" when the bin is on the arm's side (lorry-local x < 0: the arm is on the lorry's -x side, see the
  comment in `devStart()`), within 3.5 m of the lorry side, and roughly level with the arm along the lorry (local z within
  about +/-1.5 m of the arm's mount; read `garbage/bins.ts` for where the arm is on the lorry model and `ARM` in types.ts).
  Local coords: dx = bin.x - lorry.x, dz = bin.z - lorry.z; with yaw 0 = +z forward, the lorry's local right is
  (cos yaw, -sin yaw) and forward (sin yaw, cos yaw); check the sign against the arm actually being on that side in a shot.
  When a full bin is within 5 m but on the wrong side or off the arm, show (once per stop, not every frame) the toast
  "Pull up with the bin on the kerb side". Put the new numbers in `GARBAGE` in types.ts (e.g. `armReach: 3.5`,
  `armAlong: 1.5`) and make the check a pure exported function in a small module or in round.ts with a unit test.
  Then verify `binView.pose(stop, state, lorry)` (bins.ts) carries the bin from the grab on: from the Grab moment, the bin's
  3D model must sit on the claw and follow the arm through the swing until set-down. Fix `pose` if it does not (it is
  called every frame from runtime.ts update while `lift` is open). Fix `devStart()` so `?binround=lift` parks the lorry with
  the arm side toward the bin and passes the new check.
- G8#5 + G8#27 / D27 (lift part): `garbage/liftUi.ts` shows a 2D lorry/arm/bin diagram; on a phone it covers the middle of the
  screen and hides the real arm (`binLiftP-6`), on desktop it duplicates the 3D arm (`binLift-6`). Fix: on desktop and
  landscape phones, the panel becomes a lower-third strip: the big Grab/hold button, a compact swing/tilt indicator (a
  slim bar with the tip zone marked) and "Leave it"; the 3D arm in view carries the action (the showroom camera in
  `openLift()` frames the lorry and the bin: adjust it so the arm and bin sit in the upper two thirds). Keep the 2D diagram
  only in portrait phone layout (`(orientation: portrait) and (max-width: 600px)`), and there keep it small. Keep every
  control, key binding, gamepad input and the scoring exactly.

## Files you own
workplaces/garbage/runtime.ts, workplaces/garbage/bins.ts, workplaces/garbage/liftUi.ts, workplaces/garbage/types.ts,
workplaces/garbage/round.ts and the garbage *.test.ts files (add tests as needed).

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/workplaces/garbage` passes.
- Shots (port 5585): `?binround=lift` (`name:-218,-89,0 --wait 12`) at 960x600 and 390x844, plus one during the swing if you
  can time it (`--wait 14`): the arm and the bin line up on the same side, desktop shows a strip not a diagram.

## Out of scope
workplaces/shiftHud.ts, shift.ts, app.ts, other jobs.
