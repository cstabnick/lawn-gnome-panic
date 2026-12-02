Epic: FX13 wave 2, issue E (Sonnet): the High Tarn is a round cirque lake, not a rectangle
Depends on: none
Findings: G4#26 (should)

(Paste of `_env.md` goes here when launched.) Your port: 5526. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-E\`.
Editor shots (before): `tarn.png`, `tarnLay.png`.

## Goal
The High Tarn's water is a 130 x 80 m axis-aligned rectangle-ish shape (marker `water/high-tarn`, world centre about
(975, -1610)); the minimap shows a perfect blue rectangle and the shore runs straight. A tarn is a round cirque lake.
Give it a rounder shape, a shingle beach on the near shore and a rocky back wall on the far side.

## How still water works today
- `src/levels.ts` `waterBodies()` turns every `water` marker (`data.w`, `data.d`) into a world rectangle.
- `src/water.ts` `BODIES` turns those into `StillWater { id, cx, cz, a, b, depth, shelf, bank }` and every shape test
  uses a **superellipse with exponent 4** (`bodyRadius`: `(u^4 + v^4)^(1/4)`, line ~73; `shorePoint`, line ~79): a
  squircle that fills most of its rectangle. Per-body tuning comes from `WATER.bodies['water/high-tarn']` in
  `src/config.ts` (`{ depth: 2.5, shelf: 0.5, bank: 8 }`).
- `src/hud.ts` ~line 753 draws every body on the minimap with `fillRect`.
- `src/landforms/fields.ts` and `src/wasm/gtaWasm.ts` use the bounding rectangle only for a distance field (paint near
  water): leave them alone (another epic owns the Wasm kernel); a rounder tarn inside the same rectangle is fine there.

## Change
- `src/config.ts` (hot file: one small additive edit): add an optional `exponent: 2` to `'water/high-tarn'` (and a
  one-line comment: superellipse exponent, default 4; 2 = an ellipse). Do not change other bodies.
- `src/water.ts`: add `p: number` to `StillWater` (from the body's tuning `exponent`, default 4) and use it in
  `bodyRadius` and `shorePoint` (`(|u|^p + |v|^p)^(1/p)`; keep the exact old maths when p = 4 so every other loch is
  bit-identical: e.g. keep the `u*u*u*u` path for p === 4). Check every other use of the exponent in the file
  (`grep -n "pow\|\\*\\* 4" src/water.ts`).
- Shape: an ellipse alone is still symmetrical. Make it read as a cirque: you may also change the marker in
  `src/data/levels/north-highlands.level.json` (`water/high-tarn` `x`, `z`, `w`, `d`; the file is region-local
  coordinates: today x 975, z -460, w 130, d 80) to a rounder proportion (e.g. 120 x 96) if the shots ask for it, as
  long as `src/living/highTarn.test.ts`, the jetty (east shore x ≈ 1042, z −1610), the bothy (1075, −1605), the
  cairn (1000, −1668), the lay-by on the Brim Gap Road (895, −1625) and the tarn path stay dry and valid. Do not move
  the jetty, the bothy or the road.
- `src/hud.ts` (hot file, small additive edit): draw a body with `p !== 4` as an ellipse (`g.beginPath(); g.ellipse(...)`
  `; g.fill()`), others as today. Read `p` from `BODIES` (import from `./water`) by id, or compute from config.
- `src/living/highTarn.ts`: a shingle beach on the near (road/lay-by, west and south-west) shore: a band 4-8 m wide
  of small pale grey stones (`stone-chunk`, `garden-rock` at small scale, a few `scree-pile`) following the new shore
  (`shorePoint` from `src/water.ts` gives points on it), and a rocky back wall on the far (north) side under the
  mountain: larger `garden-rock`/`stone-chunk` boulders and `scree-pile`s stacked up the slope behind the shore.
  Keep the scatter rules (off the water `waterAt(x, z)?.depth > 0.3`, off the road `roadDist`, clear of the set
  pieces). Placements go through the file's existing `Piece` list and `placePieces`.
- Tests: `src/water.test.ts` gets a test that the tarn's shore is round (shorePoint at 45° lies within the ellipse, not
  in the rectangle's corner: `bodyRadius` of the rectangle corner direction > 1.1) and that another loch is unchanged.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/water.test.ts src/living/highTarn.test.ts src/fishing src/waterlog.test.ts src/mountainRoutes/brimGapPlan.test.ts` passes (exit 0).
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5526): `tarn` (from the lay-by looking east over the water, e.g. 895,-1625,1.57), `tarnLay`
  (from the road north of the lay-by), `tarnBothy` (from the jetty looking west), one at `--size 390x844`, and a shot
  with the minimap visible (any of these at the tarn shows it). Compare with `tarn.png` and `tarnLay.png`. Iterate
  until the shore curves, the near shore is shingle and the far side reads as a rock wall. Run the z-fight check (see
  Environment) at the tarn.

## Out of scope
`src/wasm/*`, `assembly/*`, `src/landforms/*`, other water bodies, the Brim Gap Road and its plan (except reading),
`src/mountainRoutes/*` (another worker).
