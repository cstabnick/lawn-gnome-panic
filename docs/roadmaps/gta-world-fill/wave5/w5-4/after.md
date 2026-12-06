# W5-4 after: body against vehicle boxes, with the walk round, the body solver and the crawl

Per ground vehicle kind: the entry from 8 approach angles (45 degrees apart, from the vehicle radius + 2.5 m out, vehicle yawed 0.4 rad) and one exit from the driver seat.
Every frame the gnome is not seated, its three body spheres (hips r 0.16, chest 0.18, head 0.17, upright unless the pose says crouch or crawl) are tested against the W5-3 body boxes
(`collideBoxes`, the sphere shrunk by the 0.05 m skin so brushing a surface is not contact; the head is left out over the seat of a closed cabin, as the seated model does).
"Pen frames" are frames with a contact past the skin, "touch frames" any contact at all (raw radii). "Walk pen" are pen frames before the reach. "Worst" is the deepest contact past the skin (m), "worst touch" the deepest raw contact.
"Crawl frames" are frames in the crawl posture; "max jump" is the largest hips move between two frames (m).

| kind | frames | pen frames | angles hit | walk pen | exit pen | worst m | touch frames | worst touch m | crawl frames | max jump m |
|---|---|---|---|---|---|---|---|---|---|---|
| push-bike | 1163 | 0 | 0/8 | 0 | 0 | 0.000 | 125 | 0.046 | 0 | 0.155 |
| ride-on | 1366 | 0 | 0/8 | 0 | 0 | 0.000 | 126 | 0.048 | 0 | 0.546 |
| zero-turn | 1349 | 0 | 0/8 | 0 | 0 | 0.000 | 60 | 0.050 | 0 | 0.294 |
| combine | 4273 | 0 | 0/8 | 0 | 0 | 0.000 | 693 | 0.049 | 0 | 0.300 |
| lowrider | 1444 | 0 | 0/8 | 0 | 0 | 0.000 | 134 | 0.050 | 51 | 0.689 |
| boot-float | 2806 | 0 | 0/8 | 0 | 0 | 0.000 | 539 | 0.050 | 0 | 0.498 |
| snail-coach | 2363 | 0 | 0/8 | 0 | 0 | 0.000 | 503 | 0.050 | 0 | 0.383 |
| mulch-spreader | 1756 | 0 | 0/8 | 0 | 0 | 0.000 | 389 | 0.049 | 0 | 0.441 |
| hoa-van | 2094 | 0 | 0/8 | 0 | 0 | 0.000 | 455 | 0.050 | 0 | 0.393 |
| taxi | 1601 | 0 | 0/8 | 0 | 0 | 0.000 | 45 | 0.040 | 0 | 0.133 |
| pot-rod | 1207 | 0 | 0/8 | 0 | 0 | 0.000 | 98 | 0.048 | 0 | 0.587 |
| lawn-roller | 1570 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.131 |
| teacup-trundler | 1226 | 0 | 0/8 | 0 | 0 | 0.000 | 82 | 0.049 | 0 | 0.558 |
| barrow-buggy | 1286 | 0 | 0/8 | 0 | 0 | 0.000 | 52 | 0.049 | 0 | 0.401 |
| bubble-mobile | 1330 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.137 |
| golf-cart | 2195 | 0 | 0/8 | 0 | 0 | 0.000 | 641 | 0.050 | 707 | 0.267 |
| spoke-gondola | 1340 | 0 | 0/8 | 0 | 0 | 0.000 | 98 | 0.050 | 0 | 0.546 |
| tea-tray-sled | 1110 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.136 |
| euro-hatch | 1467 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.130 |
| deux-pots | 1314 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.117 |
| wespa | 1329 | 0 | 0/8 | 0 | 0 | 0.000 | 52 | 0.016 | 0 | 0.137 |
| dirt-bike | 1333 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.137 |
| baguette-trike | 1356 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.135 |
| crepe-van | 1507 | 0 | 0/8 | 0 | 0 | 0.000 | 96 | 0.049 | 0 | 0.131 |
| ranger-buggy | 1376 | 0 | 0/8 | 0 | 0 | 0.000 | 27 | 0.011 | 0 | 0.116 |
| shell-camper | 1637 | 0 | 0/8 | 0 | 0 | 0.000 | 156 | 0.043 | 0 | 0.149 |
| cone-van | 1507 | 0 | 0/8 | 0 | 0 | 0.000 | 100 | 0.049 | 0 | 0.131 |
| bin-lorry | 1627 | 0 | 0/8 | 0 | 0 | 0.000 | 145 | 0.050 | 0 | 0.136 |
| fire-engine | 1627 | 0 | 0/8 | 0 | 0 | 0.000 | 145 | 0.050 | 0 | 0.136 |

**What changed (src/mount.ts, src/mountBody.ts, src/anim/procedural/climb.ts, src/vehicleBody.ts):**
- The walk follows a grid path round the body boxes (`walkRoute`, 0.3 m clearance, corners cut by string pulling), in vehicle-local waypoints so a moving vehicle carries it. An open-top vehicle is entered from the seat's side (the exit side for a centre seat when the gnome is dead ahead or behind), not over its bonnet or tail.
- The climb's foot is outside the real body edge (`routeOf` `bodyEdge`, from the boxes, not the hand-set radius).
- Each climb frame the three body spheres are tested against the boxes (`solveBody`): clear plan point = no change; else the cheapest clear lift over a sill, back-off, side step, duck (crouch) or crawl, close to last frame's; the offset eases back at 1.5 m/s and closes before the seat; with nothing clear the hips go to the nearest free spot (`resolveContacts`). The limbs' holds move with the hips.
- A crawl runs the plan clock slower (about 0.4 m/s) and ends when the plan's seat point is clear; the pose carries `posture` ('upright' | 'crouch' | 'crawl') and `bodyOffset` for W5-5.
- The combine got a slot through its cab wall on the exit side in `vehicleBody.ts` (it had no way in).
- The seated hand-over (`settle`, `rideAuto`, `seatWeight`) is untouched: the seated event pose is exactly `seatWorld`.
- Known: where a sill or rim appears the hips can pop up to 0.65 m in one frame on a few kinds (see "max jump").

**Totals:** 261 runs, 47559 frames, 0 pen frames (past the skin), 4761 touch frames (any contact), 0 walk pen frames, 758 crawl frames, 261/261 runs ended seated or stood.
