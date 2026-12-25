# W3-3: the Loch Moss glen (audit WF-1)

Goal: Loch Moss (0 props, 0 scatter) gets a village on its south-west shore: five houses, a jetty, a coiling road off the
`loch-spur`, named residents from the lore, two scripted events that happen only there. No prefab id more than 3 times.

Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a044d2be693572deb` (branch `feat/gta-loch-moss-glen`).
Game: `games/gnome-theft-auto`. Node: on PATH (else `export PATH="/c/Program Files/nodejs:$PATH"` in Git Bash). `npm install` is done.
Nobody commits; the lead does. Other workers edit other files at the same time: touch only what your issue owns.

## Shape

| Epic | Issues | Done when |
|---|---|---|
| 1 (parallel) | P: four new prefabs. L: layout, road, build. R: lore, residents, events. | each issue's checks pass |
| 2 | T: tests + novelty.md (Haiku) | tests green |
| lead | wire world.ts/app.ts, golden, build, zfight, smoke, shots, PR text | |

## Fixed contract (foundation commit 88be4523)

- Slot `loch-glen` in `src/data/levels/loch-moss.level.json` (local x -205, z 101 => world centre (-805, -499), hw 70, hd 61,
  `flat:false`, `overRoad:true`, anchors `green` (0,0) and `road-start`) and in `SITE_IDS` (`src/sites.ts`).
- `src/lochMoss/glen.ts`: `GLEN_SLOT`, `GLEN_ROAD_ID = 'glen-coil'`, `GLEN_ROAD_START = [-720,-480]` (the last vertex of `loch-spur`),
  `inGlen(x,z,margin)`, `GlenHouse` type.
- `src/lochMoss/layout.ts`: `GLEN_HOUSES: GlenHouse[]` and `glenPlacements(): StaticPrefabPlacement[]` (owned by L; stubs now).
- Houses (id -> prefab -> resident id): h1 `stilt-cottage` r1, h2 `thatched-cottage` r2, h3 `gnome-cottage` r3, h4 `tarn-bothy` r4,
  h5 `loch-fishing-hut` (NEW, by the jetty) r5. The jetty is the existing `tarn-jetty`.
- New prefab ids (owned by P): `loch-fishing-hut`, `eel-smoker`, `net-drying-rack`, `sunken-rowing-boat`.
- Residents: `src/lochMoss/residents.ts` exports `GLEN_RESIDENTS` (R owns); `src/lochMoss/life.ts` exports
  `installGlenLife(deps: JobsDeps): { update?(dt: number, t: number): void; blips?(): Blip[] }` (R owns; the lead calls it from app.ts).
- Static build: `src/lochMoss/build.ts` exports `buildGlen(scene: THREE.Scene, boxes: Box[]): void` (L owns; the lead calls it from world.ts).
- Events: `src/events/catalog/life-glen.ts` exports `LIFE_GLEN: readonly EventDef[]` (R owns; the lead is not needed: R edits `life.ts` to include it).

## Place and geometry (world coordinates, metres)

Loch: superellipse centre (-700,-680), half axes 150 x 120 (`|dx/150|^4+|dz/120|^4 <= 1`), so on the loch's south-west shore the
water edge is about z = -566 at x = -805 and z = -575 at x = -850. `loch-spur` runs x -720 from z -30 to z -480 (road width 10); the
dock is at (-715,-564), Driftwood's giver at (-726,-548), the boat dealer slot at (-640,-530) hw 25 hd 15, `home-10` slot
(-750,-380) hw 12. Region Loch Moss covers x -900..-600 for z -600..-300 (and the north strip). Hunter camp `camp-loch-1`
"Quackless Blind" is at (-840,-440), INSIDE the glen slot: L may move it (src/country/camps.ts), keeping camps.test.ts green.

Coil road: starts exactly at (-720,-480), winds as an inward spiral (about 1.25 turns, radius 87 down to about 26) round the
green at (-805,-499), going south first, ending at the green. A vertex about every 10 m. Keep every vertex at least 20 m from the
water (the loch edge above), inside Loch Moss, and >= 15 m from the boat-dealer and home-10 slots.

## Issue P: four new prefabs (Haiku)

~~~~text
Epic: 1
Depends on: none

## Environment
Worktree C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a044d2be693572deb (run everything there). Node on PATH.
Do not run npm install or git commit. Other workers edit other files (games/gnome-theft-auto/src/lochMoss, docs/lore,
events). Edit only the files named below.

## Goal
Four new prefabs for the Loch Moss glen village exist in the catalog.

## Read first
- docs/roadmaps/prefab-library/_common.md: the rules for prefabs (units, parts, examine voice, checks). Ignore its Environment
  section (paths) and its "Out of scope" file list; follow the rest.
- packages/prefabs/src/types.ts: PrefabDef, Part, footprint.
- packages/prefabs/src/catalog/gta-hamlet-kit.ts: style of life-size GTA prefabs; `tarn-bothy` and `tarn-jetty` are the nearest relatives.
- packages/prefabs/src/catalog/gta-water-hints.ts and gta-region-motifs.ts: wattle-fence, reed-bed, stilt-cottage (what is NOT to be repeated).
- packages/prefabs/src/catalog/index.ts: how a catalog file is registered.

## Change
- Create packages/prefabs/src/catalog/gta-loch-glen.ts exporting `GTA_LOCH_GLEN: readonly PrefabDef[]` with exactly these ids
  (life-size metres, front on +z, category 'prop' unless a building fits better, uses ['place'], tags incl. 'gta' 'loch' 'glen'):
  1. `loch-fishing-hut`: a tarred plank fisher's hut about 3.0 wide x 2.4 deep x 2.6 tall to the ridge, a turf-and-reed lean-to
     roof, a plank door with a hanging storm lantern, a shuttered hatch, a stack of three creels (baskets) and a coil of rope
     beside the door, a small slate chimney. Set a `footprint` like tarn-bothy does if it has one.
  2. `eel-smoker`: a tall tarred barrel-chimney on four flat stones over a low fire pit, a wooden door in its side, a rack of
     hanging eels (thin dark curved pills), 1.5 m tall, with a smudge of soot-grey on top.
  3. `net-drying-rack`: two leaning poles with a crossbar about 2.2 m wide and 1.8 m tall, a draped net (thin flat boxes in
     alternating grey-green and rope tan, so it reads as netting) and three glass-float balls tied on.
  4. `sunken-rowing-boat`: a clinker rowing boat 2.4 m long, half sunk bow-up on a gravel shore, one plank missing, a bench
     thwart, an oar still in its lock, a tuft of reed through the hole. Lowest point at y = 0.
- Each: `examine` 5 or 6 lines in the Gnomes of Gnomomia voice (see _common.md; never explain Tall Ones; a gnome never says "pond liner").
  Hints only, e.g. the sunken boat is "older than the loch", the eel-smoker's door "has never once been opened by the smoker".
- Register `GTA_LOCH_GLEN` in packages/prefabs/src/catalog/index.ts exactly the way the neighbouring GTA catalog files are (add the
  import and the spread; touch nothing else in that file).

## Done when
- `npx tsc --noEmit -p packages/prefabs` shows no error in gta-loch-glen.ts or index.ts
- `npm test -w packages/prefabs` passes (all four ids build, stand on the ground, valid palette, 4+ examine lines of 9..160 chars, all different)
- Read the finished file once top to bottom against the descriptions.

## Out of scope
Everything outside packages/prefabs/src/catalog/gta-loch-glen.ts and catalog/index.ts.
~~~~

## Issue L: layout, road, build (Sonnet)

~~~~text
Epic: 1
Depends on: none (new prefab ids from issue P may land while you work; check at the end that they resolve)

## Goal
The glen exists in the world: a coil road joining loch-spur, five houses, a jetty, and about 30 distinct dressing props, placed by
code from plain data, with colliders.

## Read first
- docs/roadmaps/gta-world-fill/wave3/w3-3/README.md: contract, geometry, house table, what other workers own.
- docs/roadmaps/gta-world-fill/audit/audit.md rows for Loch Moss; docs/lore/entries/apocrypha/loch-moss.md (motifs: wattle fences,
  reed beds, mossy stone walls, cairns, stilt cottages; palette wood/stone, slate and moss roofs, blue flowers).
- games/gnome-theft-auto/src/sites.ts and src/sites.test.ts (the slot rules the glen slot must keep passing), src/levels.ts (highways(), trails()).
- games/gnome-theft-auto/src/campus/moundDressing.ts (buildMoundDressing: how a module builds static prefab scenery with
  buildStaticCells + propColliders + heightAt; follow it), src/solidProps.ts (colliders), src/country/campsBuild.ts (small-site build + colliders).
- src/world.ts lines ~1340-1375 (where buildCountryside / buildRootwell are called; you do NOT edit it, the lead wires buildGlen).
- src/water.ts (isWater / water test functions) for keeping props and the road off the loch.
- packages/prefabs/src/catalog/gta-hamlet-kit.ts, gta-region-motifs.ts, gta-water-hints.ts, gta-wild-reedmere.ts, gta-fish-tackle.ts,
  furniture.ts, props.ts, gta-tessie.ts: the library to choose from. Search ids with grep, `getPrefab(id)` must resolve.
- docs/rendering.md (z-fight rules): anything flat on the ground uses flatLayer(material, LAYER.x) from @lawn/depth.

## Change
- src/data/levels/loch-moss.level.json: add a path `{ id: "glen-coil", kind: "road", width: 8, points: [...] }` in LOCAL coordinates
  (world = local + (-600,-600)); first point (-120, 120) = world (-720,-480), the last vertex of loch-spur, so the road graph joins.
  Follow the Coil geometry in the README (generate the points with a throwaway script, round to 0.1, paste them as data).
- src/country/camps.ts: if camp-loch-1 (-840,-440) lies inside the slot rect or within 12 m of the coil, move it out of the glen
  (keep it inside Loch Moss, dry open ground, 30+ m from any road, clear of every slot); camps.test.ts must pass.
- src/lochMoss/layout.ts (replace the stub; keep the exported names and types): `GLEN_HOUSES` (5, per the README table; ground
  slopes mild; each house >= 4 m from the road centre line + half width and >= 3 m from every other house footprint, yaw facing the
  coil road or the green; `door` 3 m in front of the door), and `glenPlacements()` returning every placement (houses, the existing
  `tarn-jetty` out into the loch at the shore end of the village (its far end over water, near x -800..-790, z -566 outward), and
  props). Props, each prefab id at most 3 times in the whole glen INCLUDING houses: the four new prefabs (`eel-smoker` 1,
  `net-drying-rack` 1..2, `sunken-rowing-boat` 1 half-sunk at the shore, `loch-fishing-hut` is house h5), then a spread of at least
  14 other DIFFERENT prefab ids from the catalog that fit the loch theme (wattle-fence, reed-bed, drystone-wall, stone-cairn,
  stone-heron or grey-heron, bee-skep, village-pump, hamlet-sign, milestone, wayside-shrine, fishing gear, crates, barrels,
  lanterns, washing, benches, boats, a dinghy, a rowing oar rack ... whichever really exist). The user wants novelty: prefer unusual
  catalog items over repeating; a handful of vignettes (the eel smoker with its barrel and stool; the net rack beside the hut; the
  jetty with a crate, a lantern and the rowing boat; a green with the pump and a bench; a heron shrine at the road's end;
  the sunken boat in the reeds) beat uniform scatter. Props at least 2 m from the coil road centre line, 2 m from houses, never on
  water (isWater or the loch superellipse), never inside the boat-dealer or home-10 slots, only on the shore side of the jetty line.
  Deterministic: no Math.random, fixed numbers or a hash.
- src/lochMoss/build.ts: `export function buildGlen(scene: THREE.Scene, boxes: Box[]): void` building `glenPlacements()` with
  buildStaticCells from ../cull (name 'loch-glen-props'), putting each placement's y on heightAt (except the jetty and anything on
  the water: jetty deck at the shore height), and pushing colliders for every house and solid prop with propColliders (src/solidProps.ts)
  the way buildMoundDressing does. Add a sign `hamlet-sign` text if the existing code supports text plates (see how other hamlet signs
  are named in src/living or src/settlements); the village's name comes from docs/lore (issue R decides it; use the constant
  GLEN_VILLAGE_NAME = 'Eelwick' from layout.ts and replace it if R's lore entry says otherwise when you finish).
- Do NOT edit world.ts or app.ts (the lead wires buildGlen and installGlenLife). Do not edit region polygons or priorities.

## Contract
Exports used by others: `GLEN_HOUSES`, `glenPlacements`, `GLEN_VILLAGE_NAME` (layout.ts), `buildGlen` (build.ts). The glen slot rect
is x -875..-735, z -560..-438; new content stays inside it except the coil road itself.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/sites.test.ts src/levels.test.ts src/country/camps.test.ts` passes
- `npx tsc --noEmit -p .` (from games/gnome-theft-auto) shows no error in your files
- A throwaway node/vitest check you run (do not leave it behind) shows: no prefab id used more than 3 times; the road's first vertex equals
  loch-spur's last vertex; no road vertex within 20 m of the loch's superellipse.
- Report the counts per prefab id.

## Out of scope
world.ts, app.ts, residents.ts, life.ts, events, docs/lore, packages/prefabs, tests (issue T writes tests), layout.golden.json (the lead).
~~~~

## Issue R: lore, residents, events (Sonnet)

~~~~text
Epic: 1
Depends on: none

## Goal
The glen's village has a name, five named residents with stories, all recorded in docs/lore, living gnomes standing by their doors,
and two scripted events that only happen inside the glen.

## Read first
- AGENTS.md "Lore" rule; docs/lore/canon.md; docs/lore/entries/apocrypha/loch-moss.md, watering-can-steamer.md, driftwood-castaway.md,
  driftwoods-boat-yard.md, mossbank-boathouse.md, dunnock-pell.md, brother-bulrush.md, tessie.md, old-mossjaw.md, stone heron mentions;
  `npm run lore -- find loch|moss|glen|eel|ferry|heron|goose|net` from the repo root; docs/lore/rulings.md (format of a ruling).
- docs/roadmaps/gta-world-fill/wave3/w3-3/README.md: contract (house table, file ownership, geometry).
- games/gnome-theft-auto/src/country/trellisLife.ts: how a small cast of named gnomes is built (makeGnome, speakAt, voiceFor, makeBubbleSprite,
  gnomeState, prompt/interact parts, Blip); follow it for src/lochMoss/life.ts.
- games/gnome-theft-auto/src/events/catalog/life-c.ts (the `make` helper, Spec shape, `goose-chase`, `shore-angler`), src/events/catalog/life.ts, src/events/types.ts, src/events/catalog.test.ts.

## Change
1. Lore (docs/lore/entries/apocrypha/, front matter as the neighbours): one entry for the village (name it; suggested "Eelwick", but check it is free),
   one per resident r1..r5 (new names, not reused anywhere in docs/lore: check with the find command), and optionally one for the Coil
   road. Residents: r1 (h1 stilt cottage) a retired stoker of the Watering-Can Steamer; r2 (h2 thatched cottage) keeps the eel smoker and
   is at war with a goose; r3 (h3 gnome cottage) mends nets and knits for Driftwood's dinghies; r4 (h4 bothy) is certain the stone heron
   in the reeds is "resting" (the pond-liner / Tall One truth stays a hint, never said); r5 (h5 fishing hut by the jetty) a fisherman whose
   line is always tangled and who has strong opinions about Old Mossjaw. The village signed the HOA dredger petition against the drainage plan;
   it holds a small mid-summer "Reed-Cutting". Follow motifs (wattle, reed beds, stilt cottages, slate and moss roofs). Mark them
   `status: canon`, `games: [gnome-theft-auto]`, link `related:` to existing entries, add the village to docs/lore/entries/apocrypha/loch-moss.md ("In the games"), and
   add a ruling to docs/lore/rulings.md if you decide anything the canon did not. `npm run lore` (repo root) must pass.
2. src/lochMoss/residents.ts: `export interface GlenResident { id: 'r1'|...|'r5'; name: string; role: string; look: Partial<GnomeLook>; lines: readonly string[] }`
   and `export const GLEN_RESIDENTS: readonly GlenResident[]` (5, names matching the lore exactly, 3 lines each, dry gnome-voice humour, one line per resident that
   hints at their story; no Tall One explanations).
3. src/lochMoss/life.ts: `installGlenLife(deps: JobsDeps)` (type per README) that spawns each resident at their house's `door` (from `GLEN_HOUSES` in ./layout,
   found by `h.resident === r.id`; the array is empty until issue L lands, so build lazily at first update when it is non-empty), idles/faces the road, speaks one
   line when the player comes within ~6 m (cooldown 20 s), sleeps beyond 200 m like trellisLife, and puts no blips on the map. Pure data lives in residents.ts.
4. src/events/catalog/life-glen.ts: `export const LIFE_GLEN: readonly EventDef[]` with two NEW glen-only events built the same way as life-c.ts (export `make`/`Spec`
   from life-c.ts if needed; that is a small edit you own): `glen-tangled-line` (the fisherman's line wraps round him and a heron; player stands by to help, tip and joke) and
   `glen-goose-gate` (the goose holds the smoker's gate; a stand-off that ends when the player stands still). Both: `when: (c) => inGlen(c.px, c.pz, 40)` (import inGlen from ../../lochMoss/glen),
   category 'scene', weight 1.5, distinct lines naming the lore residents' own dialect, a reward like the siblings. Edit life.ts to spread LIFE_GLEN in.
   Then in life-c.ts remove `|| c.biome === 'loch'` from `goose-chase` and `shore-angler` (their farmland/coast branches stay), so Loch Moss's events are the glen's.
5. Update src/events/catalog.test.ts only if it enumerates events by count and breaks.

## Done when
- `npm run lore` (repo root) passes
- `cd games/gnome-theft-auto && npx vitest run src/events` passes, and `npx tsc --noEmit -p .` shows no error in your files
- Report the village name, the five resident names with one-line descriptions, and the two event ids.

## Out of scope
layout.ts, build.ts, world.ts, app.ts, packages/prefabs, the level JSON, sites.ts.
~~~~
