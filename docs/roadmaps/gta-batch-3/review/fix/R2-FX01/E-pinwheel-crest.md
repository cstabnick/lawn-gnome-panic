Epic: R2-FX01 wave 2, issue E (Pinwheel Ridge: a wind-scoured snowy crest, decision D68)
Depends on: the foundation (done, commit 372d8413)

(Paste of `_common.md` goes here when launched.)

## Goal

Pinwheel Ridge stops being a green rectangle inside the white north. The crest is wind-scoured snow: thin snow with
grass and earth showing through, feathered over 8-12 m into the Rise's full snow; bare ground only right round each
mast plinth and along the service track and the cable trench; the existing wind-bent grass tufts poke through the thin
snow along the crest.

## Findings and decision (verbatim)

- G5 N1: "From the north band road below the ridge (850, -1060) the ground is snow, and the crest is bright grass and
  meadow with dirt patches, cut off in hard stepped edges. FX14 painted the whole wind-farm site plus 10 m grass ... The
  two fixes met on the ridge and left a lawn on top of a snowfield."
- D68 (a): "a wind-scoured snowy crest. `eastGroundRules`: replace the crest's grass rule with a scoured-snow paint
  (snow blended thin with grass and earth), feathered over 8-12 m into the Rise's full snow. No hard or stepped edge.
  Bare ground or gravel only within about 3 m of each mast plinth, and along the service track and the cable trench.
  Never grey scree (G5#27 stays fixed). Scatter the existing bent-grass tufts through the thin snow along the crest. No
  new prefab unless none fits. could: snow drifts banked on the lee (north) side of the plinths and the control hut, if
  the paint can do it. Add one line to `pinwheel-ridge.md` ('The wind keeps the crest scoured thin: snow in the lee,
  grass showing on the top.') and run `npm run lore`. Re-shoot `pinfar.png` and `pinwheel.png`."

## Read first

- `paintRules/east.ts` (yours): `eastPaintRule`; the "Pinwheel Ridge" loop at the end repaints gravel/snow/ice/rock
  cells inside `WIND_SITE` (x 690..1010, z -1255..-1145) as grass / meadow / dirt. The Dust Flats seam loop above it
  stays as it is.
- `campus/types.ts` `WIND_FARM` (lines ~215-230): `site` x 700..1000 z -1245..-1155; ten `pinwheels` at x 715 + 30 i on
  the crest (z about -1202); `hut` (860, -1234); `substation` (905, -1236); `trackStart` (850, -1290). Plinths are 4 m
  square.
- `campus/windFarm.ts` (yours): `TRENCH_Z = -3` (the cable trench runs 3 m north of each mast centre, mast 1 to 10, plus
  a branch to the substation), `windBentGrass()` (150 `grass-tuft` placements within 14 m of the crest line), its
  keep-outs. Trail ids starting `trail/pinwheel-track` are the service track (`trails()` from `../levels`).
- `terrainPaint.test.ts` (yours: the "east ground" describe): its first test asserts no snow inside the site; rewrite
  it for D68. `campus/windFarm.test.ts`.
- `docs/lore/entries/apocrypha/pinwheel-ridge.md` (yours: one line), `docs/lore/rulings.md` (append one ruling at the
  end; read its last entry for the format and number it next).

## Change

- `paintRules/east.ts`: replace the Pinwheel Ridge loop. Over WIND_SITE grown by 14 m (skip trail cells):
  - distance `dEdge` from the cell to the site rectangle (0 inside); feather weight `f = 1 - smoothstep(0, 10 + 3 *
    noise, dEdge)` so the scoured paint fades into the Rise's full snow over 8-12 m with a wandering edge;
  - inside: base = grass / meadow (patch noise, as now) on gentle ground, dirt where steep (`WIND_SITE.steep`); overlay
    snow with weight `w = mix(1, scoured, f)` where `scoured` is about 0.35-0.6 with fbm patches (crest top thinnest,
    the lee/north flank thicker), so snow dominates at gnome height but grass shows through in clumps;
  - bare: within ~3 m of each plinth (a 4 m square: use distance to the square) and within ~1.5 m of the cable trench
    line and the service track: no snow overlay (weight 0), base dirt (never gravel, rock or scree), with a noisy edge;
  - could: a lee drift, weight 1 snow on the north side of each plinth and of the hut (an elongated blob 4-6 m north);
  - outside the site, cells the feather touches that the kernel painted gravel: base dirt, so nothing grey is left.
  Export the numbers you use as `PINWHEEL_SCOUR` for tests.
- `campus/windFarm.ts`: keep the tuft prefab; make the scatter follow the thin-snow crest (within ~10 m of the crest
  line, a few more tufts if they still read sparse, e.g. 180) and keep them off the bare plinth rings and the trench.
- `terrainPaint.test.ts`: rewrite the Pinwheel test: no gravel, ice or rock inside the site (except a rock site);
  inside the site at least 60 % of non-trail cells carry a snow overlay with weight 60..215; cells within 2 m of each
  mast plinth's edge have no snow overlay; `paintAt(760, -1262)` (17 m outside, clear of the track) is 'snow'. Keep the Dust Flats tests.
- `docs/lore/entries/apocrypha/pinwheel-ridge.md`: add the sentence "The wind keeps the crest scoured thin: snow in the
  lee, grass showing on the top." in its "In the games" paragraph. Append a ruling to `docs/lore/rulings.md` (the
  crest is wind-scoured snow, D68). Run `npm run lore` from the worktree root: it must pass.

## Done when

- `npx vitest run src/terrainPaint.test.ts src/campus/windFarm.test.ts src/campus/mound.test.ts` passes (from
  `games/gnome-theft-auto`); tsc clean for your files; `npm run lore` passes.
- Shots under `docs/roadmaps/gta-batch-3/review/shots/R2-FX01/E/`: `pinfar` (850,-1060,3.14), `pinwheel`
  (760,-1200,1.57), `crest2` (880,-1215,-1.2), one `pinfar` at `--size 390x844`. Looked at each: from the band road
  the crest reads as part of the white Rise with grass showing through, no green rectangle, no stepped or straight
  edge; close up, tufts poke through thin snow and the plinths stand in small bare rings. Iterate until it does.
- Report: what changed, numbers, shot paths, test and lore results.

## Out of scope

`paintRules/north.ts|coast.ts|west.ts|types.ts|index.ts`, `terrainPaint.ts`, `terrainMesh.ts`, `textures.ts`,
`assembly/kernel.ts`, `landforms/**`, colliders, other campus files.
