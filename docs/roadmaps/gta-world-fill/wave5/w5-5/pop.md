# W5-5 hip pop before

Per ground kind, 8 approach angles in plus one exit. The hips height is the pose y plus the model hip pivot (0.3 m), every climbing frame.
"Max step" is the largest one-frame change (m) over the runs, with its angle and frame; "max rate" the largest rise over a quarter second (m/s); "crawl frames" the frames in the crawl posture.

| kind | max step m | angle | frame | max rate m/s | crawl frames |
|---|---|---|---|---|---|
| push-bike | 0.101 | 1 | 59 | 1.00 | 0 |
| ride-on | 0.503 | 1 | 67 | 2.52 | 0 |
| zero-turn | 0.259 | 0 | 21 | 1.76 | 0 |
| combine | 0.104 | 0 | 278 | 0.97 | 0 |
| lowrider | 0.592 | 0 | 69 | 2.97 | 51 |
| boot-float | 0.436 | 1 | 205 | 2.06 | 0 |
| snail-coach | 0.359 | 0 | 77 | 2.24 | 0 |
| mulch-spreader | 0.410 | 0 | 73 | 2.25 | 0 |
| hoa-van | 0.358 | 1 | 74 | 2.24 | 0 |
| taxi | 0.038 | 0 | 87 | 0.82 | 0 |
| pot-rod | 0.532 | 0 | 17 | 2.62 | 0 |
| lawn-roller | 0.016 | 0 | 17 | 0.91 | 0 |
| teacup-trundler | 0.507 | 0 | 65 | 2.46 | 0 |
| barrow-buggy | 0.384 | 0 | 72 | 2.19 | 0 |
| bubble-mobile | 0.011 | 0 | 37 | 0.60 | 0 |
| golf-cart | 0.115 | 0 | 12 | 1.01 | 707 |
| spoke-gondola | 0.010 | 0 | 39 | 0.48 | 0 |
| tea-tray-sled | 0.010 | 0 | 48 | 0.48 | 0 |
| euro-hatch | 0.016 | 0 | 9 | 0.76 | 0 |
| deux-pots | 0.016 | 0 | 9 | 0.77 | 0 |
| wespa | 0.016 | 0 | 13 | 0.87 | 0 |
| dirt-bike | 0.016 | 0 | 13 | 0.87 | 0 |
| baguette-trike | 0.016 | 0 | 86 | 0.88 | 0 |
| crepe-van | 0.031 | 0 | 71 | 0.74 | 0 |
| ranger-buggy | 0.016 | 0 | 79 | 0.84 | 0 |
| shell-camper | 0.060 | 1 | 70 | 0.85 | 0 |
| cone-van | 0.031 | 0 | 71 | 0.74 | 0 |
| bin-lorry | 0.034 | 0 | 83 | 0.84 | 0 |
| fire-engine | 0.034 | 0 | 83 | 0.84 | 0 |

Kinds over 0.1 m in one frame: push-bike, ride-on, zero-turn, combine, lowrider, boot-float, snail-coach, mulch-spreader, hoa-van, pot-rod, teacup-trundler, barrow-buggy, golf-cart.

- push-bike (angle 1), hips height around frame 59: 0.417, 0.428, 0.439, 0.45, 0.551, 0.554, 0.559, 0.565
- ride-on (angle 1), hips height around frame 67: 0.504, 0.51, 0.511, 0.513, 1.016, 1.019, 1.024, 1.029
- zero-turn (angle 0), hips height around frame 21: 0.765, 0.775, 0.894, 0.884, 0.625, 0.591, 0.558, 0.562
- combine (angle 0), hips height around frame 278: 2.615, 2.618, 2.62, 2.624, 2.728, 2.732, 2.738, 2.743
- lowrider (angle 0), hips height around frame 69: 0.617, 0.609, 0.601, 0.642, 1.234, 1.226, 1.219, 1.212
- boot-float (angle 1), hips height around frame 205: 1.485, 1.495, 1.505, 1.491, 1.928, 1.939, 1.951, 1.963
- snail-coach (angle 0), hips height around frame 77: 0.612, 0.623, 0.634, 0.695, 1.054, 1.054, 1.054, 1.054
- mulch-spreader (angle 0), hips height around frame 73: 0.563, 0.574, 0.585, 0.596, 1.006, 1.006, 1.006, 1.006
- hoa-van (angle 1), hips height around frame 74: 0.58, 0.64, 0.601, 0.662, 1.02, 1.02, 1.02, 1.02
- pot-rod (angle 0), hips height around frame 17: 1.031, 1.045, 1.06, 1.029, 0.498, 0.495, 0.488, 0.477
- teacup-trundler (angle 0), hips height around frame 65: 0.656, 0.638, 0.465, 0.471, 0.978, 0.986, 0.994, 1.002
- barrow-buggy (angle 0), hips height around frame 72: 0.539, 0.541, 0.545, 0.577, 0.96, 0.971, 0.983, 0.971
- golf-cart (angle 0), hips height around frame 12: 0.955, 0.942, 0.928, 0.913, 0.798, 0.782, 0.766, 0.75

## After (W5-5)

Full table: `pop-after.md` (same probe, `PROBE_TITLE="W5-5 hip pop after" PROBE_OUT=<file> npx vitest run src/anim/hipPop.probe.test.ts` from `games/gnome-theft-auto`).

Largest one-frame hips step over the 8 angles in plus one exit, before and after:

| kind | before m | after m |
|---|---|---|
| lowrider | 0.592 | under 0.1 |
| pot-rod | 0.532 | 0.203 |
| teacup-trundler | 0.507 | under 0.1 |
| ride-on | 0.503 | under 0.1 |
| boot-float | 0.436 | under 0.1 |
| mulch-spreader | 0.410 | under 0.1 |
| barrow-buggy | 0.384 | under 0.1 |
| snail-coach | 0.359 | 0.164 |
| hoa-van | 0.358 | under 0.1 |
| zero-turn | 0.259 | under 0.1 |
| golf-cart | 0.115 | 0.088 |
| combine | 0.104 | 0.03 |
| push-bike | 0.101 | 0.086 |

Worst before: 0.592 m (lowrider). Worst after: 0.203 m (pot-rod), then 0.164 m (snail-coach). Every other kind is under 0.1 m.

How: `stepMount` looks 1.8 s ahead on the climb plan (every frame for the first 0.15 s, then every 0.05 s) and asks the body solver what lift a sill or rim at each point will need.
The hips are held at least `need - 0.6 m/s * tau` high (`minUp` in `solveBody`), so they rise at the climb's own pace and arrive as the rim does.
When the plan comes to a rim faster than the hips can rise to it (the first frames of an exit, a rim at the foot of the climb), the plan clock waits for the hips (at most 1.5 s, and not at all when the lift cannot rise), so a rise is never a jump.
`solveBody` also moves the offset to the clear neighbour nearest its choice (1.5 m/s) instead of straight to the choice; it only snaps when no neighbour is clear.

Remaining: pot-rod and snail-coach have a slot where a bar over the rim shuts the way a lifted body would take, and the clear spot above the bar is not reachable by a continuous lift; they keep a bounded pop (0.20 and 0.16 m).
A real fix is a different horizontal path there (back off or step aside before the rim), not a lift.
