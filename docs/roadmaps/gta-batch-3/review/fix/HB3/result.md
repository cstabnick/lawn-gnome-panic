# HB3 result: NPC driving (turn overshoot, traffic collisions)

Branch `fix/HB3` (from `gta-batch-3b`). User reports: L119 "some traffic collision doesn't work. gnomes continue to
regularly overshoot on turns", L93 "fix the npc driving... they turn like its arcade mode still". Done by the lead alone
(the work was one tangled diagnosis in `traffic.ts` / `npcChassis.ts`, cheaper than writing issues).

## Turn overshoot

Measured by `src/traffic.corners.test.ts`: live seeded traffic (12 cars, 90 s of game time, 60 Hz) on the real road
graph round the Turfton grid (0, -60), the Skyway decks and ramps (255, -60), the Trellis Cross roundabout (-950, -30) and
Pardonlin's 7 m streets (-1594, 153). Every calm car's distance from its lane path (the lane line of its segment, the one
before and the one after, joined where the lane lines meet; U-turns at dead ends cross over at the node). "Wide" is the
part to the outside of the bend (swinging out). Each spot runs twice: every car on the Casual sim chassis, and every car on
the arcade step (far cars). A last case checks that every handling preset the player can pick gives identical NPC driving.

| Spot | Model | Before: max / p99 / wide max (m) | After: max / p99 / wide max (m) |
|---|---|---|---|
| Turfton grid | Casual chassis | 23.68 / 12.50 / 23.68 | 1.53 / 1.37 / 0.97 |
| Turfton grid | arcade | 5.26 / 3.10 / 5.26 | 1.25 / 1.13 / 0.56 |
| Skyway | Casual chassis | 35.85 / 22.68 / 35.85 | 1.76 / 1.36 / 0.52 |
| Skyway | arcade | 7.24 / 3.64 / 7.24 | 1.41 / 1.13 / 0.78 |
| Trellis Cross roundabout | Casual chassis | 3.25 / 2.71 / 3.12 | 1.56 / 1.23 / 0.58 |
| Trellis Cross roundabout | arcade | 2.35 / 1.89 / 1.36 | 1.29 / 1.01 / 0.55 |
| Pardonlin | Casual chassis | 18.95 / 11.34 / 18.95 | 1.55 / 1.25 / 0.55 |
| Pardonlin | arcade | 3.27 / 1.77 / 3.27 | 1.50 / 1.05 / 0.49 |

Thresholds now pinned: max < 2.0 m, p99 < 1.5 m (the max includes the planned corner cut, up to 1.3 m inside), wide max
< 1.2 m, wide p99 < 0.6 m. In the live game (dev server, headless Edge, 40 s per spot, real frame rate, 22-38 live cars):
Turfton max 1.56 / p99 1.16, Skyway 1.77 / 1.21, roundabout 1.53 / 1.26, Pardonlin 3.32 / 1.15 (one outlier sample).

Causes found, in order of size:
1. **Chassis steering went through the analog stick curve.** NPC commands reached the controller as `source: 'stick'`,
   so the dead zone and response gamma turned a planned 0.4 steer into ~0.2: every bend at half the lock it needed.
2. **A stale chassis on re-materialize.** A car that went off-screen kept its chassis (WeakMap); coming back, only its
   position was carried over, so it reappeared facing and moving the old way and drove a loop (the 13-36 m outliers).
3. **The aim point stopped at the end of the segment, and a driver with no errand chose its turn on arrival**, so cars
   saw a corner only when they reached it. Corner speed came from the arcade turn rate, braking started at 22 m with a
   weak proportional brake.
4. A car far off its line aimed at a point behind it with a near-zero curvature (drove away), and the path snap only
   looked at the first two segments (a car mid-segment snapped back and turned round).

Fix (`npcChassis.ts`, `traffic.ts`): one shared driving model, `NPC_DRIVE` + `pursuitCurvature`, `steerForCurvature`
(chassis: wheelbase, understeer and lock; arcade: turn rate and grip), `speedForCurvature` (lateral accel 3.4 m/s^2,
never above half the tyres' grip), `approachSpeed` (plan braking at 3.2 m/s^2), `throttleFor`, `minTurnRadius`, and
`driveToward` for scripted drivers; commands flagged `exact` go to the chassis as `'wheel'` input with no extra lag or
limit. Traffic builds the lane path ahead (previous corner, this segment, up to three nodes along the errand), rounds each
corner with an arc (cut at most 1.3 m, within half of each side so roundabout chords become one ring, never tighter than
the car can turn; U-turns as a half circle), pure-pursues it (look 2.5-8 m), and slows for every bend within 70 m. The
segment advances at the apex. No-errand drivers pick their next turn early. The chassis is dropped on materialize and
dematerialize.

**Police and scripted drivers (G7#5):** Hat Watch pursuit vans now drive on the same model and get the chassis
(`assignNpcChassis` takes `'police'`, pursuits ranked first, `maxCars` 8 -> 10); the 21 m/s clamp on the body became a
speed target. World-event haulers, escorts, drag rivals and the runaway combine (`worldEvents.ts`), street-event cars
(`events/kit.ts`), quest attackers (`objectivesAction.ts`) and the follow-quest leader / hauler (`objectivesDrive.ts`)
use `driveToward`. Four of those steered with the wrong sign (`+diff`, turning away from their target); fixed by the move.

## Traffic collisions

Tests per pair, `src/traffic.collide.test.ts` (real vehicles, real chassis, app.ts frame order) and
`src/traffic.ghosts.test.ts`:

| Pair | Before | Fix |
|---|---|---|
| Player car vs stopped NPC chassis car (rear-end) | **broken**: NPC body got 0.66 m/s, only a per-frame positional nudge | `collideVehicles` / `kick` push the NPC chassis body (`vehicles.ts chassisOf`, lookup registered by `npcChassis.ts`) |
| Player car vs NPC chassis car (side hit) | **broken**: no sideways velocity, a stale `v.knock` left on it | same |
| Knock on an NPC chassis car (explosion, mulch slick) | **broken**: spin lost, slide only as a nudge | `stepNpcCar` turns `v.knock` into body velocity and spin; mulch slick uses `chassisOf` |
| Live NPC car vs off-screen car (ghost / impostor) | **broken**: drove straight through it | `blockerAhead` also looks at ghosts within 40 m (same level) |
| NPC arcade car stopping behind anything at cruise | stopped touching it (look-ahead 6.4 m centre to centre, ~4 m braking) | look-ahead adds braking distance and big blockers' size; a waiting car holds 1.5 m further back (no creep/stop chatter) |
| NPC vs NPC head-on: chassis/chassis, chassis/arcade, arcade/arcade | ok | pinned |
| NPC chassis / arcade car into a wall | ok | pinned |
| Deck car vs street car under it | ok (1.5 m height gate) | pinned |

Capsule shapes (FX04) are used throughout: `collideVehicles` and the chassis sweep already shared them.

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: exit 0, 558 files / 5756 tests pass (4 files skipped as before).
- `npm run quest-sim:suites -w games/gnome-theft-auto`: exit 0, 17 files / 214 tests pass (follow, chase and race quests).
- `bash tools/smoke.sh http://localhost:5603/ gta-gnomlet`: SMOKE OK. Dev server on 5603 stopped.
- `packages/vehicle` not touched.

## Not done / notes

- Race rivals (`raceTrack/raceAi.ts`) still send the old non-exact command (stick curve, `NPC_ASSIST` limits): their pace is
  tuned against quest-sim race budgets (FX04 had to raise two). Moving them to `exact` is a one-line change worth doing
  with FX18's rival-pace look.
- Pursuit vans still aim straight at the player, not along the road graph (G7#5's second half).
- `traffic.debugDriver(id)` added to the `Traffic` interface for tests.
