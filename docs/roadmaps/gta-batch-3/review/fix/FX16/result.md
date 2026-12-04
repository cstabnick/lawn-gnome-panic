# FX16 result (R1 fix round): Hedgeworth Links, Loamdeep, the Flock's tent and the manor hall

Branch `fix/FX16`, rebased on `gta-batch-3b`. Plan: [roadmap.md](roadmap.md) (a lead foundation, then one wave of 9
issues: 2 Haiku prefab issues, 7 Sonnet issues). Shots: `docs/roadmaps/gta-batch-3/review/shots/FX16/` (git-ignored,
local; per-issue folders `G1/ G2/ L1/ L2/ L3/ T1/ M1/`, the lead's re-shoots at the top level). Dev server on port
5546: 5516 was held by a stale dev server of FX06's worktree, which this epic did not stop.

## Per finding

| ID | Status | What landed | Evidence |
|---|---|---|---|
| G6#5 (should) rough is mud mounds | fixed | `golf/yard.ts`: no `reed-bed` in the rough or round greens; rough is `ornamental-grass`, the new base-less `seed-head-grass` and `giant-grass-blade` over a 4-14 m band, denser and taller away from the fairway (1964 placements, was 2239); green rings only on the far side of each green. | `turn.png`, `shed.png`, `rhubarb.png`, `G1/turn.png`; `yard.test.ts` "no reed-bed" |
| G6#6 (should) placeholder tees | fixed | `golf/greens.ts`: lit tee mats along the first leg with a darker fringe, rounded corners and four mown stripes (hole 7's mat on the shed roof has a coir border); per-hole markers about 0.3 m tall, 0.6 m behind the tee (blue balls 1/5/9, acorns 2/4/8, new `thimble-tee-marker` 3/7, snail shells on the Drip); ball washers by tees 1/4/8, benches behind 2/5/9. | `maze.png`, `golf6.png`, `G2/golf6.png`; `greens.test.ts` marker distance |
| G6#7 (should) flat course, thin giants | fixed | `planMounds()`: 19 low grassy mounds (<= 0.8 m, visual only, off play and off every tee line) along fairways and behind greens, one merged culled mesh; giants in planned stands (hostas behind greens, foxglove spinneys, ferns by hedges; 140, was 110 scattered); north and west perimeter hedges 3.4 m (south stays 2.4). Ball physics unchanged (`course.ts` untouched). | `rhubarb.png`; `yard.test.ts` mounds off play |
| G6#14 (should, D19) Moleman's burrow | fixed | `MOLEMAN_BURROW` 9 x 9 x 3.4; a round ring of 24 earth segments (r 4 m) with root posts, open south; decks and Moleman on a plinth at the north wall under a pendant lamp and a glowing ceiling patch; cables up the wall and across the ceiling; record stacks, kettle, supper under a cloche (sign), his very good chair, an empty hat stand (new prefab `hat-stand-empty`, sign "HATS (ONE. SEE THE AERIAL.)"), hanging roots; NOT THE TRANSMITTER on a thin pale root with a 1.6 x 0.5 m sign. | `int-moleman-burrow.png`, `L1/`; `moleman.test.ts` |
| G6#15 (must, D58) Loamdeep tunnel void | fixed | `loamdeep/earth.ts`: a warm earth ceiling (`undersideMat(0x6a4a32)`) over the whole room; a south-facing earth cap at the room edge so the follow camera no longer sees over the earth into the next hall; entry tunnel: timber prop arches every 3 m, a woven runner, six lit mole lamps with warm floor pools; props and hanging roots in every tunnel, lamps in the galleries that had none, roots in the halls. | `int-loamdeep.png`, `L2/int-loamdeep.png`; `earth.test.ts` (props, lamps) |
| G6#16 (should) plain tent | fixed | `flock/tent.ts`: centre pole, eight sloping canvas panels with seam battens (a lit canvas cone), guy-rope shadows, eight `reed-mat`s, the Lady's pink ribbon on the west side ("IT IS HERS. WE ONLY KEEP IT DRY."), a cup stack by the urn, the CUPS OWED board (Brother Crake, nine, no hurry). The white model stays white (lore). | `int-flock-tent.png`, `T1/a3.png`; `tent.test.ts` |
| G6#17 (should) sparse murky hall | fixed (portrait image: see note) | `country/manorInterior.ts`: brighter warm light plus chandelier point lights (walls read cream), two `chandelier`s, sconces, stone window surrounds with oxblood `window-curtains`, a 9 m laid table (14 glasses, 5 grape-dew bottles, chairs, dust-sheeted end chairs), a barrel rack ("GRAPE-DEW, LAID DOWN. DO NOT WAKE."), portraits 2.2 m in gilt frames with 2.4 x 0.6 m captions, dust-sheeted chairs by the shut doors. Note: the `painting` prefab shows a landscape, so the "portraits" are framed pictures with portrait captions; a real portrait prefab is a could. | `int-brassknock-manor.png`, `M1/`; `manorInterior.test.ts` |
| G6#19 (should) cafe parasol | fixed | New prefab `golf-umbrella-drying` (club blue, half open on its side) at 0.6 m by the wall, off the way in. Why the tint failed: `glaze-canopy-umbrella` has no `c: 'tint'` part, so `tint` had nothing to recolour. (`golf-umbrella` was already a held story item, hence the id.) | `int-hedgeworth-clubhouse.png` |
| G6#21 (should) porch on a blob | fixed | `loamdeep/door.ts`: an earth skirt filling the mound's pinched foot, earth cheeks and a sod brow round the porch, stones at its foot and low sides (the lead cut the first ring, which read as rubble), pale roots, 28 tufts / flowers / ferns on the dome and its foot, a mole-height letterbox, a boot scraper with its sign, 11 molehills trailing north toward Hedgeworth's east fence. | `burrow.png`, `burrow-close.png`, `L3/` |
| G6#24 (should) the Drip hidden | fixed | Reeds only off the tee-to-green line (`pondReeds()`, none within 8 m), irregular clumps on the side and far banks; a muddy bank ring a little above the water; a lighter glinting water surface (it was single-sided and wound face-down, so it never drew from above: now double-sided); four hosepipe ripples and a shimmer animated in `update(dt, t)` (wired from `golf/runtime.ts`); no tall grass within 8 m of any tee line. Hole 3's pond done the same way. | `golf6.png`, `G2/golf6.png`; `greens.test.ts` reed clearance |
| Added: Moleman's KICK DRUM sign | fixed | `interiors/kit.ts` `sign` lays out text with FX01's `layoutPlate` (wraps words to the plate, minimum glyph size): every interior sign. | build, `kit.test.ts` |
| Added: G6#25 tee camera | fixed | `golf/view.ts`: on the tee the camera stands 5.5 m back and 3.4 m up (6.5 / 4.2 in portrait) and looks 40 m ahead. | `view.test.ts` (no shot: see notes) |

Counts: 10 of 10 findings fixed (1 must, 9 should), plus the two added items. Carried over (could): a real portrait
prefab for Brassknock's portraits; a close look at the manor's barrel rack, the tent's west wall and the Loamdeep halls
beyond the entry tunnel (the shot tool only shows an interior's spawn view; covered by tests).

## Lore

R-255 (Moleman's burrow), R-256 (the Big Tent), R-257 (Loamdeep's tunnels and the Burrow Door), R-258 (Hedgeworth's
tees, rough and water) appended to `rulings.md` (numbered after the gta-batch-3b R-254; the orchestrator renumbers at
merge); entries `molemans-burrow`, `the-big-tent`, `loamdeep`, `the-burrow-door`, `hedgeworth-links` updated.

## Prefabs

`gta-golf-dressing.ts`: `golf-umbrella-drying`, `thimble-tee-marker`, `seed-head-grass`. `gta-west-rooms.ts`:
`record-stack`, `supper-cloche`, `chandelier`, `window-curtains`, `dust-sheet-chair`, `reed-mat`, `woven-runner`,
`timber-prop-arch`, `hanging-roots`, `pink-ribbon-garland`, `cup-stack`, `hat-stand-empty`.

## Checks

- `npm run build -w games/gnome-theft-auto`: pass (after the rebase onto `gta-batch-3b` and the last fixes).
- `npm test -w games/gnome-theft-auto`: 549 files / 5707 tests pass (full run after the rebase; `layout.golden.json`
  regenerated: the taller north/west hedges and the Burrow Door letterbox collider). Golf, Loamdeep, flock, manor and
  interiors suites rerun after the z-fight fixes: 37 files / 236 tests pass. `npm test -w packages/prefabs`: 4344 pass.
  `npm run lore`: OK.
- `bash tools/smoke.sh "http://localhost:5546/?offline&no-intro" gta-gnomlet "#ui" canvas`: SMOKE OK.
- `npm run zfight`: Moleman's burrow (ring tops vs ceiling, cables, wall signs), the tent (pole cap, the ribbon sign
  over the rules board, ropes behind boards) and the shed-roof tee mat were found and fixed; clean after at
  `?interior=moleman-burrow`, `?interior=loamdeep`, `?interior=flock-tent`, the 6th tee, the 7th tee (shed roof) and the
  Burrow Door. Remaining pairs are elsewhere and older (coast beach hut / boardwalk rails, Pardonlin harbour hut, Pail
  Pond paw prints), plus two in Brassknock's hall that come from the kit and the old rug (the door frame against the
  south skirting, the rug block against the floor), not from FX16's additions.
- `node tools/gta-perf.mjs --cpu 4` (390x844 @2x), two legs across Hedgeworth (clubhouse to the Turn, the Turn to the
  6th tee). Baseline = this branch with the old `golf/yard.ts` swapped in for one run (the plain baseline did not load
  on the loaded machine twice):

  | leg | before avg / p50 ms | after avg / p50 ms | draw calls avg before / after | tris (k) before / after | instanced (n) before / after |
  |---|---|---|---|---|---|
  | Hedgeworth front | 188.5 / 143.7 | 66.7 / 66.9 | 353 / 338 | 952 / 830 | 4042 / 3281 |
  | Hedgeworth turn | 203.9 / 201.7 | 157.4 / 112.1 | 356 / 338 | 1127 / 972 | 4023 / 3290 |

  The machine was heavily loaded and frame times are noisy, but the scene got lighter (fewer draw calls, triangles and
  instances), so GR9's +15 % is not exceeded.
- Re-shoots (960x600; phone shots in the issue folders): `golf6`, `maze`, `turn`, `shed`, `rhubarb`, `burrow`,
  `burrow-close`, `int-moleman-burrow`, `int-loamdeep`, `int-flock-tent`, `int-brassknock-manor`,
  `int-hedgeworth-clubhouse` under `shots/FX16/`. Editors' G6 shots were not on this machine; compared with the
  before shots in `shots/FX16/before/` and the workers' own before shots.

## Known issues / notes

- G6#25 tee camera: `?golf=6` with `at=` did not start a round in the shot tool, so the new tee camera is checked by
  `view.test.ts` and code only, not by a screenshot.
- The mounds are low (<= 0.8 m) and read subtly from eye height; a stronger pass would need terrain-height changes,
  which GR9 and the ball physics rule out here.
- The clubhouse umbrella was moved off the door line after the last re-shoot (no new shot of it).
