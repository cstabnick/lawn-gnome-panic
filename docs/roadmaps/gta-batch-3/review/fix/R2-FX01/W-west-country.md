Epic: R2-FX01 wave 2, issue W (the west's paint: unmown fields, Windfall Croft, Wader's Rest)
Depends on: the foundation (done, commit 372d8413)

(Paste of `_common.md` goes here when launched.)

## Goal

The open west (Trellisdown, region 'west-estates', west of x -1000) stops being evenly mown lawn between its set
pieces: rough meadow with tussock tones and worn paths, except in gardens and on the golf course. Windfall Croft has
long grass inside its fence instead of furrow stripes. Wader's Rest sits in a wet reed bed and its gravel spit is
broken up with damp patches, darker gravel and puddle tones.

## Findings (verbatim) and decision

- G6#22: "the lone oak and bench stand in a wide, evenly mown lawn to the boundary fence (`westfields.png`, (-1150,
  285) facing west)." D16: "the west should not be mown lawn between its set pieces." Fix: "give the open fields a
  rough meadow paint with noise (tussock tone, worn paths), except in gardens and the golf course."
- G6#23: "Windfall Croft (100, 565): the ground inside the fence is still crisp, regular mow stripes, the opposite of
  'long grass inside the fence'." Fix: "long-grass paint inside the croft fence (no stripes), patchy at the fence
  line." The stripes are the region's own `farm` ground texture (furrow bands): the croft is in 'cloverfield-farms',
  whose unpainted ground is `farm`.
- G6#8: "Wader's Rest (-1020, -640, from the road): the field outside the reed wall is mown lawn to it; inside, the
  ~100 m gravel spit is a vast, flat, uniform beige plain with the circle as a dark blob in it." Fix: "wet reedbed paint
  (dark mud and reed green) outside the wall; break the spit with damp patches, darker gravel and puddle tones so only
  the circle's ground reads as 'the only dry patch for a mile'."
- Another epic adds hedgerows, walls, copses, reeds and run-down dressing later; you do paint only.

## Read first

- `paintRules/west.ts` (a stub you fill in), `paintRules/east.ts` (an example rule).
- `landforms/westEstates.ts` (read only: meadow/grass fbm paint; mirrored by the kernel, do not change it).
- `farm/types.ts` `CROFT.site` = x 60..140, z 505..565 (the fenced croft; `BEDS` are its vegetable beds: keep their
  cells as they are). `country/croft.ts` (read only) for where the fence runs.
- `societies/config.ts` `WADERS_REST` (read only): site x -1220..-1040, z -730..-550, centre (-1130, -640), circle
  (-1130, -645) r 8, gate (-1046, -640). `societies/flock/build.ts`: line ~81 `const spitR = (a) => 51 + 3 *
  Math.sin(3 * a + 1) + 2 * Math.sin(5 * a + 2) + 1.5 * Math.sin(8 * a)` (the spit's radius by angle round the
  centre), lines ~299-321: the spit is a flat untextured fan mesh (colour 0xd6cfb4, `LAYER.tint`) drawn over the
  terrain: that mesh is the "uniform beige plain". `POOLS` (line ~50): the reed-margin pools.
- `sites.ts` `siteRect(id)` and `SITES`: gardens and the golf course are sites (`golf-yard`, `mansion`, `vineyard`,
  homes); find the golf course and the estate gardens west of x -1000 there or in `golf/`, `country/estates.ts`.

## Change

- `paintRules/west.ts`: `westPaintRule(grids)`, skipping trail cells:
  1. West fields: cells in region 'west-estates' with x < -1000 (feather that line over ~40 m with noise so there is no
     seam at x -1000), outside the golf course, gardens, estate lawns and site rectangles that are meant to be kept
     (grow each kept rectangle by a noisy 3-8 m so its edge is not ruler-straight): base 'meadow' with large patches of
     overlay 'straw' (tussock tone, weight 0.3-0.7 by fbm at ~25 m and ~8 m), and a few worn paths: thin wandering
     lines of overlay 'dirt' (weight ~0.5) between gates and set pieces (pick 3-5 by eye from the shots; a path is a
     noise-displaced polyline, 1-1.5 m wide).
  2. Windfall Croft: inside `CROFT.site` (except the bed cells): base 'meadow' with overlay 'straw' 0.6-0.9 (long grass),
     and over the last ~3 m inside the fence and ~3 m outside it, patchy straw (weight by noise) so the fence line is
     ragged, not a crisp edge. Outside that the region's farm ground stays.
  3. Wader's Rest: outside the spit, within ~25-40 m of the camp (noisy), base 'moss' (dark reed green) with overlay
     'mud' patches (weight 0.4-0.9), a wet reed bed. Inside the spit: base 'gravel' with overlay 'mud' (damp patches,
     weight 0.5-0.8, fbm at ~10 m), darker where it is lower; leave a dry ring of plain gravel/dirt ~12 m round the
     circle so the circle's ground reads as the one dry patch.
- `societies/flock/build.ts`: the only edit allowed there: move `spitR` to a new pure file `societies/flock/spit.ts`
  (`export function spitRadius(angle: number): number`, same formula) and import it in build.ts; and make the spit fan
  mesh no longer hide the terrain (remove it; the paint now draws the spit). Keep the path ribbon, pools and every other
  mark. Do not touch anything else in that file (another epic edits it later).
- `paintRules/west.test.ts` (new): no 'farm' paint inside `CROFT.site` except bed cells; west fields west of x -1100
  have at least 40 % cells with a straw overlay; inside the spit at least 20 % cells have a mud overlay and the 8 m
  round the circle has none; nothing paints over trail cells; the rule runs in under 1.5 s.

## Done when

- `npx vitest run src/paintRules/west.test.ts src/terrainPaint.test.ts` plus the existing tests of the societies
  flock and farm folders (`npx vitest run src/societies src/farm`) pass (from `games/gnome-theft-auto`); tsc clean for
  your files.
- Shots under `docs/roadmaps/gta-batch-3/review/shots/R2-FX01/W/`: `westfields` (-1150,285,-1.57), `croft`
  (100,600,3.14), `croft2` (100,535,0), `waders` (-1020,-640,-1.57), `waderscircle` (-1100,-640,-1.57), one at
  `--size 390x844`. Looked at each: rough, unmown fields; long grass in the croft with no stripes; a wet reed bed
  round the camp and a broken-up spit. Iterate until it reads as hand-painted.
- Report: what changed, numbers, shot paths, test results.

## Out of scope

`landforms/**`, `assembly/kernel.ts`, `terrainPaint.ts`, `terrainMesh.ts`, `textures.ts`, other `paintRules/*`,
any other societies, farm or country file, colliders.
