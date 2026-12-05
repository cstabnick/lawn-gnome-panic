Epic: R2-FX06 (one epic). Issue I3: the chef shift on a phone looks like a kitchen, not a dark void. Worker: sonnet
(camera framing and light, iterated with shots).
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands, shots through the lock wrapper).

## Goal
Findings G8#5 + G8 N1 (ruling D27: "a job should feel like being somewhere: compact panels over a fixed workstation
camera"). At 390x844 with `?chefshift` the fixed kitchen camera shows a brown-black floor and one pot on a dark box in
the middle; Sage Ladle is cut in half at the left edge; the "THE BELL IS NOT A TOY - FRANK" sign is half under the job
header. On desktop (960x600) it is a grey-box hob and fryer on a dark floor, Sage washed out behind the cream
translucent header and ticket band, and the "Tap a ticket" box floats in mid-air.

Fix: a portrait camera preset (and a better landscape/desktop one): pull back and up, aim at the hob and the pass so they
sit between the header and the bottom sheet, Sage fully in frame (or move her a little along the pass rail), the bell
sign below the header's bottom edge (move the camera, or move the sign along the pass). Light the kitchen so it is not a
void (a warm light over the line and the pass, a lighter floor tone; no shadows-casting lights in a loop). The
picture must read as the Acorn Diner kitchen: the line (griddle, fryer, stove with the stock pot), the pass with the
bell and ticket rail, Sage, the signs.

## Read first
- `workplaces/chef/runtime.ts`: `start()` calls `deps.showroom({ x, y, z, radius, fixedYaw: CAM_YAW, fixedPitch: 0.55,
  distance: 5 })` at interior-local (-0.8, -2.0) via `interiorToWorld(CHEF_KITCHEN_ID, lx, lz)`.
- `camera.ts` lines 160-180 (`ShowroomTarget`: x, y, z, radius, centered, distance, fixedYaw, fixedPitch) and
  `stepShowroom` / `applyShowroomOffset` (about lines 453-520): the camera looks at (x, y + radius * 0.55, z) from
  `distance` at the yaw and pitch; when `centered` is not set, a view offset slides the picture up by 0.29 x height in
  portrait (or right by min(0.23 w, 210) px in a landscape phone, height <= 500). Do not edit camera.ts.
- `workplaces/chef/kitchen.ts`: the room (14 x 10, h 3.6; the line along the north wall at z -4.3; the pass at z 0.5;
  Sage at (1.0, -1.0); the bell sign at (0.2, 1.9, 0.9); `DINER_THEME`). `interiors/types.ts` for what `InteriorKit`
  offers (`room`, `block`, `put`, `sign`, `npc`, lights if any) and `InteriorTheme`.
- `workplaces/chef/kitchenUi.ts`: the header and the bottom sheet (their heights in portrait and landscape; the
  "Tap a ticket" box).

## Change
- `workplaces/chef/runtime.ts`: pick the showroom target by the window's shape when the shift starts and again on
  `resize` / `orientationchange` while the shift is open (remove the listener at the end). Three presets: portrait phone
  (height > width), landscape phone (height <= 500), desktop. Keep `fixedYaw` (a fixed workstation view, no orbit).
  Constants named and commented (why each number).
- `workplaces/chef/kitchen.ts`: light and tone (a lighter floor, a warm light or two over the line and the pass if the
  kit supports it, otherwise an emissive heat-lamp glow or a brighter `theme.light`), and small moves of Sage or the bell
  sign if the framing needs them. Keep every existing prop and joke. No new colliders (`solid: false` on anything new).
- `workplaces/chef/kitchenUi.ts`: only if needed: a smaller header in portrait, and the "Tap a ticket" hint anchored to
  the ticket band instead of floating. Keep 44 px touch targets.

## Shots (look at each; iterate until it reads as a kitchen)
From the worktree root, url `http://localhost:5546/?chefshift`, spot `chef:0,0,0` (the hook walks into the kitchen and
starts a shift 3.5 s after load; use `--wait 12`):
- `port-chef` at `--size 390x844`, `land-chef` at `--size 844x390`, `desk-chef` at the default 960x600.
Save under `docs/roadmaps/gta-batch-3/review/shots/R2-FX06/I3/`. Done means in each: the hob and the pass in the clear
band between the header and the sheet, Sage whole, the bell sign readable below the header, no dark void.

## Done when
- The three shots meet the bar above (report what you see in each).
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `npx vitest run src/workplaces/` passes.

## Out of scope
`camera.ts`, `input.ts`, `hud.ts`, every other workplace, anything outside `workplaces/chef/`.
