# W3-2 baseline probe

Probe over the finished paint grid (landforms on), cells within 40 m of a border, per 10 m bucket and side. "Before" is
the old texture rule (any painted cell keeps its paint; only unpainted cells blend). "After" is this change (ambient
fill paint grass/meadow/forest/moss/straw blends too; rock, trail dirt, mud, gravel, ice, snow, sand and farm keep
their paint). "Other-region base" counts cells whose base ground comes from the region across the border.

Finding: Turfton and the Dust Flats have no paint at the border, so they already blend (no hard switch there). The
hard switch is Mossy Wood: its forest/moss fill paints about every cell, so on the Mossy Wood side of the Loch Moss
border only 12 of 1510 cells (then 0) showed Loch Moss ground, against 25-45% on the unpainted Loch Moss side. Mud
(river) and Loch Moss shore gravel are real paint and stay.

## turfton | dust-flats

| side | dist m | cells | painted | paint kinds | other-region base before | after |
|---|---|---|---|---|---|---|
| dust-flats | 0-10 | 880 | 0 |  | 381 | 381 |
| dust-flats | 10-20 | 1138 | 0 |  | 329 | 329 |
| dust-flats | 20-30 | 1176 | 0 |  | 192 | 192 |
| dust-flats | 30-40 | 1216 | 0 |  | 75 | 75 |
| turfton | 0-10 | 1080 | 0 |  | 458 | 458 |
| turfton | 10-20 | 1080 | 0 |  | 319 | 319 |
| turfton | 20-30 | 1080 | 0 |  | 193 | 193 |
| turfton | 30-40 | 1080 | 0 |  | 56 | 56 |

## mossy-wood | loch-moss

| side | dist m | cells | painted | paint kinds | other-region base before | after |
|---|---|---|---|---|---|---|
| loch-moss | 0-10 | 1519 | 544 | gravel:467 forest:31 mud:46 | 392 | 404 |
| loch-moss | 10-20 | 1552 | 390 | gravel:388 grass:2 | 330 | 330 |
| loch-moss | 20-30 | 1588 | 344 | gravel:344 | 218 | 218 |
| loch-moss | 30-40 | 1618 | 423 | gravel:423 | 82 | 82 |
| mossy-wood | 0-10 | 1510 | 1482 | forest:854 mud:551 gravel:13 moss:63 grass:1 | 12 | 411 |
| mossy-wood | 10-20 | 1524 | 1523 | forest:813 mud:641 moss:64 grass:5 | 0 | 267 |
| mossy-wood | 20-30 | 1540 | 1540 | forest:1074 mud:459 moss:3 grass:4 | 0 | 162 |
| mossy-wood | 30-40 | 1552 | 1548 | forest:1234 mud:312 grass:2 | 0 | 66 |
