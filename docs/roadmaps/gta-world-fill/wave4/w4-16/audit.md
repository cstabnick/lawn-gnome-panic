# W4-16 audit: killable talkers

## How a townsgnome takes damage today
- Bullets: `hitTest(x,y,z)` in `src/app.ts` asks `npcs.hitTest` (`src/npcs.ts`, a 0.5 m radius, 1.2 m tall column around each pedestrian). A hit runs `crackNpc(n)`: ambulance dispatch, quest hook, `npcs.crack` (the gnome cracks apart and is recycled to a new spot near the player as a fresh walker), heat, stats, achievements, toast.
- Knockdown: `npcs.knock` (vehicle run-over, Black Dew barrel blast) turns a gnome into a ragdoll that gets up again. That is not death.
- Precedent for turning something that is not a pedestrian into one: a shot NPC driver is converted with `npcs.spawnFleeing(...)` and then `crackNpc(d)`.

## Which gnomes are killable now
Only `npcs.list` pedestrians, police/guards (`watch.hitTest`) and quest targets. Ambient gnomes (`createAmbientGnomes`: the 26 chatter gnomes, the Pardonlin talkers and residents) are not in `npcs.list`; `hitTest` never sees them. They have no hp, no death path, no knockdown.

## What a talker does on death today
Nothing: bullets pass through it. Its bubble stays and it keeps talking.

## Plan
- `createAmbientGnomes(scene, defs, { killable: true })` adds `hitTest` (same column as pedestrians) and `kill`. `app.ts` runs a hit ambient gnome through the existing driver precedent (`spawnFleeing` then `crackNpc`), so the damage rules are the shared ones (one rule set), no second damage system.
- Kill hides the model and bubbles, stops speech, and records the death time in the entry, in the ambient loop (not a save key).
- Respawn rule (pure, `src/ambientRespawn.ts`): delay passed, spot at least 30 m from the player, spot not in view (camera frustum check injected via `setInView`). Retried each frame until true.
- Not covered: vehicle run-over and barrel knockdown of ambient gnomes (they stand outside `npcs.list`); bullets are the death path.
