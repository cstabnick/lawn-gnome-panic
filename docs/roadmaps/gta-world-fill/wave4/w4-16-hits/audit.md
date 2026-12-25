# W4-16 hits audit: run-over and barrel on talkers

## The two paths for `npcs.list`
- Vehicle run-over: `tick` in `src/npcs.ts` tests each vehicle with `runOverHit` (`src/runOver.ts`, segment swept this frame, `RUN_OVER.minSpeed` 6, reach 0.9 x vehicle radius + 0.4 m body). A hit calls `knockNpc` (ragdoll, flung along the heading) then `npcs.onRunOver` (jobs, heat, toast, achievement for a player driver).
- Black Dew barrel: the barrel branch of `hitTest` in `src/app.ts` calls `npcs.knock` on every pedestrian within 8 m.

Neither touched ambient talkers, which are not in `npcs.list`.

## Change
- `AmbientGnomes.hitWhere(pred)` (killable only) lists live gnomes whose spot satisfies `pred`.
- `src/app.ts`: `talkersRunOver(dt)` (after `npcs.update`, same `runOverHit` test) and `talkersBlast` (8 m, in the barrel branch) feed `killTalker`, the one kill path the bullet uses (`kill`, `spawnFleeing`, `crackNpc`; `crackNpc` is now module level). Respawn is unchanged (300 s, 30 m, out of view).
- Talkers go straight to death, not through a ragdoll that gets up: they are cracked like a shot pedestrian.
