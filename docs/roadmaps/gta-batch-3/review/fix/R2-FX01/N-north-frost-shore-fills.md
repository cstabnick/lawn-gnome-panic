Epic: R2-FX01 wave 2, issue N (the north: frost weight, tarn shore, Brim Gap fills)
Depends on: the foundation (done, commit 372d8413)

(Paste of `_common.md` goes here when launched.)

## Goal

Snowcap Rise's paint edges read as hand-painted: the frost band round Mittenholt's green, Capwood's hollow and the
region's inner border is a *snow weight* (thin, patchy snow over meadow that thickens into full snow), not a yes/no per
2 m cell; the High Tarn's shore gets a soft shingle band; the snow edge on the steep Brim Gap fills wobbles instead of
forming a saw-tooth.

## Findings (editor's words)

- G4 N2: "Mittenholt's green is a lime patch with stepped, Minecraft-like borders against the snow. The tarn's shore is
  a raised rectangular snow ledge with a right-angle corner, then a square shingle cell. The Brim Gap fill's snow edge
  is a row of saw-tooth triangles. `frostIsSnow` (`landforms/northHighlands.ts:31`) is a binary per-cell choice, so the
  'patchy frost' band is pixel art." D12 asked for "an fbm-noised edge and a frost transition band".
- G4#27: the lift-4 fill at (620, -1502) on the Brim Gap Road is dressed, but its snow edge is a row of triangles all
  along the batter (shot from (640, -1460) looking at it). Fix after the blend: wobble the snow line with fbm over the
  batter; do NOT widen any road `fade` (that breaks the Hatband drive-along).

## Read first

- `landforms/northHighlands.ts` (83 lines): the paint rule. Steps: 1 ice on ponds; 2 snow aprons; 3 `g.slope > 0.45`
  -> gravel; 4 thaw features (`kind === 'thaw'`): meadow inside r, frost band out to r + 28 m; 5 border frost band 45 m
  (`borderDistAt`); in the band `s` (0 = green .. 1 = white) and `frostIsSnow(x, z, s)` picks snow or meadow per cell.
- `landforms/northHighlands.test.ts`: the kernel parity test (keep passing: do not change `paint()`'s output) and the
  "mostly white" test (keep >= 70 % white).
- `paintRules/north.ts` (a stub you fill in), `paintRules/east.ts` (an example rule).
- `landforms/index.ts` `landformInput('north-highlands')` (gives `{ params, features }` in world coordinates).
- `mountainRoutes/pads.ts`, `mountainRoutes/defs/hatbrimPads.ts` (the tarn lay-by pad at (895, -1625)),
  `living/highTarn.ts` lines 70-110 (shingle props west to south-west of the tarn; read only), the water body
  `water/high-tarn` (x 910..1040, z -1650..-1570, carved by `water.ts`, read only).

## Change

- `landforms/northHighlands.ts`: keep `paint()` and `frostIsSnow` exactly as they are (kernel parity). Add and export
  `frostWeight(x: number, z: number, s: number): number` (0..1, the snow weight in the band: a smooth function of `s`
  and fbm patch noise at ~11 m plus a finer ~4 m octave, e.g. `smoothstep(-0.25, 0.25, s - (0.5 + 0.5 * fbm(...)))`,
  so it equals 1 where `frostIsSnow` would be clearly snow and 0 where clearly meadow, with a soft ramp between), and
  `frostBandAt(x: number, z: number, g: GroundFacts, input: LandformInput): number | null`: the band strength `s` at a
  point that `paint()` sends to the frost branch (steps 4-5 with s < 1), else null. Export `FROST_NOISE` (the noise
  scales you use) for later rules. Update the header comment.
- `paintRules/north.ts`: `northPaintRule(grids)`. Loop over the north-highlands region's cells only (its bounding box;
  skip cells where `regionAt` is not 'north-highlands', trail cells, and every cell inside the Pinwheel Ridge box
  `WIND_SITE` (import from `./east`: `{ minX: 690, maxX: 1010, minZ: -1255, maxZ: -1145 }`) grown by 14 m on every
  side: the east rule, run before yours by another worker, owns that crest). For:
  1. Frost cells (`frostBandAt` not null): `base = meadow`, `setOverlay(grids, idx, 'snow', frostWeight(...))`. Mittenholt
     and Capwood's green must still read as green inside, with the snow thinning out towards them over the band.
  2. Steep gravel cells outside `inRockSite` (from `../terrainPaint`), i.e. the cut and fill batters: overlay snow with a
     weight that falls off with slope and wobbles with fbm along the slope (e.g. weight = smoothstep over slope
     0.45..0.9 minus an fbm term at ~8 m), so the snow line on a batter is a wavering line with gravel showing through,
     not a saw-tooth. Check the fill at (620, -1502) and the hairpins round (640, -1460).
  3. The High Tarn's shore: find out what the "raised rectangular snow ledge with a right-angle corner" is (stand at
     (960, -1560) facing the tarn and at (900, -1610)). If it is paint, round it with noise. If it is the water carve's
     bank or the lay-by pad, do not change `water.ts`; you may change the `tarn-layby` entry's `fade` in
     `mountainRoutes/defs/hatbrimPads.ts` (only that entry) if a wider fade rounds the lay-by's ledge without moving the
     road. Paint a soft shingle band: gravel overlay, weight 0.6-0.9 with noise, 4-8 m wide along the west and
     south-west shore (where `living/highTarn.ts` puts its shingle props), feathering to 0 into the snow. Use
     `waterDistAt(x, z)` from `../landforms` for distance to water.
- `paintRules/north.test.ts` (new): the frost band has cells with overlay weights strictly between 40 and 215 (a
  transition, not a switch); `paintAt(550, -1375)` and `paintAt(250, -1180)` are still 'meadow'; no cell in the
  north band has a snow overlay on a trail cell; the rule runs in under 1.5 s.

## Done when

- `npx vitest run src/landforms/northHighlands.test.ts src/paintRules/north.test.ts src/terrainPaint.test.ts`
  (from `games/gnome-theft-auto`) passes; tsc clean for your files.
- Shots under `docs/roadmaps/gta-batch-3/review/shots/R2-FX01/N/`: `mitten` (500,-1320,2.4) and a closer
  `mitten2` (530,-1350,2.4), `tarnnear` (find a spot on the west shore facing the water), `hairpin` (640,-1460,-2.7),
  `capwood` (250,-1100,3.14), one at `--size 390x844`. Looked at each; no stepped or rectangular edge visible at gnome
  height. Iterate on your numbers until it looks hand-painted: thin snow over meadow with grass showing through in
  clumps, never a checkerboard.
- Report: what you changed, the tarn ledge's cause, numbers chosen, shot paths, test results, anything left over.

## Out of scope

`assembly/kernel.ts`, `terrainPaint.ts`, `terrainMesh.ts`, `textures.ts`, `paintRules/types.ts|index.ts|east.ts|coast.ts|west.ts`,
`weather/**`, `water.ts`, `living/**`, any collider.
