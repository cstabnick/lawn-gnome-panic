# GTA world-fill audit (read-only, branch feat/gta-npc-rig-procedural-anim)

Request: fill the outer world with novel places and stories, roads that spiral out, small neighbourhoods, fewer repeats,
soft region borders. Everything below is from `games/gnome-theft-auto/src` unless a path says otherwise. Counts of
scatter are the loop counts in `biomes.ts` (attempts; a few fail to find a free spot), so read them as upper bounds.
"Dead space" is my own grid test (30 m step, inside each region polygon): the share of ground more than 150 m / 250 m
from any highway, trail, slot, setpiece, landmark, giver marker or named hamlet. South Shore includes the sea.

## 1. Regions: what is there

World: 3600 x 3600 m (`data/world.layout.json` worldHalf 1800), 13 region polygons in `data/levels/*.level.json`,
resolved by `regionAt` (`levels.ts:345`) in `REGION_PRIORITY` order (`levels.ts:274`; first polygon wins on an edge).
Two layers of content exist. (a) Generic scatter in `biomes.ts` (trees, rocks, a few villages). (b) Bespoke modules per place
(`country/`, `coast/`, `campus/`, `pardonlin/`, `living/`, `winter/`, `golf/`, `mountainRoutes/`, `dirtCountry/`, `capwood/`).
The level documents themselves hold almost no hand-placed props: only Dust Flats (51), Mossy Wood (45), Cloverfield (18),
Frostbite Fells (7). All eight other region documents have `props: []`.

| Region (id) | Biome / theme | Size km2 | Dead space >150 / >250 m | Placed there |
|---|---|---|---|---|
| Turfton (turfton) | city, civic gardens | 0.20 | 0 / 0 | Whole city. Out of scope. |
| Dust Flats (dust-flats) | desert, adobe, cactus | 0.75 | 21% / 3% | Fort Sandpit, Desert Airfield, Pebblewick (street/pebblewick-main, 10 walk points), 2 dew stations, speedway, trails dust-mesa, dust-canyon, speedway. 3 adobe-hut villages + 240 cacti + 17 rocks + 8 mesas in scatter. Slots: skyway-under, home-06, home-12, gnomazon-fc. |
| Mossy Wood (mossy-wood) | forest, mud | 0.50 | 15% / 0% | 5 setpieces (compost-heap, unmowed-ring, chapel-van, tall-house-porch, knot-hole), ravine river, log-cabin villages. 870 trees, 55 logs/stumps/rocks, 110 ferns/bushes, 6 mushroom lamps. Slots: construction-1, home-05, home-11, bin-depot, fire-station. Capwood run (capwood/) uses the forest. No trails. |
| Frostbite Fells (frostbite-fells) | tundra, snow | 0.65 | 47% / 24% | 3 setpieces (birdbath-basin, kiln-shrine, ley-ramp), Theo's camp, ring-nw road, river-upper. 650 snow-pines, 85 ice-rocks, 18 snowmen, 3 snow-lodge villages, 3 frozen ponds. Level doc props: 7. Slots: rally-route, home-08. |
| Cloverfield Farms (cloverfield-farms) | farmland | 0.60 | 46% / 15% | 7 setpieces (granny-farm, biscuits-nap, drainage-canal, brenda-throne, driftwood-raft, 2 dew stations), canal, farm river, Puddle Sea water body, 3 farmyards, 6 fenced fields, outer farm (barn, silo, 2 haystacks, scarecrow, combine). 80 trees, 20 hay bales. Slots: car-dealer, farm-plot, construction-2, home-07, home-09. |
| Loch Moss (loch-moss) | loch, moss | 0.27 | 27% / 4% | Water body + island landform, `loch-spur` road to the dock, boat-dealer and home-10 slots. Generator is "empty for now" (`levels.ts:143`). Zero scatter, zero props, zero setpieces. Dock, Tessie's nest, open water exist as stages only (environments.md 1703-1783). |
| Tallgrass Commons (tallgrass-commons) | parkland, meadow | 0.27 | 33% / 11% | `commons-spur` road, `trail/commons-hive` (ends at one hive stage), Hive Hill landform (landforms/tallgrassCommons.ts), critters (critters/commons.ts). Zero scatter, zero slots, zero markers (document has `markers: {}`). Grass height is a shader/critter idea, not geometry. |
| Snowcap Rise (north-highlands) | highland, meadow ground | 2.36 | 52% / 30% | Slots: ski-hill, woolly-sock-lodge, ice-lake, toadstool-forest, wind-farm, snowcap-high-tarn. Mountain routes (hatbrim, spine, brim gap, `mountainRoutes/`), trails pinwheel-track, high-tarn-path, roads north-band, north-band-east, unmown-road. Hamlet Mittenholt (550,-1375), High Tarn (1000,-1600). Scatter: 352 pines, 88 rocks, 26 cairns. Band houses: snow-cottage, log-cabin. NE corner (1770,-1800) is 738 m from anything. |
| Saltbucket Shore (south-shore) | coast, sand | 3.07 (about 1/3 sea) | 72% / 58% | Slots ocean, beach, boardwalk, ferris-wheel, pirate-ship; `coast/` (boardwalk, pier, promenade, stalls, dunes, pirate ship, life). Hamlet Dunelow (-560,965). Roads south-band, south-band-east, coast-spur, harbour-road, `saltcut`. Scatter: 126 palms, 54 rocks, 72 round bushes. Band houses: gnome-cottage, stilt-cottage. SE corner (1770,1770): 1153 m from anything. |
| Rootwell (east-campus) | campus, mown grass | 1.70 | 51% / 29% | Slots dirt-track, campus, observatory-mound, runway-2, aircraft-dealer, construction-3, rootwell-field-station. `campus/` (quad, buildings, observatory, car park, east edge, wind farm), roundabout/anthill-ring, `trail/anthill-road` (402 points: a spiral up the mound), runway-spur. Scatter: 294 broadleaf + 105 round bush. No band houses (theme `houses: []`). Rootwell field station (E31 "deferred to a later pass") and runway-2 have no consumers in code (grep of sites). |
| Trellisdown (west-estates) | estate, lawn | 0.86 | 12% / 0% | `country/` (vineyard, manor + interior, estates, cult camp, mole entrance, croft), Hedgeworth golf yard (`golf/`), roundabout/trellis-cross, vineyard-lane, wicket-north-approach; hamlet Espalier End (-1080,-420). Scatter: 140 broadleaf, 30 topiary, 40 bushes. |
| Pardonlin (pardonlin) | continental, parterres | 0.84 | 4% / 0% | The dense one: 23 streets, 3 bridges, 2 roundabouts, 8 named trail alleys, the Thymes river, basin, 9 slots, districts (`pardonlin/districts/`), town life, sounds, radio. Scatter only 270 (trees, box balls, topiary, flower beds), kept to quays and south. |
| the Unmown (the-unmown) | preserve, meadow | 0.88 | 23% / 2% | Ranger station, Reedmere marsh with boardwalk, 3 hides, Oldroot Wood, Long Meadow, checklist (`living/`, `birding/`). `unmown-lane`, `trail/unmown-loop` (10 pts), `trail/reedmere-boardwalk`. Scatter about 1,500 items (see 5). |

Hamlets (`living/config.ts:40`): Espalier End, Mittenholt, Dunelow, plus the High Tarn. Roadside furniture
(`living/roadside.ts`, 10 band roads, MAX_STOPS 60, MAX_PIECES 400). Settlements (`settlements.ts`): 140 houses max world-wide
(`MAX_HOUSES`), band pass 70 (`BAND_SETTLEMENTS`, minEdge 905, only west-estates, north-highlands, south-shore), main pass
`MAP_EDGE` 860 so the 900-1800 ring depends on the band pass. House prefab variety for the whole world: about 10 ids
(adobe-house, adobe-hut, log-cabin, gnome-cottage, snow-cottage, thatched-cottage, stilt-cottage, snow-lodge, toadstool-cottage
(theme only, Commons has no roads for it), thatched). Regions with `houses: []` get none: Rootwell, Pardonlin, Unmown.

Slots with no builder found in code (`sites.ts` ids; grep of non-test sources): `rootwell-field-station`, `runway-2`,
and `woolly-sock-lodge` appears only in winter hill code and `homes/data.ts` (check before treating as filled). Every
other SITE_ID has at least one consumer. So the registry is mostly filled; the gap is the land between slots, not the slots.

## 2. Ratings (1 = fine, 5 = worst)

Emptiness = long stretches of nothing. Repetition = same prefab/house/scatter. Story gap = no residents, hooks or reason to visit.

| Region | Empty | Repeat | Story gap | Evidence |
|---|---|---|---|---|
| Loch Moss | 5 | 2 | 3 | 0 props, 0 scatter, 0 trees on 0.27 km2 (`loch-moss.level.json` props 0, `GENERATORS` v1 "empty"). Story only at the dock (Tessie, Driftwood). 302 m from nothing at (-360,-660). |
| Tallgrass Commons | 5 | 2 | 4 | 0 markers, 0 slots, 0 scatter. 1 trail to 1 hive. 4 hives per lore but no geometry besides the Hive Hill landform. Quests touch it only via `W13` molehills (world-changes.md:44) and m29 (golf balls). |
| South Shore | 4 | 3 | 2 | 58% of a 3 km2 band is >250 m from content. Only 3 scatter ids (palm, rock, bush). Saltbucket and Dunelow are rich; east of x 1000 and west of x -1000 nothing. |
| North Highlands | 4 | 4 | 2 | 2.36 km2, 30% >250 m. 4 scatter ids (cone-pine, snow-pine, rock, cairn). Hamlet + tarn + ski hill are islands on a 3 km road. East of the tarn to x 1800: nothing. |
| Frostbite Fells | 4 | 4 | 2 | 7 hand props; 650 snow-pines is 42% of all its objects; (510,-840) is 428 m from anything. 3 identical snow-lodge villages. |
| Cloverfield Farms | 4 | 3 | 2 | 46% >150 m. Farm cluster of 6 prefabs reused for the outer farm (`biomes.ts:1303`). Strong setpieces (Granny, Brenda, Biscuit) all hug the inner 600. East of x 400 plus z 600 is open field. |
| Rootwell | 3 | 4 | 3 | 294 identical broadleaf trees. Campus core is dense; south and east edges are 672 m from anything. Field station and runway-2 slots unbuilt. |
| Dust Flats | 3 | 3 | 2 | 240 cactus (2 ids), 8 mesas; SE (630,630) 307 m from anything. Pebblewick, Fort, Airfield are strong but cluster west of x 600. |
| The Unmown | 2 | 4 | 2 | Dense and storied, but 3 plant ids x 250 each; trees are a single prefab; no variety in the marsh/wood/meadow split from scatter. |
| Mossy Wood | 2 | 3 | 2 | 5 setpieces are good; trees 60% one prefab; no side trails at all. |
| Trellisdown | 2 | 3 | 2 | Rich plots (vineyard, manor, cult camp), but a single-prefab tree field between them and only 5 lots of houses. |
| Pardonlin | 1 | 2 | 1 | Reference quality: roads, alleys, districts, residents. Use it as the template. |

## 3. Roads and where they go

Highways in `world.layout.json` (63 ids incl. 27 Pardonlin streets). Interesting destination: east (fort-gate, airfield-spur,
speedway trail), west (Wickets, vineyard-lane, roundabouts), harbour-road, unmown-lane, north-band-east (to Mittenholt and
the tarn), brim-gap-road/hatband/spine-cut (mountain routes), `trail/anthill-road` (a real spiral, 402 points, the only one).
Roads that go nowhere interesting:
- `loch-spur` and `commons-spur` (4 points each) end at a dock and a hive. Nothing beyond; no loop.
- `south-outer`, `north-outer`, `west-outer`, `east-outer` (4 points, ring-ne/nw/sw/se) are plain crossings of regions with no stop on them.
- `north-band` west of x -200 to (-950,-950) and `south-band-east` east of x 800 run 1 km through empty land (roadside furniture only).
- Mossy Wood, Frostbite Fells, Cloverfield have no off-road trails at all in their documents (`trail/` ids: only Dust Flats 3, Highlands 3, Rootwell 1, Unmown 2, Pardonlin 8, Commons 1).

Where each requested form fits (theme and reason):
| Form | Best regions | Why it fits |
|---|---|---|
| Spiral road | Loch Moss (glen road that coils up the north wall to a moor), Cloverfield (a crop-circle lane spiralling to a Tall One's lost sundial in the east field), North Highlands (a switchback spiral up a wind-bent hill, "the Corkscrew"), Frostbite Fells (a snowplough cul-de-sac that winds around a giant frozen birdbath) | Anthill road already shows the idea. Loch Moss has steep glen walls (`landforms/lochMoss.ts`); Cloverfield has a mowed-spiral joke (Tall One mowing pattern). |
| Cul-de-sac estate | Trellisdown south, Rootwell east, Dust Flats east ("Mirage Close": half-built lots, finished sign) | Fits HOA satire: houses all the same, one inhabited. West Estates has 12% dead space but only one road shape. |
| Village green | Tallgrass Commons (the Commons *is* a green: bee skeps, bandstand, hurdles), Cloverfield east (maypole of a scarecrow), Loch Moss south shore | Lore says "bee skeps, toadstool cottages, wattle hurdles"; no geometry yet. Bandstand-green.md exists in lore. |
| Ruin | Dust Flats SE (the half-buried chrome Old Combine named in lore), Frostbite Fells (an iced-over Tall One shed), North Highlands NE (a collapsed windmill), Loch Moss (the stone heron and the pond-liner rim) | "The truth" notes in lore hint at Tall One leftovers: buckets, spades, heron, spigot. |
| Camp | Frostbite NE (smugglers), Mossy Wood (Fescue exiles), Loch Moss (a dredger crew camp), Saltbucket east (Driftwood's spar) | Existing factions: smugglers, Fescue, HOA dredger, Driftwood. |
| Shrine | Highlands (wayside cairn shrines on the spine), Loch Moss (heron shrine), Tallgrass (hive shrine), Cloverfield (scarecrow chapel) | Kiln-resin shrine in the Fells proves the pattern; roadside.ts already has `shrine` kind. |

## 4. Blends: where borders are hard

What softens today: relief fades over `TERRAIN.reliefBorderFade` 50 m (`config.ts:218`, `landforms/index.ts:95`); theme motifs
mingle over `borderBlend` 45 m (`regionThemes.ts:73`) with chance rising to 50% on the line; atmosphere profile (sky, fog, motes)
is damped per frame (`atmosphere.ts:742`); the ground shader wobbles paint borders (`GROUND_BLEND` warp 3.2 m, `paintRules/types.ts:24`);
paint rules `paintRules/east.ts`, `north.ts`, `west.ts`, `coast.ts` round four specific seams.

What stays hard:
1. **Scatter is a polygon test.** `findSpot` requires `biomeAt(p) === biome` (`biomes.ts:~270`). Every generator places its own set of prefabs up to the line and stops: no density fade, no shared transition species. Neighbouring regions have different densities by up to 7x: Frostbite snow-pines about 1000 per km2 vs Highlands about 150 per km2 (352 over 2.36 km2); Unmown about 1500 items over 0.88 km2 vs Highlands at z -1400 and x -200; Mossy Wood 870 trees vs Loch Moss 0.
2. **Ground texture flips by region polygon.** `buildGroundPaintTexture` (`terrainMesh.ts:156`) takes the base layer from `regionAt` per cell, so there is no gradient wider than the 3-5 m shader wobble outside the four paint-rule seams. `GROUND_KIND` (`terrainMesh.ts:141`): highland, parkland, preserve all share 'meadow'; campus, estate, continental share 'grass'; so Highlands to Unmown and Rootwell to Trellisdown to Pardonlin have no ground change to hide.
3. **Internal seam at the old 600 m square in the four old regions.** Version 2 generators keep the old content inside |x|,|z| <= 600 and run a lighter pass outside (`biomes.ts:1224`, `outerOk` rejects <= 606): Mossy Wood 650 trees inside vs 220 outside, Fells 450 vs 200, Cloverfield villages inside (3 farmyards, 6 fields) vs 1 outer farm, Dust Flats 150 cacti vs 90. That is a visible density step on a square line inside each old region.
4. **Settlements** stop on a Chebyshev ring: main pass `MAP_EDGE` 860, band pass `minEdge` 905 (`settlements.ts:45`, `:196`). A 45 m hole in houses at 860-905.
5. **Polygon edges are straight.** Most borders are axis-aligned or diagonals (`data.border`); `regionAt` only decides priority, no noise warp. Only `paintRules/east.ts` wanders the Dust Flats / Rootwell edge.
6. **Fog and sky** are damped, but fog is the same near and far for every biome apart from per-profile multipliers; crossing from Loch Moss to Highlands changes nothing visible.

Worst pairs (my ranking):
1. **Mossy Wood | Loch Moss** (x -600..-300, z -300 and -600..-900, the whole L edge): 870 trees to 0, forest ground to moss.
2. **Cloverfield / Mossy Wood | Tallgrass Commons** (x -300 and z 300, 600 edges): barns and fenced fields and dense trees stop at a line, the Commons beyond is bare grass.
3. **Frostbite Fells | North Highlands** (z -900) and **the Unmown | North Highlands** (z -1400, x -200): 1000 snow-pines to 150, snow ground to meadow, then 1500 items to 150 on the Unmown line.
4. Runners-up: Dust Flats | Rootwell (x 900; paint rule helps), Cloverfield | Saltbucket (z 900: farm to sand, 46% dead space each side), Trellisdown | Pardonlin (x -1400; the fence is deliberate, so leave).

## 5. Repeats: most-used ids (outer regions, from `biomes.ts` loop counts, plus hand-placed docs)

| # | Prefab id | About | Where |
|---|---|---|---|
| 1 | broadleaf-tree | 1,700 | Mossy 390+132, Farm 80, Rootwell 294, Trellisdown 140, Pardonlin 120, Unmown 300 clumped + 250 |
| 2 | snow-pine | 790 | Fells 450+200, Highlands 141 |
| 3 | cone-pine | 590 | Mossy 195+66, Highlands 211, Unmown 120 |
| 4 | round-bush | 570 | Unmown 300, Rootwell 105, Coast 72, Mossy about 55, Trellisdown 40 |
| 5 | wildflower-patch | 250 | Unmown only |
| 6 | ornamental-grass | 250 | Unmown only |
| 7 | garden-rock | 230 | Highlands 88, Coast 54, Unmown 40, Dust 32, Mossy about 18 (+12 hand-placed) |
| 8 | tall-cactus | 120 | Dust Flats (240 cacti split between two ids) |
| 9 | barrel-cactus | 120 | Dust Flats |
| 10 | fern-clump | 135 | Mossy about 55, Unmown 80 |
| 11 | palm-tree | 126+ | Coast (+ palms in Dust adobe villages) |
| 12 | giant-oak | 87 | Mossy 65, outer 22 |
| 13 | ice-rock | 85 | Fells 60+25 |
| 14 | boxwood-ball | 80 | Pardonlin only (topiary-cone 70 more across Trellisdown, Pardonlin) |
| 15 | fallen-log | 80 | Unmown 60, Mossy about 20 |
Also: sandbag-wall 27 (Dust Flats doc), gta-dew-barrel 18 (Dust, Mossy, Farm docs), snowman 18, stone-cairn 26.
Regions use 2-4 scatter ids each in the bands (Rootwell 2, Trellisdown 3, Coast 3, Highlands 4). House prefabs: about 10 for the whole outer world.
Fix direction: a per-region "flavour set" of 6-10 novel props (below) layered with a small base set, instead of more of the same trees.

## 6. Table

Epic names are suggestions; they follow `docs/roadmaps/gta-world-fill/` (this folder) and should be cut by file ownership.

| Region | Empty | Repeat | Story gap | Proposed additions (theme) | Suggested epic |
|---|---|---|---|---|---|
| Loch Moss | 5 | 2 | 3 | (1) "The Coil": glen road spiralling up the north wall to a moor overlook with a stone-heron shrine (Tall One pond leftovers); (2) Stilthaven, a 6-house stilt hamlet on the east shore with a ferry post and eel smoker (lore: cottages on stilts); (3) the Dredger's Camp: HOA dredger crew caravan, flags, a drained patch with a golf-green stub (the HOA wants the loch); (4) reed-beds, wattle fences, a sunken rowing boat wreck. | WF-1 Loch Moss glen |
| Tallgrass Commons | 5 | 2 | 4 | (1) Hive Green: village green with 4 bee-skep rings, bandstand, toadstool cottages around a grass common; (2) "The Hum": spiral mowed path in giant grass into a clearing with a beekeeper gnome and honey stall; (3) wattle-hurdle sheep pen with snails; (4) molehill field (W13) with Burrowfolk kiosk. | WF-2 Commons village green |
| South Shore | 4 | 3 | 2 | (1) Sandcastle Estates cul-de-sac (bucket-and-spade bungalows, finished sign) east, (2) shipwreck beach and lighthouse stub west, (3) lagoon fishing shacks on the Saltcut, (4) shell-picker camp with Driftwood's spar. Theme: dunes, marram, weathered pickets. | WF-5 Shore edges |
| North Highlands | 4 | 4 | 2 | (1) "The Corkscrew" spiral road up a bare hill, (2) shepherd bothy and snail-sheepdog trial field NE, (3) ruined Tall One windmill, (4) cairn shrines along the north-band-east (wind-bent pines, drystone walls). Replace one of 352 cone/snow pine calls with varied tree kit. | WF-4 Highland edges |
| Frostbite Fells | 4 | 4 | 2 | (1) Smugglers' camp in the NE (428 m dead point), (2) Plough Loop: snowplough cul-de-sac winding round a giant frozen birdbath with a hut, (3) ice-fishing hamlet row on a new lake, (4) frozen Tall One shed ruin. Reduce snow-lodge x3 with three different stone-cottage variants. | WF-4 Highland and Fells edges |
| Cloverfield Farms | 4 | 3 | 2 | (1) "The Furrow": crop-circle spiral lane to a sundial, (2) maypole scarecrow green at the east farm, (3) windmill/mill pond hamlet "Millhurst", (4) a rusted tractor graveyard with a mechanic. | WF-3 Farmland loops |
| Rootwell | 3 | 4 | 3 | (1) Halls Row cul-de-sac of grad-gnome digs (south), (2) build the field-station slot (field station and runway-2), (3) hedge maze and sports fields on the east edge, (4) ivy-covered ruin of Old Rootwell. | WF-6 Campus rim and estates |
| Dust Flats | 3 | 3 | 2 | (1) Mirage Close half-built cul-de-sac (desert lots), (2) the half-buried chrome Old Combine ruin (lore), (3) a roadside oasis motel with a well, (4) a prospector camp in the SE. | WF-7 Desert fill |
| The Unmown | 2 | 4 | 2 | Break the 250/250 wildflower/grass monoculture with 8 new meadow species, a stone-circle shrine, a scarecrow trail, a lost-mower graveyard. | WF-8 Variety pass |
| Mossy Wood | 2 | 3 | 2 | (1) Fescue exile camp with moss-bridges, (2) a forest trail loop with a toadstool ring and a "Demolition Pending" survey camp, (3) woodcutter's yard with a log-slide, (4) 4 more tree/shrub kinds. | WF-8 Variety pass |
| Trellisdown | 2 | 3 | 2 | (1) a cul-de-sac "Even Estates Close" next to the Wicket, (2) rose-garden maze, (3) a stable/croquet lawn, (4) wall-and-gate gatehouse. | WF-6 Campus rim and estates |
| Pardonlin | 1 | 2 | 1 | None needed; add Pardonlin's outer allotments to the south as a blend into Trellisdown. | WF-9 Blend |
| Cross-cutting (borders) | - | - | - | Density fade for scatter at polygon edges, a ground-texture gradient, noisy region borders, merged seam at the old 600 square, prefab variants for repeated houses/trees. | WF-9 Blend |

Priority (suggested): WF-9 Blend (engine; unblocks everything and addresses the border complaint) and WF-1/WF-2 first (the two
fully empty regions), then WF-4, WF-3, WF-5, WF-7, WF-6, WF-8.
