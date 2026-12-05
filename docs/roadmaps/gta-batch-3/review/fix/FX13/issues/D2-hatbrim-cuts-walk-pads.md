Epic: FX13 wave 1, issue D2 (Sonnet): the Hatbrim's cuts are dressed rock, its path is trodden snow, its terrace is a terrace
Depends on: none
Findings: G4#27 (must, D58), G4#28 (must, D58), G4#29 (could)

(Paste of `_env.md` goes here when launched.) Your port: 5525. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-D2\`.
Editor shots (before): `passHair.png`, `register.png`, `bobble.png`, `cafeView.png`, `topHat.png`.

## Goal
- **G4#27 (must):** below the Brim Gap Road's lower hairpins the fill and cut are large flat grey faceted slopes with big
  flat polygons visible from the band road. Make them read as a hand-made mountain road: rock-painted cut faces with
  scree at the toe, `scree-pile`s and boulders on the fills (outside the road), drystone retaining walls on the
  tallest fills at the hairpins, and softer batters.
- **G4#28 (must):** on the Bobble the 2.5 m Brim Walk and the summit platform pad cut flat brown rectangles and steps
  into the snow dome; the trail reads as a vehicle track and the "yard's highest point" ends in a levelled lot. Make the
  walk a trodden footpath: paint about 1.2 m wide, worn snow (not dirt) on the snowy stretches, shallow relief (`fade`
  wide, cut at most 0.3 m); the summit pad small and round; the summit cairn on natural ground.
- **G4#29 (could):** the Top Hat lookout pad is dark asphalt with white edge lines and reads as parking. Give the
  terrace flagstone or gravel paint, a timber rail on the drop side, the telescope and bench at the edge, no road
  markings on it (the café car park may keep asphalt, without white lines on the terrace part).

## The decision (D58, final)
Rock paint only where the lore says rock: the Hatbrim is one (FX06 already paints `rock` on steep ground inside
`ROCK_SITES`, `src/terrainPaint.ts` `inRockSite`; that file and the paint kernel are not yours). Smooth the stepped
lips. FX13 does the Brim Gap scree, walls and batters, the Brim Walk ribbon and the summit pads. The editor's "noise
wobble on the snow line" needs the region paint (`src/landforms/northHighlands.ts` and the Wasm kernel), which this
epic may not edit: report whether the horizontal snow bands still show after FX12's snow paint; do not fix it.

## Read first
- `src/mountainRoutes/defs/brimGapRoad.ts`: `BRIM_GAP_ROAD` (width 7, shoulder 1.5, `fade: 9`, ribbon relief,
  `maxGrade` 0.088, control points with `lift`), `BRIM_GAP_SPOTS` (hairpins, cafe, lookout, ...).
- `src/mountainRoutes/defs/brimWalk.ts`: `BRIM_WALK` (`width: 2.5`, `shoulder: 0.6`, `fade: 4`, `surface: 'dirt'`,
  `maxGrade: 0.42`, `smooth: 10`), `BRIM_WALK_SPOTS.summit = (690, -1690)`.
- `src/mountainRoutes/defs/hatbrimPads.ts`: pads `cafe-terrace` (asphalt, hw 9, hd 14), `summit-platform` (rock, hw 4,
  hd 4, fade 4) and others. `src/mountainRoutes/types.ts` `PadDef` (surface union `'asphalt'|'gravel'|'dirt'|'rock'`;
  you may add `'snow'`), `src/mountainRoutes/pads.ts` (`applyPadRelief` levels a rectangle; you may add an optional
  round shape, e.g. `round?: boolean` using `Math.hypot(u, v) - hw` as the distance).
- `src/mountainRoutes/surface.ts`: the drawn surfaces (asphalt with lines on the roads, gravel on the Hatband, a dirt
  path on the Brim Walk, pads drawn per `PAD_CELL`), all on `flatLayer` draw layers. This is where the walk's look,
  the pads' look and the white lines are.
- `src/mountainRoutes/brimGapPlan.ts` (+ `brimGapPlan.test.ts`): the road's dressing plan (`putXZ`, `put`, `solids`,
  the hairpins loop, the café, the lookout at `BRIM_GAP_SPOTS.lookout` with topograph, `gsr-telescope-stand`, bench).
  The lead already changed some sign texts in it: keep them.
- `src/mountainRoutes/hatbrimPlan.ts` (+ test): the walk's dressing (summit cairn, register, stiles). The lead changed
  two texts in it: keep them.
- `src/mountainRoutes/hatbrim.geometry.test.ts`: the rules every Hatbrim route keeps (grade, curvature, hairpins,
  cut and fill, clearances). `src/mountainRoutes/surface.test.ts`.

## Change
- `brimGapRoad.ts`: widen `fade` (try 12-16) where it softens the fill/cut batters without breaking
  `hatbrim.geometry.test.ts` (a wider fade reaches further; if a neighbour route or pad breaks, step back). Do not move
  control points.
- `brimGapPlan.ts`: below and at the lower hairpins (and wherever |road top − natural ground| > 3 m beside the road),
  place `scree-pile`s and `garden-rock`/`stone-chunk` boulders along the toe of the cut and on the fill slopes (outside
  `width/2 + shoulder + 1` of every route: use the plan's existing clearance helpers), and `drystone-wall` (or
  `dry-stone-wall`; read both `about`s) runs along the outside edge of the tallest fills at the hairpins, following the
  road (`at(s, lat)`), with colliders like the existing guard rails. Seeded, deterministic. On the lookout: a timber rail
  (`split-rail-fence` or `wooden-fence`) along the drop side of the terrace, the telescope and the bench moved to the
  edge by the rail.
- `brimWalk.ts`: `width` about 1.2-1.4, `shoulder` about 0.3, `fade` 8-10, and keep cut ≤ 0.3 m on the Bobble's dome
  (check in a probe: `|roadTopAt − naturalHeightAt|` along the walk; if the ribbon's `maxGrade` forces deeper cuts,
  raise `maxGrade` (a footpath may be steep: up to ~0.6) rather than cutting).
- `hatbrimPads.ts` (+ `pads.ts`/`types.ts` if needed): `summit-platform` small and round (r 2-2.5, fade 6, surface
  `snow` or `rock` per the look), `cafe-terrace` surface `gravel` (or flagstone look, see surface.ts) and no white
  lines on it.
- `surface.ts`: the walk drawn as worn snow on snowy ground (a trodden, slightly grey/blue-white path, a soft
  irregular edge, maybe faint boot marks), dirt only where the ground is not snow (read `paintAt(x, z)` from
  `src/terrainPaint.ts` per sample if that is simple; otherwise worn snow everywhere on the Bobble and Old Pate
  stretches). The café terrace drawn as flagstones or gravel, no edge lines.
- `hatbrimPlan.ts`: the summit cairn and register stand on natural ground (just off the small round pad).
- Tests: keep `hatbrim.geometry.test.ts`, `surface.test.ts`, `brimGapPlan.test.ts`, `hatbrimPlan.test.ts` green;
  add: the walk's cut/fill on the Bobble ≤ 0.3 m; the summit pad is round and ≤ 2.5 m radius; dressing on the fills
  never stands on a route.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/mountainRoutes/ src/scenery.test.ts` passes (exit 0). (If
  `scenery.test.ts` fails only on the golden layout, report it; do not regenerate it: the lead will. Another worker is
  editing `spinePlan.ts`, `spinePlan.test.ts` and `spine.geometry.test.ts` at the same time: failures only there are not yours.)
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5525), desktop and one phone (`--size 390x844`) each: `passHair` (from the band road below the lower
  hairpins looking up, e.g. 655,-1300,3.14), `register` (the summit, e.g. 690,-1678,3.14), `bobble` (the walk on the
  dome), `cafeView` (the lookout terrace). Compare with the editor's shots; iterate until the cuts read as dressed rock,
  the walk as a footpath and the terrace as a terrace. Run the z-fight check (see Environment) at the café and the summit.

## Out of scope
`src/terrainPaint.ts`, `src/landforms/*`, `assembly/*`, the Spine Cut (`spinePlan.ts`, `defs/spineCut.ts`: another
worker), the Hatband route, the High Tarn (`src/living/highTarn.ts`), prefab files.
