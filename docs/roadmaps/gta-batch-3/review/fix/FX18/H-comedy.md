Epic: FX18 Jobs and racing · Issue H: the comedy camera finds the crowd, and the level-up shows
Depends on: none · Worker: Sonnet (taste) · Port: 5586

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
At Le Petit Groan the crowd is the punchline: the set is framed over the front row's shoulders, heckles cut to the heckler,
one tomato per set is followed in flight, the "TONIGHT:" poster is in frame and grows with the comedian's level, and at Cult
Disappointment a small crowd comes to boo on purpose.

## Findings
- G8#6: the set is framed from behind a candle table: the gnome, the mic stand and 60% dark floor; the ten seats, hecklers and
  tomato throwers are off camera; the "TONIGHT: YOU" poster is cut by the top edge. Today (`workplaces/comedy/runtime.ts`
  start()): `deps.showroom({ x: sx, y: 0.4, z: sz, radius: 1.3, fixedYaw: Math.PI, fixedPitch: 0.1, distance: 5 })`, stage at
  local (0, -3.6) facing +z, seats in `CLUB.seats` (types.ts; front row z 0.4-0.6, x -4.5..4.5), the poster sign at local
  (-4.6, y 2.7) on the north wall (club.ts). Coordinates go through `interiorToWorld(COMEDY_CLUB_ID, lx, lz)`.
  Fix: frame over the shoulders of the front row: two or three seated gnome backs in the lower third, the stage and the
  comedian in the middle, the poster in frame (lift/back the camera; `ShowroomTarget` in camera.ts has x, y, z, radius,
  distance, fixedYaw, fixedPitch). For each heckle (`case 'heckle'` in handle(); the heckler is `e.who`, look at show.ts /
  material.ts for the seat index), cut the camera to the heckler's seat for 1.5 s (a showroom target on that seat, facing it
  from the stage side), then back. Once per set, follow a tomato's arc (the first tomato: point the showroom at the tomato's
  current position each frame while it flies, then back). Keep these cuts in a small camera director inside runtime.ts.
  "Heads turning, arms folding on a groan" are nice-to-have: only if the interior NPCs can be reached (look at how
  `kit.npc` is built in interiors/); otherwise skip and say so.
- G8#30 / D29: keep the pay joke. Make the level-up visible: a bigger name on the "TONIGHT:" poster per level (the poster is
  a static `kit.sign` in club.ts: either replace it with a runtime sign the runtime updates on entering the club, or add a
  runtime overlay sign in front of it; the text by level, e.g. level 1 "TONIGHT: YOU" small, level 3 "TONIGHT: YOU (AGAIN)",
  level 5 "TONIGHT: <the comedian's title>" in big letters; use the player's gnome name if there is one in @lawn/gnome
  `getMyGnome()?.name`, else "YOU"), and at level >= 5 (Cult Disappointment) a small crowd that comes to boo on purpose: 3-4
  extra standing gnomes at the back (ambient gnomes via `createAmbientGnomes` from '../../ambientGnomes', or what the
  interior kit offers) with signs/bubbles like "WE CAME TO BOO", and more tomatoes in the show (a level-scaled tomato
  chance in show.ts / material.ts, more hazard pay follows automatically from `TOMATO_HAZARD_PAY`). Cap MAX_TOMATOES
  sensibly. Update show.test.ts / material.test.ts.
- Also: the D30 rule holds (no pistol on stage; `setActivityOn('comedy', ...)` stays).

## Files you own
workplaces/comedy/runtime.ts, workplaces/comedy/club.ts, workplaces/comedy/show.ts, workplaces/comedy/material.ts,
workplaces/comedy/types.ts, workplaces/comedy/stageUi.ts (only if needed), and their tests.

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/workplaces/comedy` passes.
- Shots (port 5586): `?comedyset&interior=le-petit-groan` (`name:-1555,-184,1.57 --wait 16` and `--wait 35`) at 960x600 and
  390x844: front-row backs in the lower third, stage and comedian centred, poster in frame.

## Out of scope
workplaces/shift.ts, shiftCard.ts, app.ts, other jobs.
