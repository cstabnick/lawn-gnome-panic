# FX13 result (R1 fix round)

Branch `fix/FX13`. The plan is in `roadmap.md` and the issues are in `issues/`. The lead wrote the foundation: the D25
gag texts, Mittenholt's snow lumps, the lore and ruling R-264. Six Sonnet issues ran in two waves of at most four:
A, B, D1 and D2, then C and E. A was re-laid twice after the lead's review: its first loop ran through the Lost &
Found Speedway, and its second was a paperclip of parallel lanes. The lead's re-shoots are in `review/shots/FX13/`
(git-ignored). The workers' own shots are in `%TEMP%\fx13-<issue>\`.

| Finding | Status | What changed | Evidence |
|---|---|---|---|
| G4#17 Capwood Run trombone (should, D13) | fixed | The climb is re-laid in `raceTrack/defs/capwoodRun.ts`: the start hairpin by the paddock, an S-bend, then one flowing loop of sweepers (radius ≥ 35 m, 20 m wiggles) over the Fells snowfields, round the east end and back along the ridge into (238, -872). The descent is unchanged. The run is 2,551 m (rule ≥ 2,500) with one hairpin and at most two U-turns. The worst cut on the climb is 1.99 m (rule ≤ 3), so no rock paint is needed: D58 limits rock to the Hatbrim and the Spine. The jump and ford `s` values shifted by −180 and stand within 1 m of their old ground spots. The gold time is 165 s (was 175), scaled to the length; a drive-along was not used to refine it. | `capwoodRun.test.ts` adds: at most 1-2 hairpins and U-turns, sweeper radius, no straight > 120 m, 45 m self-spacing, 30 m from the descent, 45 m from every other ground track, inside `frostbite-fells`, cut ≤ 3 m, descent and fords unchanged. `raceAi.test.ts` drive-along passes. Shots `FX13/sbend`, `FX13/wide`, `fx13-A/arc` |
| G4#18 lawn, not forest (should, D13) | fixed | `capwood/forestPlan.ts`: 50 seeded clumps of 3-7 stems, about 230 stems (was about 115), 17 giants in overlapping groups, 13 half-sunk logs, 60 ferns and 44 moss clumps. `forest.ts`: a dark moss and leaf-litter floor decal over the whole site except the clearings, the Ring, the hut yard and the road band, plus a low mist of soft sprites. Race keep-outs are kept. | `forest.test.ts` (clumps, giants, floor off the road and the Ring). Shots `FX13/cwInside`, `fx13-B/core` |
| G4#19 night glow balls (should) | fixed | The sphere shells are gone. Each cap now has a faint lower shell in its own colour (opacity ≤ 0.16), and the Ring gets small soft halos and five glow sprites, so it is the brightest. | `fx13-B/nightRing` |
| G4#20 Great Ring blob (should) | fixed | A 1.5-2 m annulus of lusher grass with a mottled edge, ringed by 32 small cream-capped toadstools at r 12.5. The clearing inside is light meadow. | `FX13/ring`, `FX13/phoneRing` |
| G4#21 Gill Ford rectangle (should) | partly | `capwood/run.ts`: the sheet is cut to the road plus a curved overflow, in a lighter, glossier water colour with a cross-flow scroll and broken foam along the outline. A meandering wet stream bed with a rill, reeds and rocks leaves each side, and six stepping stones cross one side. Both fords get this. It now reads as a stream crossing, but from road distance the sheet is still a flat olive-teal patch rather than glittering water. | `FX13/gillFord`, `fx13-C/gillRoad5`, `fx13-C/gillNight` |
| G4#22 trench and verge seam (could) | partly | `fade` went from 10 to 16, so the road sits flush on the meadow. The bright edge line comes from `raceTrack/trackMesh.ts` `buildDirtTrackSurface`, which is shared with Rutbottom and not FX13's: carried over to the owner of trackMesh. | `fx13-A/arc` |
| G4#23 paddock clutter (could) | fixed | Hay bales (now at the scale the code assumed, 2.8) form an end-to-end wall along both sides of the grid and across the back, two high in places. There is a tyre pile at each front corner, and a bale wall on the hairpin's outside. | `FX13/paddock` |
| G4#24 "grey on top" (could) | fixed | Lore: "Red on top, pink beneath. Never eat one..." (`capwood.md`). | `npm run lore` |
| G4#25 Keyhole footbridge (should) | fixed | `keyhole-arch` is rebuilt from about 20 stacked, rotated stone/slate pieces with a curved soffit, moss, a nest and a red ribbon. `spinePlan.ts`: `ARCH_SCALE` is 2.1, so the top meets the gorge rims (within 0.8 m) and the opening is ≥ 11.8 m wide and 14.7 m high. The pillar colliders were resized. | `spine.geometry.test.ts` (arch top within 1.5 m of the rim); `fx13-D1/keyhole`, `FX13/keyhole` |
| G4#26 High Tarn rectangle (should) | fixed | Still water gets a superellipse exponent per body (`WATER.bodies[...].exponent`, default 4, so every other loch is bit-identical). The tarn is now an ellipse at 120 x 96 m. The minimap draws it as an ellipse. `living/highTarn.ts` adds a shingle beach on the west and south-west shore and a boulder wall on the north. | `water.test.ts` (tarn round, other lochs unchanged); `FX13/tarn` |
| G4#27 Brim Gap raw walls (must, D58) | partly | Rock paint is FX06's (`ROCK_SITES`). `brimGapPlan.ts` adds seeded rock clusters along every cut and fill toe over 3 m, part-buried boulders mid-face, a low rock run along the snow edge, scree fans and drystone walls with colliders on the tall hairpin fills: about 250 extra placements in total. The batters stay at `fade` 9, because a wider fade breaks the Hatband drive-along beside the road. The snow-line noise wobble needs the region paint and kernel, so it is carried. From the band road the fill still reads as one big slope, but it is now dressed with rock rather than bare. | `brimGapPlan.test.ts` (dressing never on a route or pad); `fx13-D2/hair2`, `fx13-D2/hair3` |
| G4#28 bulldozed walk and summit (must, D58) | fixed | `brim-walk`: width 1.3, shoulder 0.3, fade 9, and cut ≤ 0.3 m on the dome against the smoothed land (`maxGrade` raised to 1.2 for a footpath). `surface.ts` draws it as worn snow (dirt only on dirt, mud, grass or sand). The summit pad is round, r 2.2, and the cairn and register stand on natural ground. A second small round pad, `beacon-stance`, is levelled at the natural ground so act IV's beacon mark (m64a and e70a) has footing. | `hatbrim.geometry.test.ts`, `hatbrimPlan.test.ts`, `quests/stages.test.ts`, `scenes.test.ts`; `FX13/register`, `fx13-D2/bobble` |
| G4#29 lookout car park (could) | fixed | The `cafe-terrace` pad is gravel with no white lines. A split-rail fence runs along the drop, with the topograph, telescope and bench by it. | `FX13/cafeView` |
| G4#30 two photographers (should, D25) | fixed | The Photographer's Spot is now the Glow Jar: Bracken Pell's broom leaning on a cap, and Orris Lens's open `specimen-jar` on the stool. The tripod is gone. Orris becomes a glow-collector with a new bubble. Lore: `capwood.md`, `capwood-cap-count.md`, `the-great-ring.md`, `orris-lens.md`. | `forest.test.ts` (no tripod, exact texts) |
| G4#31 gags too dense (should, D25) | fixed | The mittens are now "FOUND: 9 left mittens" in the game and lore. "Two hats" stays only on the first Brim Gap Road sign and in the sayings. The second sign now reads "Gritted: in spirit.", the Brim Walk sign "Mind the gap. It minds you.", and the register entry "Brought a spare hat. Lent it at the gap." The camper's board reads "WENT FOR HELP. HELP WENT TOO." The sheep's 41 and Velma's buns are kept. | `brimGapPlan.test.ts` |

Added after FX12:
- Mittenholt's snow lumps now lie 46-62 m out, past the green and its frost ring (`living/hamletMittenholt.ts`). Evidence: `hamletMittenholt.test.ts` and `FX13/mitten`.
- The lodge sock is now six tapering red and white rings, leaning, with a turned cuff, a ball heel and a forward foot with a toe. Evidence: `fx13-D1/lodgeFront` and `fx13-D1/lodgeSide`. There is no three-quarter-back shot.
- G4#4, snow settling: still carried. It needs the ground material and weather, which FX13 does not own.
- FX11/FX12 perf has been re-measured; the numbers are below.

## Checks
- `npm run build -w games/gnome-theft-auto`: OK.
- `npm test -w games/gnome-theft-auto`: 564 files and 5,860 tests pass, 5 skipped.
  - The golden layout was regenerated (one line).
  - On the first full run, act IV's summit stage (`stages.test.ts`, `scenes.test.ts`) failed after the summit pad shrank. The `beacon-stance` pad fixes it.
- `npm test -w packages/prefabs`: 4,425 tests pass.
- `npm run lore`: OK.
- `npm run cutscene-report -w games/gnome-theft-auto`: 355 tests pass.
- GR9 perf (`gta-perf.mjs --cpu 4`, 390x844), Capwood core, avg / p50 / p95 in ms:
  - Before: 50.2 / 45.9 / 75.1.
  - After, run 1: 56.6 / 52.9 / 77.0. After, run 2: 50.6 / 45.5 / 89.0.
  - That is +7% avg on the mean of the two runs, within 15%. Draw calls went from 150 to about 170.
- FX11/FX12 re-measure (no before numbers on this machine), avg / p50 / p95 in ms:

  | Place | avg / p50 / p95 | Draw calls |
  |---|---|---|
  | Pail Pond | 64.1 / 52.4 / 87.5 | 321 |
  | Snowdrop Slope | 45.4 / 44.4 / 70.4 | 167 |
  | Saltbucket coast | 45.0 / 43.9 / 75.1 | 218 |
  | West coast | 33.2 / 30.4 / 45.7 | 97 |

  Details are in `review/rounds.md`.
- `bash tools/smoke.sh http://localhost:5513/ gta-gnomlet`: SMOKE OK.
- `npm run zfight` (whole-scene scan from the Great Ring): exit 1, 46 pairs across the world. One was FX13's: the Brim Walk's snow halo against the band road where the walk crosses it. That is fixed: the trail is no longer drawn within the band road's reach. Two pairs remain near FX13's area: the Spine Cut and Brim Gap Road verges against the band road at their junctions, which FX13 did not change. The rest are elsewhere (the town, the coast boardwalk, the condemned notice).
- Not checked: real touch devices, and a drive-along time for the new gold time.

## Carried over
- G4#22's verge line (`raceTrack/trackMesh.ts`).
- G4#27's snow-line wobble and softer batters (region paint and kernel, Hatband drive-along).
- G4#21's water could still be richer.
- G4#4 settling snow.
