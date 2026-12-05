# W4-13: a real climb into the seat

The gnome now climbs into a vehicle limb by limb, at the pace of a body. Before, the climb was one smoothstep between the ground and the seat with a fixed arc.

- `src/anim/procedural/climb.ts` plans the climb in vehicle space: a grip stage (the hand reaches the handhold, 0.4 to 0.6 s by the distance, while the gnome steps in to the foot of the climb), then for each step a foot stage (0.22 s) and a rise stage (the hips pivot up over the planted foot at 0.65 m/s), then a final rise into the seat with the second leg following.
- `src/anim/procedural/enter.ts` solves each limb (a rigid arm or leg pointed at its target, arms kept clear of the torso by `clampArmZ`); the legs join the entry layer only while climbing, so the seated legs are untouched.
- `src/mount.ts` runs the plan for `enter` and `yank`. Every target is a point of the vehicle (vehicle-local, turned into the gnome's frame each frame), so a vehicle that rolls or turns carries the steps and the hold with it. Exit keeps its old lerp.
- Steps: one at half the seat height (0.12 m at least), two at a third and two thirds for a seat above 0.8 m (the van). `VehicleSpec.climb: { step, step2? }` overrides them.
- Probe: `src/anim/climbProbe.ts`; table writer `climb.probe.test.ts` (`PROBE_OUT=<file>`); asserts in `climb.test.ts`.
- `baseline.md` is the old behaviour, `after.md` the new. Shots: `shots/` (hatchback: grip, foot on the sill, rise, into the seat; van: grip, foot on the step, rise, up the second step).
- `MOUNT.reachSeconds` went from 0.35 to 0.45 (the first hand's reach and grip).
- Debug hook: `__gta.getIn(vehicle)` (with `?debug`) starts the climb for scripted shots.

Not done: the exit still plays the old arc; the foot and hand are rigid limbs (no knee or elbow), so the foot error is bounded by the model, not zero.
