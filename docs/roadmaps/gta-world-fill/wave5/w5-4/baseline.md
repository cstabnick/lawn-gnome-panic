# W5-4 baseline: body against vehicle boxes, before the fix

Per ground vehicle kind: the entry from 8 approach angles (45 degrees apart, from the vehicle radius + 2.5 m out, vehicle yawed 0.4 rad) and one exit from the driver seat.
Every frame the gnome is not seated, its three body spheres (hips r 0.16, chest 0.18, head 0.17, upright unless the pose says crouch or crawl) are tested against the W5-3 body boxes
(`collideBoxes`, the sphere shrunk by the 0.05 m skin so brushing a surface is not contact; the head is left out over the seat of a closed cabin, as the seated model does).
"Pen frames" are frames with a contact past the skin, "touch frames" any contact at all (raw radii). "Walk pen" are pen frames before the reach. "Worst" is the deepest contact past the skin (m), "worst touch" the deepest raw contact.
"Crawl frames" are frames in the crawl posture; "max jump" is the largest hips move between two frames (m).

| kind | frames | pen frames | angles hit | walk pen | exit pen | worst m | touch frames | worst touch m | crawl frames | max jump m |
|---|---|---|---|---|---|---|---|---|---|---|
| push-bike | 1105 | 233 | 6/8 | 0 | 11 | 0.258 | 255 | 0.308 | 0 | 0.138 |
| ride-on | 1307 | 391 | 8/8 | 1 | 17 | 0.570 | 423 | 0.620 | 0 | 0.137 |
| zero-turn | 1301 | 276 | 7/8 | 0 | 16 | 0.359 | 309 | 0.409 | 0 | 0.137 |
| combine | 3747 | 1383 | 8/8 | 22 | 53 | 1.295 | 1751 | 1.345 | 0 | 0.300 |
| lowrider | 1326 | 370 | 5/8 | 3 | 31 | 0.531 | 393 | 0.581 | 0 | 0.126 |
| boot-float | 2735 | 1616 | 8/8 | 3 | 70 | 0.459 | 1736 | 0.509 | 0 | 0.138 |
| snail-coach | 2279 | 762 | 8/8 | 113 | 73 | 0.480 | 875 | 0.530 | 0 | 0.134 |
| mulch-spreader | 1736 | 456 | 8/8 | 0 | 53 | 0.315 | 530 | 0.365 | 0 | 0.137 |
| hoa-van | 2058 | 857 | 8/8 | 0 | 109 | 0.282 | 1027 | 0.332 | 0 | 0.130 |
| taxi | 1451 | 482 | 8/8 | 0 | 2 | 0.564 | 512 | 0.614 | 0 | 0.135 |
| pot-rod | 1222 | 97 | 6/8 | 0 | 14 | 0.194 | 138 | 0.244 | 0 | 0.130 |
| lawn-roller | 1483 | 180 | 3/8 | 0 | 0 | 0.381 | 214 | 0.431 | 0 | 0.136 |
| teacup-trundler | 1239 | 121 | 8/8 | 0 | 17 | 0.282 | 151 | 0.332 | 0 | 0.137 |
| barrow-buggy | 1262 | 96 | 6/8 | 0 | 13 | 0.213 | 134 | 0.263 | 0 | 0.134 |
| bubble-mobile | 1280 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.137 |
| golf-cart | 1455 | 482 | 8/8 | 0 | 22 | 0.448 | 514 | 0.498 | 0 | 0.132 |
| spoke-gondola | 1311 | 117 | 8/8 | 0 | 13 | 0.203 | 157 | 0.253 | 0 | 0.136 |
| tea-tray-sled | 1084 | 0 | 0/8 | 0 | 0 | 0.000 | 0 | 0.000 | 0 | 0.136 |
| euro-hatch | 1423 | 164 | 4/8 | 0 | 0 | 0.150 | 184 | 0.200 | 0 | 0.130 |
| deux-pots | 1204 | 198 | 5/8 | 0 | 0 | 0.535 | 243 | 0.585 | 0 | 0.124 |
| wespa | 1271 | 43 | 3/8 | 0 | 0 | 0.197 | 95 | 0.247 | 0 | 0.137 |
| dirt-bike | 1271 | 22 | 2/8 | 0 | 0 | 0.121 | 32 | 0.171 | 0 | 0.137 |
| baguette-trike | 1307 | 147 | 4/8 | 0 | 0 | 0.170 | 166 | 0.220 | 0 | 0.135 |
| crepe-van | 1431 | 160 | 4/8 | 0 | 0 | 0.130 | 216 | 0.180 | 0 | 0.131 |
| ranger-buggy | 1256 | 259 | 6/8 | 0 | 0 | 0.224 | 295 | 0.274 | 0 | 0.123 |
| shell-camper | 1597 | 271 | 8/8 | 0 | 7 | 0.308 | 331 | 0.358 | 0 | 0.136 |
| cone-van | 1431 | 160 | 4/8 | 0 | 0 | 0.130 | 217 | 0.180 | 0 | 0.136 |
| bin-lorry | 1567 | 200 | 4/8 | 0 | 0 | 0.250 | 273 | 0.300 | 0 | 0.136 |
| fire-engine | 1567 | 200 | 4/8 | 0 | 0 | 0.201 | 277 | 0.251 | 0 | 0.136 |

**Totals:** 261 runs, 44706 frames, 9743 pen frames (past the skin), 11448 touch frames (any contact), 142 walk pen frames, 0 crawl frames, 261/261 runs ended seated or stood.
