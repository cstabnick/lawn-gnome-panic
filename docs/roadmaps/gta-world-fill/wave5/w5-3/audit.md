# W5-3 audit: how vehicles are built, and the body boxes derived from them

Written before `src/vehicleBody.ts`. Numbers are vehicle-local metres after the spec `scale` (nose +z, +x = the vehicle's left).

## How a kind is built

- **Spec** (`src/config.ts` `VEHICLES`, type `VehicleSpec` in `src/types.ts`): `prefab` id, `scale`, `radius` (bounding half-length), optional `halfWidth`, `seat` (the rider's rig pivot, driver), `passengerSeats`, `openTop` (false = closed cab), `doors[]` (`side`, `pivot` name, `at` = centre of the opening), `mountStyle`, `climb` step heights. Ground kinds (not `flies`, `boat`, `stand`): 29 of them.
- **Prefab** (`packages/prefabs/src/catalog/`): `buildPrefab(id, { scale })` returns a group. Older kinds (ride-on, zero-turn, combine, hoa-van, snail-coach, taxi, golf-cart) are a few big unnamed merged meshes; newer ones (euro fleet, vans, camper, bin-lorry, fire-engine, odd rides) have named parts (`cab`, `cab-glass`, `cab-roof`, `windscreen`, `chassis`, `shell`...). Moving parts hang under pivot groups: `wheel-0..3`, `steer`/`handle`, `door-left`/`door-right`, `reel`, `blade`, `flag`.
- **The body is solid, not hollow.** A closed cab is a solid `cab` block with a glass block above it; the seat point sits inside the cab block (seat y is at or just above the cab's floor, e.g. bin-lorry cab y 0.49..1.03, seat y 0.5). Open-top kinds put the seat inside or on the body mesh too (ride-on mesh y 0.38..1.72, seat y 0.42). So a plain per-mesh `Box3` would swallow every seat: the rider's room has to be cut out.
- **Seats and exits** (`src/seats.ts`): `seatPos(spec, 0)` is `spec.seat`; seat k is `passengerSeats[k-1]`. `exitLocal`: closed with doors = `side * (|door.at.x| + MOUNT.standOff 0.7)`, `door.at.z`; open-top (and the door-less taxi) = `exitSide * (radius + 0.8)`, seat z. `mount.ts doorGround` uses the same door spot. Climb steps (`anim/procedural/climb.ts stepHeightsOf`) are heights, not points: the route is computed from the stand spot.
- **Dimensions**: the prefab bounds (`Box3.setFromObject`) differ from `halfWidth`/`radius`, which are hand-set: push-bike hw 0.6 vs 0.72 mower deck, combine hw 3.0 vs 4.1 (front dividers). So the boxes are bounded by the prefab bounds, not by `halfWidth + 0.1` (the triage's guess).

## What was built

`bodyBoxes(spec)` (cached per kind, same array each call; `[]` for flyers, boats, standers):

1. Sample every body mesh surface into a height map (cell 0.05..0.1 m: column top and bottom). Left out: meshes under `steer|handle|door-*|reel|blade|flag|rotor|prop` pivots, specks under 0.015 m3, and a transparent shell that surrounds a seat.
2. Cut the rider's room out of the map: per seat a column x +-0.3, z +-0.4, from 0.06 under the seat point, open to the sky for an open-top kind, 0.8 m of headroom for a closed one (hips and chest of the seated proxy; the head may pass the roof line as the model does). A closed kind also gets a tunnel from the driver seat out through each door, its z span measured from the door pivot's mesh (door-less taxi: the exit side, seat z span). The lower map keeps columns up to the room's floor; an upper map keeps the roof above it.
3. Fit at most 8 boxes by greedy splits (x, z or a height), always splitting the box with the most empty volume; a box that reaches into the room is penalised, and anything left is carved out as a last guard. Closed kinds give up to 2 of the 8 to the roof. Sills, floor, bonnet, cab walls (door frames either side of the tunnel), roof and windscreen frame all fall out of that; no per-car numbers.

Overrides (the triage's fallback): `bubble-mobile` uses only its seat and bar parts (a clear ball has no solid body; 3 boxes), `spoke-gondola` is a tub (floor under the seat plus four 0.15 m walls; 5 boxes).

## Results

All 29 ground kinds have 3..8 boxes (27 have 8). Tests (`src/vehicleBody.test.ts`, 155): built and cached, deterministic, inside the prefab bounds, no seat point or seated proxy within the skin of a box, every exit spot and door spot free at 0.05 and 0.3 m, and for kinds with doors a hip-height line from the door spot to the seat free.

## Notes for W5-4

- Boxes are loose where a part is thin and tall (a bike's steering shield, a fire engine's ladder): the skin and the free-spot tests bound it; tighten per kind in `vehicleBody.ts` if crawling triggers too often.
- The combine's `radius` 3.2 puts its exit spot at x 4.0, just inside the 4.1 reach of its front dividers (z 2.25..4.4); the spot is free because the dividers are ahead of it, but the walk-round path should use these boxes, not `radius`.
- No separate lintel box per door: the roof boxes and the cab walls either side of the door tunnel already frame the opening.
