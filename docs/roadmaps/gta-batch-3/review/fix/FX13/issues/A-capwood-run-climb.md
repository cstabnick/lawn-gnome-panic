Epic: FX13 wave 1, issue A (Sonnet): re-lay the Capwood Run's climb as one flowing route
Depends on: none
Findings: G4#17 (should, D13), G4#22 (could), G4#23 (could)

(Paste of `_env.md` goes here when launched.) Your port: 5521. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-A\`.

## Goal
The first part of the Capwood Run (from the paddock at (90, -746) to the junction (238, -872) where the summit
traverse starts) is re-laid as one flowing rally climb instead of today's trombone of six parallel 280 m north-south
straights joined by tight hairpins 28 m apart. The descent from (238, -872) on stays exactly as it is.

## The decision (D13, final)
- Re-lay only the climb: an S-bend, a long sweeping traverse with a crest, **at most two hairpins**. Keep the length
  with sweepers (large-radius bends, radius 35 m or more) instead of straights. Keep the descent from (238, -872).
- The total length stays **2.5 km or more** (today 2,732 m; the descent part is about 980 m, so the climb needs about
  1,550 m or more).
- Cut/fill depth on the climb stays at **3 m or less**. (Rock paint is not used here: D58 allows rock only in the
  Hatbrim and the Highland Spine; the paint rule already repaints cut faces as the region's own ground.)
- Fords stay capped at `WATERLOG.fordCap` (the existing ford test covers it).
- Re-run the drive-along tests and re-record the best time.

## Read first
- `src/raceTrack/defs/capwoodRun.ts`: the `CAPWOOD_RUN` TrackDef. `control` is the centre line (smoothed by `smooth: 30`);
  `jumps` and `fords` are positioned by arclength `s`. Today the climb is control points 0..39 (up to `{ x: 238, z: -872 }`,
  which is at s ≈ 1725); the descent is points 39..end. `puffball-pop` jump s 1900 is at (357.9, -940.7); `gill-ford`
  s 2244 at (290.2, -1151.1); `spore-splash` s 2411 at (261.7, -1197.1).
- `src/raceTrack/capwoodRun.test.ts`: route rules (length 2.6-4 km: change the lower bound to 2500; summit within 40 m
  of (300, -900); finish near (150, -1300); 25 m (`ROUTE_CLEARANCE`) from the Warden's hut, the Great Ring (150, -1125)
  and the cap-count spots, e.g. the Dewbowl Cap (200, -1090); 30 m from highways `north-outer` (points (30, -760),
  (20, -870)) and `north-band` ((20, -870), (10, -960), then `north-band-east` (10, -960), (40, -1060), (60, -1320));
  no other site within `barrierOffset` (the only sites near are `rally-route` x 70..110, z -775..-745, which is ours,
  and `toadstool-forest`); grade ≤ 0.25 except over jumps; cut/fill < 8 m; fords hold Cap-water).
- `src/raceTrack/trackDef.ts`: `createTrack` (samples have `s, x, z, nx, nz, curv`; `roadTopAt(sample, lat)`,
  `sampleAt(s)`, `frame(s, lat)`, `locate(x, z, r)`, `length()`, `startS()`, `finishS()`; the `fade`, `shoulder`,
  `maxGrade` ribbon parameters).
- `src/capwood/runPlan.ts`: the dressing placed with `track.frame(s, lat)`. `hairpinS()` finds the hairpins with
  `sm[i].s < 1800` (update that bound to the new junction s, or the junction s computed from the track). The start paddock
  (pavilion, bales, crates) is placed at the start. `src/capwood/runPlan.test.ts` checks it.
- `src/quests/dirtRaces.ts` line ~123: `timeAchievement: { seconds: 175, id: 'gta-rally-gold' }` (the gold time).
- `src/raceTrack/raceAi.test.ts`: the dirt-track rival drive-along (must still pass for `capwood-run`).

## Natural ground heights (m), `naturalHeightAt(x, z)`, columns are x, rows are z

```
   x:  40   60   80  100  120  140  160  180  200  220  240  260  280  300  320  340  360  380  400  420  440
 -600    2    3    3    4    4    4    4    4    5    5    5    5    4    4    4    4    4    4    3    2    1
 -640    3    4    6    7    7    7    7    7    7    8    8    7    7    7    6    6    6    4    2    1    2
 -680    2    4    6    8    9   10   10   10   10   10   10    9    9    7    6    4    4    3    3    2    1
 -720    2    2    3    5    6    9   12   15   16   16   14   11    6    2    2    2    2    2    2    2    1
 -760    2    2    2    3    5   12   18   21   23   24   19   12    3    2    2    2    2    2    2    2    1
 -800    2    2    3    4    6   10   16   23   27   28   23   14    6    2    2    2    2    2    2    2    3
 -840    2    3    4    8   12   16   20   23   27   31   27   19   12   11    9    8    7    7    6    6    9
 -860    2    3    5    8   13   17   22   25   29   33   33   31   26   27   28   24   21   17   15   13   13
 -880    2    3    4    8   11   15   21   24   28   33   39   46   47   51   45   37   32   27   22   21   19
 -900    3    3    4    7   10   15   20   25   29   33   40   52   61   69   53   43   36   31   26   23   20
 -940    6    7    5    7    9   12   19   24   30   34   41   45   49   53   46   44   36   32   27   23   20
 -980    6    6    5    5    6    8   11   16   21   25   28   29   31   35   36   32   28   25   23   20   15
-1020    5    5    5    6    6    5    7   10   13   16   18   20   21   26   26   20   18   18   17   15   11
-1060    4    4    4    4    4    6    4    5    7    7    9   13   15   16   14   10    7    7    7    7    7
```
A ridge runs north-south at x 180-240 (crest 25-33 m), rising east to the summit (300, -900, 69 m). The open, gently
rolling ground south of the ridge (z -600..-740) and the flat east foot (x 280-440, z -600..-840) are free of sites
and roads. The descent occupies the summit traverse (z ≈ -870, x 238-356), the east flank down to (350, -965),
(322, -985), (316, -1010), (342, -1028), (350, -1052) and then Capwood: keep the climb 30 m or more from every part of
the descent. Because the descent leaves (238, -872) heading east, the climb must arrive at (238, -872) from the west
half (heading east, north-east or south-east), never from the east.

## Change
- `src/raceTrack/defs/capwoodRun.ts`: replace control points 0..38 (keep `{ x: 90, z: -746 }` first and the start
  heading north for the first ~50 m so the paddock, the grid and the m40 stage set at the start stay valid; keep
  `{ x: 238, z: -872 }` and everything after it unchanged). Lay: an S-bend, a long sweeping traverse with a crest (riding
  over the ridge's shoulder is the obvious crest), at most two hairpins (a hairpin here = a curvature peak with radius
  under 20 m), sweepers elsewhere, no long straights (no straight run over ~120 m), and no two parts of the climb within
  45 m of each other unless they are the two sides of one hairpin. Use `bank: 1` on the tighter corners as today. Then
  shift `jumps[].s` and `fords[].s` by (new s of (238, -872)) − 1725 so each one stays at the same place on the ground
  (check with a probe: `sampleAt(s)` must land within 2 m of the positions above). Tune `fade` (today 10) and/or
  `shoulder` so the road sits flush on flat meadow instead of 0.5-1 m below grade (G4#22): try `fade` 14-18; it must
  keep every test green.
- `src/raceTrack/capwoodRun.test.ts`: lower bound 2500 m; add tests for the new rules: (1) at most two hairpin peaks
  (|curv| > 0.05) on the climb (s below the junction's s); (2) no straight longer than 120 m on the climb (|curv| < 0.004
  over a run of samples); (3) climb samples more than 150 m apart in s are at least 45 m apart in space, except near a
  hairpin peak; (4) cut/fill on the climb ≤ 3 m (`|roadTopAt(p, 0) − naturalHeightAt(p.x, p.z)|`); (5) the descent is
  unchanged: for s from the junction on, `sampleAt(s)` matches the old positions (list 5 old points in the test, e.g.
  (302, -870), (356, -896), (316, -1010), (262, -1150) region, (140, -1288) end ±3 m by nearest sample).
- `src/capwood/runPlan.ts`: update `hairpinS` to stop at the junction s instead of 1800; check that the stage flags,
  marshal and signs it places still make sense on the new line (no sign on a straight that no longer exists). **G4#23
  (paddock clutter)**: if the loose crates and hay bales round the paddock come from `runPlan.ts`, group them: a stacked
  bale wall along the grid (bales touching end to end, 2 high in places), a tyre stack (`tyre-pile` or
  `speedway-tyre-stack`), the crates by the pavilion. If they come from the Fells' landscape scatter (`src/scenery.ts`,
  not yours), leave them and say so in the report.
- `src/capwood/runPlan.test.ts`: keep green; update only what the new line forces.
- `src/quests/dirtRaces.ts`: the gold time `seconds` scaled to the new length (175 × newLength / 2732, rounded to 5 s),
  unless a drive-along gives you a better number. Keep `src/quests/dirtRaces.test.ts` green.

## Contract
- The track id, name, start point (90, -746), finish, summit pass, descent, ford/jump names and depths stay the same.
- Other workers own `src/capwood/run.ts` (ford pools, later), `src/capwood/forest*.ts`, `src/capwood/spots.ts`:
  do not edit them. `src/raceTrack/trackDef.ts` and `trackMesh.ts` are shared with other tracks: do not edit them.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/raceTrack/capwoodRun.test.ts src/capwood/runPlan.test.ts src/raceTrack/raceAi.test.ts src/quests/dirtRaces.test.ts src/raceTrack/tracks.test.ts src/raceTrack/trackMesh.test.ts src/scenery.test.ts src/mountainRoutes/spine.geometry.test.ts` passes (exit 0).
  If `src/scenery.test.ts` fails only on the golden layout (`layout.golden.json`) because the road moved, do not
  regenerate it (other workers change scenery too): say so in the report, the lead regenerates it once at the end.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5521, `fx13-A`): the climb from three places, desktop 960x600, plus one at `--size 390x844`: a spot on the
  S-bend looking along it, the crest looking down the traverse, and a wide look from (190, -1060) facing south
  (yaw 0) at the Fells mountain (compare editor shots `runMid.png`, `paddock.png`, `bearDeck.png`, `cwInside.png`:
  the stepped grey terraces must be gone) and `run2Hair`-style flat meadow (road flush, no trench). Look at each.
- Report the new length, the junction s, the hairpin count, the worst cut on the climb and the new gold time.

## Out of scope
The descent, Capwood's forest, the ford water look (another issue), other tracks, the Wasm kernel (`assembly/`).
