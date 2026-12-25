# W4-13 exit: the climb run backwards

Getting out of a vehicle used to play the old smoothstep lerp from the seat to the ground. It now plays the entry's climb plan in reverse.

- `src/mount.ts`: the exit plans the same `ClimbPlan` as the entry (`planFor(seq, standing)`, from the exit spot to the seat) and samples it at `total - t`. A hand on the handhold, the hips off the seat along the same path, a foot on each step, a step down to the ground at the door, then the shuffle out to the exit spot. An open-top exit plans in `beginMount` (it has no door phase to start from). The limb solve (`enter.ts`) and the pace rules (`climb.ts` PACE) are shared, not copied.
- Probe: `src/anim/exitProbe.ts`, table writer `exit.probe.test.ts` (`PROBE_OUT=<file>`), asserts in `exit.test.ts`. The shared limb measurement moved to `measureLimbs` in `climbProbe.ts`.
- `baseline.md` is the old lerp, `after.md` the new. Shots: `shots/` (hatchback at 390x844: hips off the seat, foot on the sill, stepping down, standing at the door).
- Debug hook: `__gta.getOut()` (with `?debug`) leaves the driven vehicle, for scripted shots.

Exit time, first frame to standing (the door swinging open and shut included): golf cart 0.87 s to 2.10 s, hatchback 1.35 s to 2.18 s, van 1.40 s to 3.23 s. Climb phase alone: same as the entry (van 2.42 s).

Not done: the limbs are rigid (no knee or elbow), as for the entry; foot and hand stay within 0.09 m of their points.
