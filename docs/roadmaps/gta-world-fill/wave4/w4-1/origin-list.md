# W4-1 origin audit: things placed at (0, 0)

Probe: `games/gnome-theft-auto/src/testing/audit/origin.probe.test.ts` (collector `originCollect.ts`; run with
`npx vitest run src/testing/audit/origin.probe.test.ts --silent=false`). It builds the world as `app.ts` does (`buildWorld` plus
skyways), the runtime spawners (traffic, pedestrians, ambient gnomes, 10 s of game time at three player spots far from the
origin), and the installers whose models used to wait for their first `update()` (campus life, field life, wind farm,
Drainpipe Court, job depots). It lists every visible mesh part whose world centre is within 1 m of (0, 0), plus colliders,
parked spots, walk points and static prefab placements within 1 m.

## Before (the list, 64 mesh parts in 11 objects)

Static data (placements, colliders, parked vehicles, walk points), traffic vehicles and pedestrians: 0 at the origin.
Every hit was a model built at load that is only moved in an `update()` that returns early while the player is far
(`> 250 m` and so on). Until the player came near, it stayed visible at (0, 0), which is the Turfton spawn.

| # | Source (file, function) | Object | Parts | Intended place | Fix |
|---|---|---|---|---|---|
| 1 | `campus/life.ts` `installCampusLife` | the towed reel mower (`reel-mower`) | 9 | behind the groundsman (his first route point) | placed at creation |
| 2 | `campus/life.ts` `installCampusLife` | the paper plane (`paper-plane`) | 1 | the thrower's spot `PLANE_A` | placed at creation |
| 3 | `campus/field.ts` `installFieldLife` | the pusher gnome (`rootwell-pusher`) | 6 | `PUSHER` (tail of the third plane) | placed at creation |
| 4 | `campus/field.ts` `installFieldLife` | the controller gnome (`rootwell-controller`) | 6 | the tower cab east window | placed at creation |
| 5 | `campus/windFarm.ts` `installWindFarm` | Ragwort Coilspring (`ragwort`, with the pinwheel hat) | 7 | his hut door (route start) | placed at creation |
| 6 | `court/life.ts` `buildCourtLife` | `court-throw-ball` | 1 | the court (shown by `setPeople`) | hidden until the first update near the court |
| 7 | `court/life.ts` `buildCourtLife` | `court-dribble-ball` | 1 | the court (shown by `setPeople`) | hidden until the first update near the court |
| 8-12 | `jobs/visuals.ts` `buildDepots` | the five depot dispatcher gnomes (cab rank, pigeon drop, charter desk, steamer ticket booth, tube rack) | 33 | 1.5 m in front of each kiosk | posed at the kiosk at creation |

Hidden or zero-scale objects skipped as not placed: 380 (pools such as fx slots; none visible).
Objects inside a Turfton site footprint (allowed): 0.

## After

`origin.test.ts`: 0 strays, 0 allowed-inside-Turfton. Browser check (headless Edge, player at 300, 300, every visible
mesh in the live scene): none within 1.5 m of the origin.

After count: 0
