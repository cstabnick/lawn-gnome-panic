Epic: R2-FX01 wave 2, issue C (the coast strand behind Saltbucket)
Depends on: the foundation (done, commit 372d8413)

(Paste of `_common.md` goes here when launched.)

## Goal

Outside Saltbucket town the beach no longer backs onto lawn along a ruler-straight east-west line. The sand edge is
a wavy, noisy band 20-40 m wider than now that fades into the grass, low dunes and marram tufts carry along the strand
at a lower density than in town, and the town's own sand edge at |x| = 460 is feathered too.

## Finding (verbatim)

G3 N2: "Sand is painted for |x| <= 460 from z 1000. Past that, the strand is a narrow sand strip with bright lawn
behind it on a straight east-west line. The minimap shows the same hard band. There are no dunes or marram at the west
strand (`a10-beachW`). At the east end (`a11-headlandE`) marram stands on the lawn edge. D14's dune band is specced for
x -1000..1000, but the stamps are not visible past the town. Fix: Feather the sand edge with noise, and widen the sand
by 20-40 m in a wavy band. Carry low dune stamps and marram tufts along the strand at a lower density."

## Read first

- `landforms/southShore.ts` (read only; its `paint()` is mirrored by the Wasm kernel, do not change it): sand where
  `z > 1130 || (|x| <= 460 && z > 1000)`, grass elsewhere in region 'south-shore'.
- `paintRules/coast.ts` (a stub you fill in), `paintRules/east.ts` (an example rule).
- `coast/dunes.ts` (yours): `dunesBlocked`, `marramSpots()` (84 clumps for |x| < 330 and only 8 each side beyond:
  the cause of the bare strand), `fenceSpots()`. `coast/config.ts` `COAST.dunes` = `{ minZ: 1026, maxZ: 1062, minX:
  -1000, maxX: 1000, gapHalf: 9 }` (read only). `coast/dunes.test.ts` (yours: it asserts 250-500 marram tufts; you may
  raise the upper bound if you add tufts, keep the rest).
- `data/levels/south-shore.level.json` (yours: the `data.terrain.stamps` list only): `gauss` stamps in the region's
  local coordinates (world z = local z + the region origin z; check the region origin in the same file or in
  `levels.ts`). Find where along x the existing stamps stop.
- `water.ts` `waterDepthAt(x, z)` (read only): > 0 on water. The sea is south (larger z).

## Change

- `paintRules/coast.ts`: `coastPaintRule(grids)`. Over the south-shore region's strand (x -1800..1800 where the region
  is 'south-shore', z about 1040..1170; check the region's extent with `regionAt`), skip trail cells and cells whose
  base is not sand, grass or 0:
  - a wavy sand line: `edgeZ(x) = 1130 - widen(x) + 14 * valueNoise(x / 90, ..) + 6 * valueNoise(x / 31, ..)` where
    `widen` is 20-40 m (noise along x); south of it base = sand; north of it, over a 6-14 m band (noise), base stays
    grass but `setOverlay(grids, idx, 'sand', w)` with w ramping from ~0.9 at the line to 0 (sandy grass); and a few
    grass/marram islands (base grass, no overlay) inside the sand near the line, so the edge is not a clean curve;
  - the town's sides (|x| near 460, z 1000..1130): feather the same way across x so the town's sand rectangle has no
    straight north-south edge.
  Do not paint sand on water cells or on the road (`trail` mask only covers trails; also skip cells within 6 m of a
  road: `roadDistAt(x, z)` from `../landforms`).
- `data/levels/south-shore.level.json`: add low dune stamps (gauss, sigma 6-10 m, amount 0.8-1.6 m, about one every
  25-40 m with jitter) along the new sand line beyond where the existing stamps stop, out to x = +-1000, on sand only
  (check `waterDepthAt` is 0 and the stamp sits 8+ m from any road). Keep the JSON's formatting style (one stamp per
  line).
- `coast/dunes.ts`: carry marram along the strand beyond |x| 330 at a lower density (about a third of the town's
  per-metre density), following the new sand line (clumps on the landward side of the dune band and in the sandy
  grass), clear of the path, deck, wheel and water as now. Fence spots unchanged unless they now stand on open sand
  far from the dunes.

## Done when

- `npx vitest run src/coast/dunes.test.ts src/coast/config.test.ts src/landforms.test.ts` passes (from
  `games/gnome-theft-auto`); add `src/paintRules/coast.test.ts`: along x = -900..-500 and 500..900 the first sand cell
  going south varies in z by at least 25 m; there are cells with a sand overlay weight strictly between 40 and 215;
  no sand on a cell within 6 m of a road; the rule runs in under 1 s. tsc clean for your files.
- Shots under `docs/roadmaps/gta-batch-3/review/shots/R2-FX01/C/`: `a10-beachW` (-700,1120,-1.2), `a11-headlandE`
  (700,1120,1.2), `strandW` (-600,1060,0), `strandE` (820,1070,0.4), and one at `--size 390x844`. Looked at each: no
  straight seam, dunes and marram along the strand. Iterate until it reads as a natural back-beach.
- Report: what changed, numbers, how many stamps and tufts added, shot paths, test results.

## Out of scope

`landforms/**`, `assembly/kernel.ts`, `terrainPaint.ts`, `terrainMesh.ts`, `textures.ts`, other `paintRules/*`,
`coast/config.ts` and every other coast file, `water.ts`, colliders.
