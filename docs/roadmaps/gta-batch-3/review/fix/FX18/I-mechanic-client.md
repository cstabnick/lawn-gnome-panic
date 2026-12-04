Epic: FX18 Jobs and racing · Issue I: the mechanic's client sees the car and drives it away
Depends on: none · Worker: Sonnet (staging) · Port: 5588

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
After "Hand back the keys", the client gnome walks to the car, reacts (cheer at 4-5 stars, facepalm at 1-2, a shrug at 3)
with the brief's good/bad line in a speech bubble, gets in and drives the car off along the road for about 10 s, then
both despawn. Today the car blinks out (G8#23).

## Background (confirmed)
- `workplaces/mechanic/runtime.ts`: `finish(o, look, partsCost)` scores the brief, calls finishShift (quote = the brief's
  good/bad line), then sets `o.leaving = 0`. In `update()`, while `o.leaving !== null`, the client gnome (o.gnome, a gnome model
  at o.gx/o.gz/o.gyaw) slides toward the car, and after `LEAVE_S` (or when the player is far, FAR_FROM_PLAYER) `clear(o)`
  removes the car (removeVehicle + splice from deps.vehicles) and the gnome. Read the whole file and `glazeClient.ts`
  (src/glazeClient.ts: the client order marker on the car).
- NPC driving: `driveToward(v, tx, tz, speed, dt, world)` in src/npcChassis.ts drives an NPC car toward a point on the shared
  model (it calls stepNpcCar). Roads: `deps.world.roads` (look at the World type in src/types.ts and how traffic.ts or
  events/kit.ts pick a point along a road) or simply drive out of the lot to the nearest road point and then along the road's
  direction for ~10 s. After it drives, call `syncVehicleMesh(v, dt)` (src/vehicles.ts) as raceAi.ts does. Seat the client as the
  car's driver the way raceAi seats a rider (`seatRider` in raceTrack/raceAi.ts uses gnomes.ts makeGnome; look at how the
  model is attached: `v.rider`, `v.driver = 'npc'`), or hide the walking gnome and attach a rider model with the same look.
- Emotes / bubbles: find how ambient gnomes show a bubble and play an emote (src/ambientGnomes.ts, anim/ for clip ids such as
  'cheer', 'facepalm', 'shrug'; use ones that exist, check anim/types.ts AnimId). If the client model cannot play a clip
  directly, use the gnome model's pose helpers the same way other staged NPCs do (search for an existing helper first).
  A bubble: reuse the in-world speech bubble helper used elsewhere (search `bubble` in src/ambientGnomes.ts or
  src/bubbleClamp.ts); keep it 3-4 s.

## Change
- workplaces/mechanic/runtime.ts (and glazeClient.ts only if needed): turn `leaving` into small phases:
  walk to the driver's door (2-4 s), react (2.5 s, bubble with `o.brief.good` / `o.brief.bad` / "It is... a car. Thank you."),
  get in, drive off along the road ~10 s, despawn (clear). Keep the existing early-out when the player is far. Keep the stars
  logic in finish(). The player must not be able to steal the car during the drive-off (check how `driver = 'npc'` is handled
  by app.ts carjacking; if a carjack is possible, accept it gracefully: clear the order and let the player have the car, no
  crash). Constants at the top of the file.

## Files you own
workplaces/mechanic/runtime.ts, workplaces/mechanic/types.ts, src/glazeClient.ts (only if needed), mechanic tests.

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/workplaces/mechanic` passes.
- If a dev hook exists for the mechanic (search `location.search` in mechanic/runtime.ts), take a shot sequence on port 5588
  at the lot (Pay 'n' Glaze work-order board is at (90, 132)); if there is no way to reach hand-back from a URL, say so.

## Out of scope
glazeUi.ts, glazeShop.ts, app.ts, workplaces/shift.ts, other jobs.
