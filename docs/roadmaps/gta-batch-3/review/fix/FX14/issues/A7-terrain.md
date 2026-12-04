Epic: FX14 A (the east, parallel) · Issue A7: east terrain: the Anthill's summit tier, the Dust Flats seam, the Pinwheel crest (G5#1 hand-off, G5#5, G5#27)
Depends on: none · Agent: Sonnet · Dev port 5547

(The Environment section the lead gave you applies.)

## Goal
Three terrain fixes, in this priority order (do 1 first; if 3 turns out to need the Wasm kernel and the time runs out, report it as not done rather than leave it half-done):
1. **The Anthill's stepped top tier** (G5#1, carried over from FX06). Editor: "the summit flatten blends from 47 m to 35 m within about 4 m (probe: S r36 = 46.7, r40 = 34.9; E r32 = 46.6, r40 = 35.8) ... From afar the mound reads as a mesa with a stone cap, not an ant mound. A gnome who walks round the summit edge drops off a wall (`a-summit.png`, at 1238,188, faces a 12 m rock face)." FX06 removed the grey rock paint (now earth), and reported: "Widening the flatten blend (outer 42 to 46-58) broke the Anthill road grade tests (16 deg and 0.3) and hid the m46 outro's shot target, so I reverted it. The stepped tier is carried over to FX14, which owns the road and the scene." So: widen the summit blend so the summit eases into the flank (a rounded shoulder, no cliff ring), AND move what breaks with it: re-grade or re-route `trail/anthill-road` so the road grade tests pass, and fix the m46 outro's camera/target so its shot target is visible again. The observatory, the run-up (`OBSERVATORY.runUp`, 1238,182 -> 1238,135) and Dean's Leap (the `deans-leap` ramp in `src/stunts.ts`) must stay on the flat summit, and the ramp's launch tests must pass.
2. **The Dust Flats' straight seam** (G5#5): "sand meets lawn along one straight north-south line by the road at x ~900. There is no scrub, no transition". Probe (lead): `paintAt(x, 60)` is null (the Dust Flats' sand) for x <= 900 and grass from 910. Make the boundary irregular: a 40-80 m band where sand and grass interleave with noise (patches, tongues of dry ground), ideally a dry-grass / dirt step between. Props (cacti, hedges, a sign) are another worker's (campus/eastEdge.ts); you only do the ground paint.
3. **The Pinwheel Ridge crest** (G5#27): "the crest and the south flank are all rock-paint gravel (`r-ridgeE.png`, `x-pin.png`) ... From the road below the ridge looks like a quarry with poles." Probe (lead): inside the wind-farm site (x 700..1000, z -1245..-1155) `paintAt` gives gravel on the flanks and snow on the crest line (z ~-1200). Grass (or meadow) the crest and flanks where the slope allows inside the site (+10 m), dirt where it is too steep, never grey gravel; no snow on this 24 m ridge.

## Read first
- `docs/roadmaps/gta-batch-3/review/fix/FX06/result.md` (what FX06 did: the rock rule, `ROCK_SITES` / `inRockSite` in `src/terrainPaint.ts`, a JS post-pass over the kernel's paint, "the parity test compares paintRawBytes()").
- `src/terrainPaint.ts` (all), `src/landforms/eastCampus.ts`, `src/landforms/macro.ts` (the macro hills, flat sites; `trail/anthill-road` is special-cased there), and find the summit flatten: `grep -rn "observatory-mound\|flatR\|summit" games/gnome-theft-auto/src/landforms games/gnome-theft-auto/src/terrain*.ts games/gnome-theft-auto/assembly/kernel.ts games/gnome-theft-auto/src/data/levels/east-campus.level.json` and the landscape data (`hill/observatory-mound`).
- `src/campus/mound.test.ts` (the summit, the road grade tests, the ramp), `src/campus/types.ts` `OBSERVATORY`.
- m46: `src/cutscene/scenes/story/m46-starfall-at-the-anthill.ts` and the test that checks scene shot targets (find it: `grep -rln "m46" games/gnome-theft-auto/src --include=*.test.ts`).
- `src/wasm/gtaWasm.test.ts` (JS / Wasm parity) and `src/layout.golden.test.ts`.

## Change
- You own: the summit flatten (wherever it lives: landforms, the level JSON's `observatory-mound` / road data, `assembly/kernel.ts` if the flatten is in the kernel too), `trail/anthill-road` in `src/data/levels/east-campus.level.json`, `src/terrainPaint.ts` (the seam and the crest, preferably as JS post-pass rules like FX06's), `src/campus/mound.test.ts`, the m46 scene file (camera / target only), and `terrainPaint.test.ts` (add tests: no 'rock'/'gravel' cell on the ridge crest inside the site where slope < 0.5; the seam is not a straight line: along z -100..200 the first grass x varies by 20+ m; the Anthill: no 6 m drop within 3 m anywhere on the ring r 28..45 round the summit).
- If you edit `assembly/kernel.ts`: rebuild with `npm run build:wasm -w games/gnome-theft-auto` and keep the parity tests (`src/wasm/*.test.ts`) green. Another epic (FX09, on another branch) may also edit the kernel: keep your kernel change small and well commented.
- `layout.golden.json`: do NOT regenerate it. If `layout.golden.test.ts` fails only because of heights in your areas, say so in the report (the lead regenerates it once at the end of the epic).

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/mound.test.ts src/terrainPaint.test.ts src/wasm` passes, plus the m46 scene test and `src/airtime.test.ts`, `src/stunts*.test.ts` if they exist.
- Shots on port 5547: `summit:1238,188,3.14159`, `mound:1150,40,0.9` (the mound from the north-west), `flats:850,60,1.5708` (the seam, facing east; compare `x-flats.png`), `ridge:850,-1160,3.14159` (the ridge from the south; compare `r-ridgeE.png`), `ridgeN:850,-1290,0` (from the road below, facing south). The Anthill reads as a rounded mound with a flat top, the seam is ragged, the ridge is green.

## Out of scope
`src/campus/*.ts` other than mound.test.ts (other workers), the Rutbottom track (`src/raceTrack/defs/rutbottom.ts`, another worker), other regions' paint.
