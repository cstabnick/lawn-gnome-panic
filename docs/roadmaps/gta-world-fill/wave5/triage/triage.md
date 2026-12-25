# Wave 5 triage: entry/exit collision ("realistic movement") and NPC drive-through

Game: `games/gnome-theft-auto` (GTA). Branch `gta-next`. Read-only triage; no code changed.

Requests (verbatim, abridged): (1) the gnome phases through the vehicle body while getting in; collide, a little
forgivingly; crawl if it must, then sit back up procedurally; model steps like the strand game (Homeward Gnome) without
its gameplay. (2) After a while NPCs drive through the player's vehicle.

## 0. The strand idea (Homeward Gnome, `games/homeward-gnome/src/walk/`)

How it moves the body (`gait.ts solveGait`, `signals.ts toSignals`, `special.ts solveSpecial`, `rules/move.ts`):

1. **Stance pins the foot in the world.** When a leg enters stance its landing point is fixed in world space
   (`pos + fwd * HIP_H * tan(alpha)`); the leg angle is then *derived* from where that pin is relative to the hip
   (`atan2(-along, HIP_H)`), so feet never slide. Swing sweeps the leg back-to-front to the next predicted landing.
2. **The ground decides the body.** Ground height is sampled under each foot line at -0.3/0/+0.3 m; the hips drop to
   the lower foot, the higher leg is shortened (knee bend), the rigid-leg vault gives the bob (`1 - cos x`, flattened).
3. **The sim, not a clock, picks the mode.** `rules/move.ts` checks the next surface: a small rise is a `stepup`,
   too high is blocked (velocity 0), never a pass-through. Pace (stride, frequency) comes from speed and load.
4. **Modes are whole poses, blended.** `special.ts` returns one pose per mode (step-up, fall, get-up lying -> sit ->
   stand, sit, climb) and blends 0.2 s on every mode change (pack/unpack of the last pose).
5. Everything is pure numbers through `@lawn/procedural` signals, so it tests headless.

**Generic (could live in `packages/procedural`):** the stance-pin / swing step placer (feet pinned in a given frame,
landing predicted ahead, projected onto a support height function); the "sample support under each foot, drop hips to
the lower one" rule; the mode machine with blended transitions; a get-up style multi-stage recovery (low -> sit -> up).
**Game-specific (stays in Homeward):** its surfaces (mud stick, rock, water depth, rope bridges), load/stamina/hod
modifiers, wind, ladder/rope/zip/haul poses, and the tuning in its `config.ts`. Homeward is not edited in this wave
(repo rule); it can adopt the package helpers later.

## 1. Diagnosis, request 1: why the gnome phases through the vehicle

No part of the entry or exit knows the vehicle's 3D body. `VehicleSpec` carries only `radius`, `halfWidth` (the 2D
collision capsule, `collide.ts vehicleCapsule`), `seat`, `doors[].at`, and optional `climb` step heights. There is no
box shape, roof, sill, door-frame top, seat back or bonnet in the data the solver reads.

- **Walk phase, `src/mount.ts stepMount` case `'walk'` (l.285-301):** the gnome moves in a straight line from where it
  stands to `standing()` (the chosen door's ground spot, or the rim point at `radius + MOUNT.standOff` radially for
  open-tops). There is no gnome-vs-vehicle collision at all (the on-foot player in `player.ts` collides only with
  `world.boxes`; vehicles are not in it). Approaching a closed car from the nose or tail, the line to the nearest
  door's ground spot cuts through the bonnet or boot corner.
- **Climb phase, `src/anim/procedural/climb.ts routeOf` + `planClimb` + `sampleClimb`, driven from
  `mount.ts planFor` (l.187):** the climb is a 2D "plane" on the straight line from the stand spot to the seat. It
  assumes the body is a single vertical edge (the door plane `planeX`, or `spec.radius` at the nose/tail) with empty
  space behind it: the steps sit just outside that edge, and the `'final'` stage lerps the hips in a straight line from
  the last step to the seat (`hips = lerp2(start, end, e)`). Nothing checks the torso, head or hat against the sill,
  door-frame top, roof, windscreen, steering wheel, roll bar or seat back. For an open-top the route comes from
  whatever angle the gnome walked up from, so from the front quarter it runs over the engine deck and through the
  wheel/screen; for a low closed car the head and hat pass through the roof line at the door frame.
- **Exit** plays the same plan in reverse (`sampleClimb(plan, dur - t)`), so it clips the same way.
- **Tests do not catch it:** `anim/climb.test.ts` "no clipping" checks only the gnome's *own* limbs against its own
  torso (`armPenetration`, `footPen`), and "hips never sink" forbids any dip (which a crawl needs: see Risks).
- `enter.ts solveEnterSignals` itself is fine: it points limbs at targets. It is the targets and the hips path that
  ignore the body.

## 2. Diagnosis, request 2: why NPCs drive through the player's vehicle after a while

Main cause: **off-screen "ghost" cars drawn as impostors near the player do not know the player's vehicle exists.**

- `src/traffic.ts updateGhosts` (l.1016-1038): ghosts within `TRAFFIC.liveRadius` (150 m) become real vehicles only
  while `live < TRAFFIC.maxLive` (20, `config.ts` l.695). Live cars only go back to ghosts past `liveRadiusOut`
  (175 m), so in town the 20 live slots fill up after a while, and every further ghost inside 150 m stays an impostor
  (impostors are drawn out to `hideDistance + 40` = 440 m, i.e. also right next to the player).
- `src/trafficSim.ts advanceGhost` (l.198-226): a non-live ghost brakes only for a `lead` found in
  `groups` keyed `"from>to"`, i.e. other *ghosts* on the same or next segment. The player's vehicle (stolen cars
  leave the population via `detachDriver -> dropGhost`), parked cars and quest cars are never ghosts, so the impostor
  drives straight through them.
- `traffic.ts` l.1032-1033 makes it worse: a ghost that overlaps any vehicle (`Math.hypot(o.x - g.x, ...) < r + R + 0.5`)
  is *refused* materialization ("waits as an impostor a moment longer") and keeps driving, so the moment it touches
  the player's car it is locked into ghost mode until it has passed through. That is the visible drive-through.
- `collideVehicles` (`vehicles.ts` l.775) is not at fault: it only sees `vehicles` (live cars), and ghosts are not in it.

Secondary contributor (live cars, not a pass-through but reads as one when shoving a light car):
`traffic.ts drive` l.672-679 + `blockerAhead` l.472/488: after `d.patience` (1.5-3.5 s) stopped behind the player's
still car, the driver enters passing mode and, while the car is still dead ahead, `creep` throttles toward
`CREEP_SPEED` (2.5 m/s) into it; `collideVehicles` then shoves the player's lighter car by mass ratio.

## 3. Design: "realistic movement" in `packages/procedural`

Goal: a small, generic body-motion kit a game feeds with its own obstacles and goal points. Pure numbers, no three.js,
in the package's `Signals`/`Pose` contract. Three new modules:

**(a) `body.ts`: a forgiving body proxy.** A body is 3 spheres in the body frame, scaled by a `posture` 0..1
(1 upright, ~0.6 crouch, ~0.35 crawl): hips (r 0.16 at 0.30 m), chest (r 0.18 at 0.55 m), head+hat (r 0.17 at 0.85 m;
posture lowers and pushes chest/head forward). Obstacles are oriented boxes `{c:[x,y,z], h:[hx,hy,hz], yaw}` in one
shared frame (GTA: vehicle-local). `contact(spheres, boxes, skin)` returns per-sphere depth and normal (sphere vs OBB:
clamp to box, distance). **Skin** (default 0.05 m): penetration up to `skin` is ignored (brushing a sill or a door
edge never stops the gnome); only depth beyond skin counts. Cost: 3 spheres x N boxes (N <= 8) = 24 cheap tests.

**(b) Contact response: re-solve, do not freeze.** `resolveFree(point, posture, boxes, skin)` pushes a desired body
position out along the summed normals (3 iterations max) to the nearest free point. The mover moves toward the
*resolved* point each frame, and the limb targets (hands on a grip, feet on a support) are re-projected onto the
nearest box surface (`nearestSurface(p, boxes)`: closest point on the closest box, with its normal), so a blocked body
slides along the surface and the hands/feet stay planted on something real.

**(c) The move machine (`move.ts`).** States: `approach -> contact -> crawl -> sitUp -> seated` (exit runs
`seated -> unseat -> crawl -> stand`). Transitions are geometric, not timed:
- `approach`: walk the free path (the game supplies a path round its obstacles; GTA walks round the capsule).
- `contact`: hands find grips, feet go onto support (the strand step placer, below). Each frame try posture 1 at the
  next hips point; if `contact` is over skin, try crouch, then crawl posture (`lowestClear`).
- `crawl`: entered when only crawl posture is clear (a low door frame, under a roof, over a bonnet). The body moves
  along the support surface (sill, floor, seat cushion) on hands and knees toward the sit point; gait = diagonal pairs
  (L hand + R knee, then R hand + L knee) using the same stance-pin rule.
- `sitUp`: at the sit point, posture rises back to 1 only as far as `lowestClear` allows (under a roof it stops at
  the seated height), hips settle onto the seat; then `seated` hands over to the existing riding pose unchanged.
**Step placement (from the strand game):** `placeStep(state, hips, dir, support)` pins each stance foot/knee/hand in
the obstacle frame, predicts the next landing a stride ahead, and projects it onto `support(x, z) -> height | null`
(a box top or the ground). Hips height = lowest planted support + leg length x posture (Homeward's "drop to the lower
foot"). Mode changes blend 0.2 s as in `special.ts`.

**(d) Pace stays: the body sets the time.** Durations come from distances at body speeds (`rise` 0.65 m/s, `slide`
1.8 m/s, `foot` 0.22 s, grip 0.4-0.6 s from W4-13 `PACE`), plus `crawl` ~0.6 m/s and sit-up at `rise` speed. No
phase takes a fixed clock time; the plan's total is the sum of what the body has to do.

**Generic (package):** body proxy + contact with skin, `resolveFree`, `nearestSurface`, `lowestClear`, the move
machine, the step placer, pace helpers. Tests in the package with a fake box world (second consumer, as
`generic.test.ts` does today).
**Stays in GTA:** the vehicle body boxes (new data, see W5-3), seat points (`seats.ts`), door openings and which
door, the walk-round path, the route from stand to seat (`climb.ts routeOf`, now fed by the machine), the conversion
seam (`anim/procedural/layer.ts toSignals`), the crawl/sit-up pose on the gnome rig (`enter.ts`), and the riding pose.

Box source for GTA: there are no body shapes in the data today. Derive them once per kind from the built prefab
(per named child `Box3` in vehicle-local space, merged to <= 8 boxes, cached), the same way `anim/seatBackMeasure.ts`
already builds the prefab for its rays, with a door-frame "lintel" box per door taken from the door's mesh. Guard it
with a test (seat and stand spots must be free).

## 4. Tasks

Owner model: one Sonnet lead per task, Haiku workers for split-out tests. IDs in order of priority.

| ID | Task | Owner | Files owned | Depends |
| --- | --- | --- | --- | --- |
| W5-1 | NPC drive-through fix | Sonnet lead (+1 Haiku: test) | `src/traffic.ts`, `src/trafficSim.ts`, new `src/traffic.playerBlock.test.ts` | none |
| W5-2 | Generic body kit in `@lawn/procedural` | Sonnet lead (+1 Haiku: package tests) | `packages/procedural/src/body.ts`, `move.ts`, `step.ts`, their tests, `index.ts`, `README.md` | none |
| W5-3 | GTA vehicle body boxes | Sonnet lead | new `src/vehicleBody.ts`, `src/vehicleBody.test.ts` | W5-2 (box type only) |
| W5-4 | Entry/exit path uses the body (walk round, collide, crawl, sit up) | Sonnet lead | `src/mount.ts`, `src/anim/procedural/climb.ts`, `src/anim/climbProbe.ts`, `src/anim/exitProbe.ts`, `src/anim/climb.test.ts`, `src/anim/exit.test.ts`, new `src/anim/bodyClip.test.ts` | W5-2, W5-3 |
| W5-5 | Crawl and sit-up pose on the rig, wiring, demo | Sonnet lead | `src/anim/procedural/enter.ts`, `src/anim/procedural/layer.ts`, `src/player.ts` (drawMount only) | W5-4 |

**W5-1 Done when:** (1) non-live ghosts treat non-ghost vehicles as leads: `updateGhosts` passes the live non-ghost
vehicles (player's, parked, quest) to `stepGhosts`, projected onto the lane they sit in (`laneT` within half a lane
width), and `advanceGhost` stops `ghostGap` short of them; (2) a ghost overlapping a vehicle stops instead of driving
on (l.1033 no longer lets it pass through); (3) when `live >= maxLive`, the farthest live car is dematerialized to free
a slot for a ghost nearer than it (so near the player everything is live); (4) creep in passing mode only when the
lateral offset already clears the blocker (no pushing into a still player car); (5) new test: player car parked
across a lane, population at `maxCars`, `live == maxLive`, 120 s simulated: no ghost pose and no live capsule ever
overlaps the player's capsule by more than 0.1 m; (6) `npm test -w games/gnome-theft-auto` (all `traffic.*` tests)
and `npm run build -w games/gnome-theft-auto` pass.

**W5-2 Done when:** `body.ts` (proxy, `contact` with skin, `resolveFree`, `nearestSurface`, `lowestClear`), `step.ts`
(stance-pin step placer with support projection, biped and diagonal crawl gaits), `move.ts` (the state machine of
section 3c, pace-driven durations) are exported; package tests: brushing within skin is free; a box over the path
gives crawl and a later sit-up; a box at the goal resolves to the nearest free point (no freeze, no NaN); feet stay
pinned (< 1 cm drift) through stance; pure (same inputs, same outputs); `npm test -w packages/procedural` passes;
README documents the contract. No game files touched.

**W5-3 Done when:** `bodyBoxes(spec)` returns <= 8 vehicle-local OBBs per ground vehicle kind (cached per kind,
built once from the prefab) plus a lintel box per door; test: every seat point and every door/rim stand spot is free
of boxes for the gnome proxy at posture 1 (seated proxy for the seat), every ground kind has a non-empty set, and the
boxes lie inside `radius` / `halfWidth + 0.1`; build passes.

**W5-4 Done when:** the walk phase follows a path round `vehicleCapsule + skin` (never inside it); the climb route is
sampled through the W5-2 machine against `bodyBoxes`, with crawl where the upright proxy does not fit and a sit-up at
the seat; exit runs the same machine reversed. New `bodyClip.test.ts`: every ground kind x 8 approach angles, enter
and exit, max proxy penetration into the body boxes <= skin + 0.03 m at every frame; pace tests keep passing;
"hips never sink" becomes "never sink unless the plan crawls, and then only during `crawl`"; the sequence still ends
exactly at `seatWorld` with the `'seated'` event, and the exit still ends at the door with `'stood'`; the W4-13
baseline tables are regenerated and the diff explained in `wave5/w5-4/after.md`; build passes.

**W5-5 Done when:** `enter.ts` solves a crawl pose (hands and knees from the step placer's targets, body pitched by
posture) and the sit-up blend into the seated pose; `layer.ts` carries `posture` and crawl limb targets through the
seam; `player.ts drawMount` applies posture as `lift`; no change to the riding pose after `'seated'` (`seatBack`,
`seatThrough`, `seatWeight`, `rideSea`, `round3` tests pass); smoke (`bash tools/smoke.sh`) clean; a demo GIF of a
low car (euro-hatch) and a van entry recorded with `npm run demo -- <demo.json> --gif`, phone viewport checked.

## 5. Risks

- **Phone performance.** Keep the proxy to 3 spheres per gnome and <= 8 boxes per vehicle, and run contact only for
  the gnome in a mount sequence (the player, and later a few NPC drivers), never for seated riders or traffic. Body
  boxes are built once per kind and cached; no per-frame allocation in `contact`/`resolveFree` (reuse scratch arrays).
  W5-1's extra ghost leads are O(non-ghost vehicles x lanes) per frame: bucket them by segment key once per frame.
- **Seated pose and the existing exit.** The hand-over at `'seated'` must stay byte-identical: `settle` still snaps to
  `seatWorld`, `rideAuto`/`animator` untouched. The W4-13 tests (`climb.test.ts`, `exit.test.ts`, the probes) pass
  today and assert monotonic hips; a crawl deliberately breaks that, so W5-4 must narrow the assertion, not delete it,
  and keep the pace and "ends in the seat / at the door" checks as they are.
- **Box quality.** Per-child prefab bounding boxes are loose for rotated or curved parts (bubble-mobile, screens);
  a too-big box makes the solver crawl everywhere. The skin and the W5-3 "stand and seat spots are free" test bound
  this; per-kind overrides in `vehicleBody.ts` are the fallback.
- **Moving vehicles.** All of it must stay in vehicle-local space (as the W4-13 plan already is) so a car that rolls
  or turns carries the gnome; the existing "moving, turning vehicle" climb tests must keep passing.
- **Traffic behaviour change (W5-1).** Swapping live slots and making ghosts queue behind the player can create
  queues behind a parked player car; the wedge/reverse/re-route logic must still clear them (the existing
  `traffic.ghosts`, `traffic.collide`, `traffic.corners` tests cover that).
