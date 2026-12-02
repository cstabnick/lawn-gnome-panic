Epic: FX18 Jobs and racing · Issue F: the Gnomazon shift over the FC-1 floor
Depends on: none · Worker: Sonnet (taste) · Port: 5582

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
Packing at Gnomazon feels like standing at station 1 on the FC-1 floor: a compact translucent packing panel over a fixed
camera on the station, the conveyor and the shelf; shelf icons that read; a conveyor tote and Kippy's countdown.

## Findings to resolve
- G8#5 / D27 (Gnomazon part): `gnomazon/packUi.ts` `#gta-gnz-...` is `position:fixed;inset:0` opaque, so the floor and its
  vignettes (box tower, birthday at station 4, the associates, KPI-9) are never seen. Make it compact and translucent over a
  fixed camera. Keep every widget, score, timer, quota bar and Kippy's `.kippy` speech row. Desktop: panel(s) leave the
  middle of the screen showing the station; phones (390x844 portrait): the order slip and the shelf as a bottom sheet
  (max ~55% height); landscape 844x390 must fit (safe areas, 44 px buttons).
  Camera: `deps.showroom({ x, y, z, radius, fixedYaw, fixedPitch, distance })` (`ShowroomTarget` in camera.ts; comedy uses it in
  `workplaces/comedy/runtime.ts` start()) with world coords from `interiorToWorld(GNOMAZON_FLOOR_ID, lx, lz)` (import from
  '../../interiors'). Floor layout (local, `gnomazon/warehouse.ts`): conveyors at (4, -2.6) and (8.4, -2.6), packing stations
  at x 2.5 / 5 / 7.5 / 10 on z -0.8 (station 1 = x 2.5 is the player's, spot at (2.5, 0.5)), associates at z 0.5 facing north,
  the birthday cake at station 4 (10.45, -0.8), KPI-9 at (6.2, 3.6), the shelf racks at z -10.5 / -6.5, the wall screen
  "UNITS PER HOUR: GREAT!" at (8, -11.8). Frame station 1 with the conveyor and the other stations (birthday in view if it
  works) from behind/above the player looking north. `deps.showroom(null)` when the shift ends. Adjust with shots.
- G8#17 Shelf icons tiny and wrong fallbacks: `gnomazon/orders.ts` STOCK emoji fallbacks are wrong (Trowel 🪛, Watering Can 🚿,
  Doormat 🧺, Hose Reel 🧵), and `packUi.ts` (around lines 168, 202, 320) draws prefab icons at ~16 px in 64-110 px tiles.
  Fix: icon 40-48 px in the tile; when the prefab icon fails show the name alone (drop the misleading emoji: set those four
  `emoji` to '' or remove the fallback use; keep correct ones like 🦆 🧤 🪜 if you like); hide the keyboard hotkey labels on
  touch (`matchMedia('(pointer: coarse)')`, guarded in try/catch).
- G8#29 / D27 (could): with the camera above: the next order's tote slides in on the conveyor (a `gnomazon-tote` prefab moved
  along the conveyor line toward station 1 when a new order comes up; add it to deps.scene and remove it at the end, or
  build it once and reuse), the other associates react when the quota is met (an emote or bubble: look at how
  `kit.npc` NPCs can be addressed; if they cannot be driven, a short toast-free line in Kippy's row is fine: "Bramwell
  claps. Tansy claps. Digby has a policy about clapping."), and Kippy counts down the last 10 s in the `.kippy` row
  ("Ten. Nine. Kippy believes in eight." ... keep it to a few lines, not one per second).
- Kippy's lines also go to `deps.hud.toast` in `gnomazon/runtime.ts` (the `kippy` callback); now that the panel shows its own
  row, drop the duplicate toast (keep the chime).

## Files you own
- workplaces/gnomazon/packUi.ts, workplaces/gnomazon/runtime.ts, workplaces/gnomazon/orders.ts (+ orders.test.ts),
  workplaces/gnomazon/types.ts (only if an option needs a field). Not warehouse.ts unless a tiny export is needed.

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/workplaces/gnomazon` passes.
- Shots (port 5582): `?gnomazonshift` (it enters FC-1 and starts a shift; e.g. `name:283,84,0 --wait 12`) at 960x600 and
  390x844: station and conveyor visible, icons readable, phone bottom sheet, no hotkey digits on the phone.

## Out of scope
- workplaces/shift.ts / shiftCard.ts (another issue fixes the doubled quote marks on the shift card and its title), app.ts,
  other jobs.
