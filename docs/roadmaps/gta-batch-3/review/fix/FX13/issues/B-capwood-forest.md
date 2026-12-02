Epic: FX13 wave 1, issue B (Sonnet): Capwood becomes a forest you drive through
Depends on: none
Findings: G4#18 (should, D13), G4#19 (should), G4#20 (should), G4#30 (should, D25)

(Paste of `_env.md` goes here when launched.) Your port: 5522. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-B\`.
Editor shots (before): `ring.png`, `cwInside.png`, `hut.png`, `ford2.png`, `nightRing.png`.

## Goal
Capwood (site `toadstool-forest`, x 100..400, z -1280..-1080) reads as a toadstool forest, not a lawn with toadstools:
clumped stems, giants whose caps close overhead in places, a dark moss and leaf-litter floor, fallen logs and ferns,
a faint mist; a faint night glow instead of opaque mint balls; a real fairy ring at the Great Ring; and the
photographer's spot becomes something only Capwood has.

## The decisions (final)
- **D13 #18:** stems in clumps of 3-7; double the density in the core; more 8-12 m giants so caps close overhead in
  places; a moss and leaf-litter floor inside the site (bright meadow only in clearings and at the Great Ring); fallen
  logs, ferns and a light fog bump inside the site. Keep the race keep-outs (`nearTrack`, `KEEP.track`).
  The forest floor is a **flat-layer decal** inside the site (the ground paint kernel `assembly/kernel.ts` and
  `src/landforms/*` are owned by other epics: do not edit them).
- **#19 night glow:** drop the additive sphere shells round every cap. Use an emissive tint on the cap underside and
  gills (a second emissive material, or a thin disc/flattened shell under each cap at opacity about 0.05-0.1 in the
  cap's own colour, not pale mint), plus a few soft glow sprites under the Great Ring only. Lore R-192: the caps "glow
  faintly after dark", the Great Ring brightest.
- **#20 Great Ring:** a thin annulus (1.5-2 m wide) of darker, lusher grass with a mottled edge; ring it with small,
  uniform, pale-capped toadstools in a clear circle (the folk fairy ring); the inside stays lighter meadow.
- **D25 / #30:** the Capwood photographer (Snapper Lensley at the High Tarn keeps that beat) becomes a spore-sweeper's
  broom and a jar of collected glow. Keep the resident **Orris Lens** (`capwood-watcher`, he has a lore entry) but he is
  no longer a photographer: he is a glow-collector who waits by the Ring with an empty jar. New bubble (use exactly):
  `'Glow keeps in a jar for one night. I have been told it glows tonight. I have been told that for six years.'`
  The vignette becomes id `'glow-jar'`, name `"The Glow Jar"`, story (use exactly): `'A spore-sweeper\'s broom leans on a cap by the Great Ring, and on the stool beside it a jar with its lid off waits for the glow. The broom belongs to Bracken Pell. The jar belongs to Orris, who has been waiting for it to be worth closing.'`
  Remove the `camera-tripod`; place a `broom` leaning on the nearest cap (use `rot`), the `stool`, and a jar prefab
  (`specimen-jar` or `clay-jar`, read their `about`) on the stool (`y` = the stool's seat height).

## Read first
- `src/capwood/forestPlan.ts`: the plan (pure data). `scatter()` places stems with a `density()` falloff and a `free()`
  test (`KEEP` radii, `nearTrack(x, z, KEEP.track)`, the hut, the Great Ring, the six `CAP_COUNT_SPOTS`, stem
  spacing `SPACING_R`). Tints `CAP_TINTS`. `stemSolid()` gives each stem a collider below its cap (you walk and drive
  under caps). Props are `PlanProp` ({ id, x, z, y?, yaw?, rot?, scale?, tint?, solid? }).
- `src/capwood/forest.ts`: builds the plan (`buildStaticCells` for props), the glow `InstancedMesh` (`CAP_SHELL`
  geometry: tall cap centre y 9, r 4.5 at scale 1; squat y 2.6, r 3.2), `fairyRing()` (the dark-green annulus r
  10.8-13.4, `flatLayer(..., 'decal')`), the 16 `mushroom-lamp` ring halos, spores, sounds, and `update(dt, px, pz, night)`.
- `src/capwood/forest.test.ts`: the rules the plan must keep (inside the site, clear of the road, hut, ring and
  spots, no overlapping stems). Keep them; extend them for the new clumps.
- `src/capwood/spots.ts`: `GREAT_RING = { x: 150, z: -1125, r: 14 }`, `WARDEN_HUT`, `CAP_COUNT_SPOTS` (fixed: other
  code reads them; do not move them).
- `packages/prefabs/src/catalog/` (grep): `capwood-toadstool-tall` / `-squat` / `-cluster`, `capwood-puffball`,
  `red-mushroom`, `mushroom-lamp`, `fallen-log`, `fern-clump`, `giant-fern`, `moss-clump`, `moss-rug`, `broom`, `stool`,
  `specimen-jar`, `clay-jar`. Read their `about` for sizes (the tall cap is ~9 m at scale 1).
- `src/textures.ts` `groundTexture(kind)` (kinds include `'moss'`, `'forest'`, `'meadow'`), and `src/terrainMesh.ts`
  `drapedRibbon` / `addGroundToGeometry` if you want a draped decal that follows the ground; `heightAt(x, z)` from
  `src/terrain.ts`.

## Change
- `src/capwood/forestPlan.ts`:
  - Clumps: pick clump centres (seeded, density-weighted, `free()`), then 3-7 stems round each within ~3-8 m, mixed
    kinds, one tint family per clump. About double today's stems in the core (today 20 tall, 35 squat, 45 cluster,
    15 puffball), and among the talls give 8-14 **giants** at scale 1.0-1.35 (8-12 m) grouped so that caps overlap
    overhead in a few places (cap radius ~4.5 × scale). Leave 3-4 clearings (one is the Great Ring; one round the
    picnic at (231, -1100); one by the hut) and keep every existing keep-out.
  - Floor dressing: 10-16 `fallen-log` (half sunk: `y` negative a little, `rot` roll), 40-70 ferns (`fern-clump`,
    some `giant-fern`), 30-60 `moss-clump`, none on the road (`nearTrack`), the spots or the ring's clearing.
  - Export `FOREST_FLOOR`: the list of moss patches the decal draws, as plain data
    `{ x: number; z: number; r: number }[]` (one per clump, r 6-14 m, plus a few joining patches), so the test can
    check they stay off the road and outside the Great Ring.
  - The Great Ring: replace the 16 `mushroom-lamp`s at radius 12 with a clear circle of small uniform pale-capped
    toadstools (e.g. 28-36 `red-mushroom` or `mushroom-lamp` at scale ~1, tint a pale cream/blush `0xf3e3d0`, evenly
    spaced at r 12.5 on the annulus). Keep them visible from the ring's centre.
  - The photographer → the Glow Jar (as above); update Orris Lens's bubble and `idle` (`'look-around'` or
    `'take-notes'`, whichever exists in `ambientGnomes`; keep his look).
  - Do not touch the signs' texts, the fine board, the other vignettes or residents.
- `src/capwood/forest.ts`:
  - The floor decal: one merged mesh of draped discs/blobs from `FOREST_FLOOR` (follow the ground with `heightAt`,
    a mottled/irregular edge, e.g. noise on the radius, moss texture or a dark moss colour `~0x3d5a2a` with a
    leaf-litter variation), on `flatLayer(material, LAYER.area)` (or `'decal'`), `receiveShadow`. Keep vertices under
    ~25k in total.
  - Glow: replace the sphere-shell `InstancedMesh` as decided above. Keep it hidden by day and when far away.
  - The Great Ring: the `fairyRing()` annulus becomes 1.5-2 m wide (e.g. r 11.6-13.4) of darker, lusher grass with a
    mottled edge (vary the radii per segment with a seeded noise; vertex colours from `0x2f5a24` to `0x3f7030`); the
    halos round the ring toadstools stay but softer (smaller, lower opacity), the Ring brightest of the forest.
  - Mist: a light mist inside the site, e.g. 6-12 large soft transparent planes or sprites low (1-3 m) in the core,
    `depthWrite: false`, opacity 0.08-0.15, a little denser at night. Do not change `scene.fog` (the weather and sky
    code own it).
- `src/capwood/forest.test.ts`: tests for: stems come in clumps (most stems have 2+ other stems within 8 m); at least 8
  stems at scale ≥ 1 of `capwood-toadstool-tall`; the floor patches avoid the road (`nearTrack`) and the Great Ring's
  inside (r < 11); the Glow Jar vignette exists and nothing called `camera-tripod` remains; all the old rules still hold.

## Performance (GR9)
Density passes may raise phone frame time at the densest spot by at most 15%. The lead measured the Capwood core
before (`node tools/gta-perf.mjs --cpu 4`, phone 390x844): avg 50.2 ms, p50 45.9 ms, 150 draw calls. Static props go
through `buildStaticCells` (merged per cell): prefer more of the same few prefabs to many new kinds. The lead re-measures.

## Contract
- `CAPWOOD_PLAN` keeps its shape (`props`, `signs`, `vignettes`, `residents`); `FOREST_RECT`, `FOREST_CENTRE`,
  `KEEP`, `WARDEN_DOOR`, `HUT_COLLIDER`, `HAND_PLACED` stay exported. New export: `FOREST_FLOOR`.
- Another worker re-lays the Capwood Run's climb (`raceTrack/defs/capwoodRun.ts`) at the same time; the climb is
  south of z -1065, outside the forest, and the descent inside the forest does not change. Your `free()` already reads
  the live track through `nearTrack`.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/capwood/forest.test.ts src/scenery.test.ts` passes (exit 0).
  (If `scenery.test.ts` fails only on the golden layout, report it; do not regenerate it: the lead will.)
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5522): `ring:150,-1100,3.14` (looking north into the ring), `cwInside:250,-1150,3.14`, `hut:340,-1230,1.0`,
  `core:230,-1180,-1.57`, `nightRing` (`?time=night` at 150,-1100,3.14), `nightCore` (`?time=night` at 250,-1150,3.14),
  plus `ring` and `cwInside` at `--size 390x844`. Look at each and iterate until it reads as a forest floor under
  caps, the ring reads as a fairy ring, and the night glow is faint (caps visible through it). Also run
  the z-fight check (see Environment) at the ring and at the core.

## Out of scope
`src/capwood/run.ts`, `runPlan.ts`, `spots.ts`, the race track files, the lore (the lead writes it), any prefab file.
