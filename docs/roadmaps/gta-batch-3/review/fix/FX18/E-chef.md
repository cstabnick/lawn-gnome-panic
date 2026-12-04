Epic: FX18 Jobs and racing · Issue E: the chef shift over the 3D kitchen
Depends on: none · Worker: Sonnet (taste) · Port: 5581

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
The chef shift feels like standing at the Acorn Diner's pass: a compact, translucent kitchen panel over a fixed camera on the
pass and the hob (the 3D kitchen visible), Sage speaking where the player can see it, a diner pass strip, a gentle first
shift, and a quit line that matches a quit.

## Findings to resolve
- G8#4 Sage never speaks where the player can see it: `chef/runtime.ts` sends `say` through `deps.hud.toast`, which sits behind
  the kitchen panel (z-index 38). Fix: a speech strip under the kitchen header (like Gnomazon's `.kippy` row in
  `gnomazon/packUi.ts`, read it for the look) and route `say` there (`KitchenOpts.say` stays, the session shows it).
- G8#5 / D27 (chef part): today `#gta-chef-kitchen` is an opaque full-screen lined-paper panel (`position:fixed;inset:0`).
  Make it compact and translucent over a fixed camera on the pass and the hob. Keep every widget and every score exactly
  (ticket rail, step widgets, bell, patience, stars). Desktop: e.g. rail as a slim strip along the top, the step widget in a
  translucent card to one side, lower third clear, so the kitchen (Sage, the line, the pass) shows. Phones (portrait 390x844):
  the order slips and step widget become a bottom sheet (max ~55% height), the top half shows the kitchen. Landscape phone
  844x390 must still fit (safe-area insets, 44 px buttons).
  Camera: `deps.showroom({ x, y, z, radius, fixedYaw, fixedPitch, distance })` (type `ShowroomTarget` in camera.ts; comedy
  uses it, see `workplaces/comedy/runtime.ts` start()) with world coordinates from `interiorToWorld(CHEF_KITCHEN_ID, lx, lz)`
  (import from '../../interiors'). Kitchen layout (local coords, `chef/kitchen.ts`): the line along the north wall z = -4.3
  (griddle x -4.6, fryer -2.6, stove + stock pot -0.4), the pass counter across z = 0.5 at y 1.0 with the pass bell at x 0.2,
  Sage at (1.0, -1.0), the work spot at (-0.6, -0.8). Frame the pass and the hob from the dining side (south, z > 0) looking
  north, slightly high. Call `deps.showroom(null)` when the shift ends (also on quit). Try the framing with shots and adjust.
  If the shift can start outside the kitchen interior (the dev hook), the camera must still be sane: see below.
- G8#9 The first chef shift can be a 12-ticket rush. `chef/menu.ts` `isRush`, `makeTickets(level, rush, seed)`;
  `chef/runtime.ts` start(). Fix: no rush until the player has served 8 tickets in total (career: `sharedJobsStore().get().work.chef`
  in jobs/career.ts holds the chef record; look for a tickets/units count, else use the `gta-chef-menu-v1`-style localStorage
  counter in runtime.ts) and on the very first shift space tickets at 18 s and have Sage say "Quiet one. Learn the pass."
  Put the spacing as a parameter of makeTickets (e.g. an optional `opts?: { gapS?: number }`) and cover it in `chef/menu.test.ts`.
- G8#18 (chef part): quitting at once shows Sage's end line "Clean pass. Get some rest." over "Nothing done, nothing paid."
  Fix: when the summary has `quit` (or no tickets served) use a quit line set, e.g. add `quit: [...]` to SAGE_LINES in menu.ts
  ("Apron's on the hook. Come back when you mean it." plus one or two more in the same voice).
- G8#28 / D27 (could): a diner pass strip: on serve, the plated dish's prefab icon (`prefabIconElement` from @lawn/prefabs,
  the dish's `DISHES[id].prefab`) slides off along a slim strip, the bell icon rings (CSS shake), and a customer pops a
  one-line reaction ("a trucker: 'That's clover alright.'"). Write 8-12 short reactions by stars (good / middling / bad),
  customers from the Route South diner crowd (truckers, Fence-Post Frank, a Flock hiker, an HOA inspector pretending not to
  enjoy it). Keep it small.
- Dev hook: `?chefshift` today opens the kitchen wherever the player stands. Make it enter the kitchen first:
  `enterInterior(CHEF_KITCHEN_ID)` from '../../interiors/runtime' (as gnomazon/runtime.ts does for ?gnomazonshift), then
  start 2 s later. Say so in its comment.

## Files you own
- workplaces/chef/kitchenUi.ts, workplaces/chef/runtime.ts, workplaces/chef/menu.ts, workplaces/chef/menu.test.ts,
  workplaces/chef/types.ts (only if KitchenOpts needs a field).

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/workplaces/chef` passes.
- Shots (port 5581): `?chefshift` at 960x600 and 390x844 (any position works once the hook enters the kitchen, e.g.
  `name:9,252,0`; wait ~10 s with `--wait 10`): the kitchen (pass, Sage or the line) is visible behind/around the panel,
  Sage's line shows in the speech strip, nothing important is cut off, phone layout is a bottom sheet.

## Out of scope
- workplaces/shift.ts, shiftCard.ts (another issue changes the card title and quote quoting), app.ts, other jobs.
