# The Gnome Theft Auto frame loop

Where: `games/gnome-theft-auto/src/app.ts` (`frame` / `frameBody`), timing in `src/loop/frameClock.ts`. Probe and regression test: `src/loop/hitch.probe.test.ts`. Numbers: `docs/roadmaps/gta-world-fill/wave4/w4-3/repro.md`.

## Before (how it was)

One `requestAnimationFrame` callback per frame, one variable `dt` for everything:

| Step | What runs | dt it got |
|---|---|---|
| 0 | `dt = min(0.05, (now - last) / 1000)` | n/a: a 300 ms hitch became 50 ms, three normal frames in one |
| 1 | `input.read()` (keys, touch, pad, mouse deltas) | its own `min(0.1, performance.now() - lastRead)`, used by the pad stick look (`camYaw = stick * rate * dt`): a hitch gave 6 frames of turn at once |
| 2 | cutscene / briefing / death / mounting, then the `inp` the rest of the frame uses | `dt` |
| 3 | player, vehicles (`stepVehicle` / `stepSimDrive` once per frame), traffic, NPCs, police, weapons, quests, world life, fx | `dt` (up to 0.05) |
| 4 | `chase.update(dt, ...)`: follow smoothing `1 - exp(-k * dt)`, follow-yaw rate, orbit input added raw | `dt` |
| 5 | world events, radio, HUD, `preRender`, `perf.render` | `dt` |

Result on a hitch: the car stepped 50 ms in one go (3 normal frames), mouse and drag deltas gathered over the hitch landed in one frame, the stick look landed 6 frames of turn, and the camera smoothing took a 50 ms bite. Reads happen once per rendered frame, so held keys were never lost, but the response to them was per rendered frame, not per simulated step.

## After (how it is)

Same single loop (a full fixed-step rewrite of a 3000-line frame body would run HUD, sound and fx several times per frame; not worth the risk), with three guarantees from `frameClock.ts`:

1. `timingFor(raw)` gives `dt = min(raw, 2/60)`. The rest of the hitch is dropped (the game slows for a hitch, it does not leap, and nothing spirals). Every system keeps the dt range it was tuned for.
2. The driven vehicle (`stepVehicle`, `stepSimDrive`) runs in `steps = ceil(dt / (1/60))` fixed sub-steps of at most 1/60 s (cap 2). Steering and throttle are applied per sub-step, so a long frame does not move the car further than the same input over normal frames. Vehicle physics constants are unchanged.
3. The camera gets `camDt = min(raw, 1.25/60)`: its smoothing cannot take a hitch-sized bite, and it catches up over a few frames.

Input: `input.read(dt)` is called once at the top of the frame (step 1) with the clamped dt, so the pad stick look is a rate in simulated seconds. Held keys, touch and sticks are levels and are unaffected by a hitch. Look deltas (mouse, drag, pad) are amounts of turn: `createLookGovernor` lets a dt-proportional share through on a hitch frame (raw > 100 ms) and releases the rest over the next 12 frames, so the total turn is kept but the camera does not jump.

Order each frame: clock -> input read (+ look governor) -> cutscene/UI gates -> simulation with `dt` (vehicle in sub-steps) -> camera with `camDt` -> HUD -> render.

## Known limits

- Real-time input latency during the hitch itself is the hitch (the browser did not run our code); what the loop guarantees is that latency in frames and ms does not grow after it.
- Traffic (NPC cars), townsgnomes and the player on foot take `forEachBulkStep` slices: two of at most 1/60 s on a frame longer than 1.5/60 s, one otherwise (so a 60 Hz frame costs what it did). Everything else (weapons, quests, fx, world life) still integrates once per frame with `dt <= 1/30`. Numbers: `docs/roadmaps/gta-world-fill/wave4/w4-3-substep/baseline.md`.
- `chase.update` measures the target's speed as distance / `camDt`, so for one frame after a hitch the speed-driven camera effects (fov kick) read up to 1.6x high.
