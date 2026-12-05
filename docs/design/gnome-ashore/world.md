# Gnome Ashore: world

## Where it is

**Sandpot**: a sandbar island in the Yard's Sea (lore `gnaft-sea`), out of sight of Island Links. At gnome height it is a
Tall One's terracotta flowerpot, lost overboard or blown off a wall, lying on its side half buried in sand, with a heap of
garden rocks behind it and a rusted Tall-One spade standing in the rocks. The player recognises a pot, a rockery and a
spade; the gnomes call them Potshade and Gullcrown.

One `LevelDoc` (`@lawn/level`): `src/data/sandpot.level.json`, bounds 280 x 200 m, a registered `base` generator
`sandpot-island` (island falloff plus low noise), then `stamps` for the dune, the Gut and the rock heap, `paths` of kind
`water` for the Gut, `props` for static prefabs, `markers` for every snap spot, node field and spawn. Axes: +x east, +z
south, y up; mean sea level y = 0; the tide moves the water plane between -0.9 and +0.9.

```
            N
   +-------------------------------------------+
   |                 sea                       |
   |        .-'''-.            /\  Gullcrown   |
   |       / Pot   \  dune    /  \ (spade, 32m)|
   |      | shade  >--path---/ CS \  gulls N   |
   |       \ thicket          \____/           |
   |        '-.,  Gut ~~~~~~~~~~~~~            |
   |   ~~~~~~~~~~~~~~                          |
   |   Shellbank beach   wreck      rocks/pools|
   |   ________________________________________|
   |                 sea                       |
   +-------------------------------------------+   CS = Cliff Step (rope ladder)
```

Walking times at 1.5 m/s: wreck to Potshade's mouth about 110 m (75 s); Potshade to the Cliff Step about 90 m; the
Cliff Step to the Crown about 40 m of scree. End to end about 3.5 minutes, a quarter of a day.

---

## 1. Shellbank (the wreck beach)

**Purpose:** the start and the tutorial; the island's renewable shore. Everything that drifts in lands here, and the tide
decides when you can have it.

**Layout** (x -90..+70, z +45..+95):
- A 160 m crescent of sand, rising from the waterline to a 2 m dune lip on its north side. The high-tide line is a
  visible band of dark sand and kelp (`LAYER.tint` paint, no flat mesh).
- **The wreck** at (-20, 70): a Tall One's toy sailboat (8 m long at gnome scale) on its side, mast snapped, sail torn into
  a lean shelter. Three crates in the hull. The stern's painted name is half washed off: "...GOLD".
- **The east rocks** (x 40..70): a low reef of rounded stones, with 4 tide pools that are only reachable below mid tide.
  A narrow rock path to the two outer pools, held by the Lid Crab.
- **The Gut** (z 35..47): a tidal channel, 12 m wide, its bed at -0.4 m, between Shellbank and the main island. Low tide:
  dry sand. Mid tide: a 0.4 m wade. High tide: 1.3 m, a cold swim.
- Two `shelter` spots in the lee of the dune (for a first lean-to) and one `camp` spot by the wreck.
- Spawn: on the sand beside the wreck, face down, getting up (a short procedural "get up" pose, walk-and-animation.md).

**Resources:** loose driftwood, driftwood planks, shells and sharp shells, kelp, flotsam (restocked each high tide);
limpets, shrimp and shore crabs at low tide; 4 loose stones on the east rocks (no respawn: Gullcrown has more).

**Wreck crates (one time):** Tin Pail, Strike-tin (3 lights), wreck nail x3, rag x2, cord x2, glass shard, and a message
bottle whose note is too washed out to read (a loose thread; examine text only).

**Hazards:** the tide (the dropped bundle and anything left below the tide line goes with it; the Gut floods), sun at
midday (Water drain), shore crabs at low tide (pinch 6 if you stand next to one for 1 s; they want you away from their
burrow and back off from fire), the high-tide swim (Soaked, cold).

**Named:** the **Lid Crab**, a big shore crab on the rock path with a bottle-cap lid held up as a shield. It wants a
shinier lid. Give it the glass shard or a wreck nail (Interact while holding it) and it shuffles aside for good, opening
the outer pools (twice the shrimp). Otherwise it pinches anyone who tries the path.

**The one thing you do here:** salvage the wreck and make your first fire and lean-to before the first night.

Tutorial beats (one-line prompts, each shown once): gather 4 driftwood -> open the crates -> make cord -> Shell Scraper ->
campfire with the Strike-tin -> eat a cooked shrimp -> lean-to -> sleep. Prompts never block play.

---

## 2. Potshade (the flowerpot)

**Purpose:** the base. Shade, a roof, the only fresh water, and the island's one other gnome.

**Layout** (centre -30, -20):
- **The pot:** a terracotta flowerpot lying on its side, mouth facing south-east toward the Gut. Mouth 24 m across,
  26 m deep. The floor inside is packed compost and sand, rising 1 m toward the back. The base of the pot is now its
  back wall, and its 3 m drainage hole, 8 m up, lets in one shaft of light and every drop of rain that hits the pot.
- **The Drip Pool** under the hole: a fresh-water basin in a cracked saucer shard. Never empties.
- **The Compost Thicket** in front of the mouth (40 x 30 m): the pot's spilled compost has grown ferns, brambles, grass
  tufts and one island pine (resin). Twigs fall here.
- **Orache's Bottle** at the back, beside the pool: a big glass bottle on its side with the cork pulled, a door of a rag
  on a stick, Orache's tally marks scratched on the glass.
- **Snap spots inside the pot:** 2 `bed`, 6 `camp` (fire ring, workbench, drying rack, rain catch under the hole,
  basket x2). The fire ring spot is under the mouth's lip, so smoke has a way out.
- From the mouth, the **Dune Path** runs north-east toward Gullcrown, and the Spade is always in view.

**Resources:** Drip Pool water, fern, grass tufts (fibre), blackberries, fallen twigs, resin from the pine, dew at dawn.

**Hazards:** brambles (2 thorn damage per gather without the Scraper); **ants** at night: a column of ants comes for food
left on the ground or in a fire ring (not in a basket) and carries one food item away per visit. They want the food, not
the gnome; a lit fire 3 m from the food keeps them off. No damage.

**Named:** **Orache Corkwell**, an old, hatless gnome who washed up so long ago that his tally marks go twice round the
bottle. Dry, kind, unhurried, and not leaving. He:
- gives the Pyre idea and marks Gullcrown on the Chart once the player has slept one night (the goal's step 1);
- tells tonight's sky after 15:00 ("Clear tonight. Bring a coat you haven't got.");
- names any item the player holds out to him (one line each, from the prefab's `examine`);
- will not say why he has no hat, or why he never lit the pyre himself (loose threads: write hints, never answers).

**The one thing you do here:** set up camp: workbench, fire ring, bedroll, rain catch, and baskets in the shade.

---

## 3. Gullcrown (the summit)

**Purpose:** the goal and the hard place. Stone, flint and feathers are here, and the only spot the Sea can see.

**Layout** (centre 60, -50):
- A heap of garden rocks 32 m high: a Tall One's rockery at gnome scale. The **Spade** stands in the top, blade buried,
  its D-handle 18 m above the summit: the island's landmark, visible from every place.
- **The Dune Path** climbs from Potshade (slope at most 0.5) to the **Cliff Step** at 14 m: a 6 m sheer rock face. The
  `ladder` spot is at its foot; without the Rope Ladder there is no way up (the sides are steeper than 0.85).
- **The Scree** above the step: 40 m of loose stone at slope 0.6-0.8. Walkable but slow; sprinting on it slides the
  gnome back 1-2 m and can drop it off the side (fall damage). The gait matters here (walk-and-animation.md).
- **The Crown:** a 25 m plateau at the top, around the spade's shaft. One `pyre` spot on the seaward (north) edge, one
  `windbreak` spot beside it. Loose stone and flint nodules on its south slope.
- **The gull colony** on the north ledge below the Crown: 6 nests. Feathers lie around the ledge, outside the nests.

**Resources:** loose stone, flint (Hatchet), gull feathers, grass tufts at the foot.

**Hazards:**
- **Wind:** always Warmth -15 here; gusts every 10-20 s push the gnome 0.5 m and cut a fire's heat.
- **Gulls** defend their nests (they want the eggs left alone): inside 8 m of a nest a gull calls a warning; inside 5 m
  it dives (Soundness 4, a small push). A spear jab or a raised torch shoos it for 10 s. There are no eggs to take.
- **Falls** off the Cliff Step, the scree edge and the Crown's north lip (fall damage per mechanics.md).
- **Night cold:** night 35 plus wind -15: the climax happens near zero Warmth unless the pyre or a fire is lit.

**The one thing you do here:** build the Signal Pyre and keep it burning on a clear night until it is answered.

**The answer:** with the Signal bar full, a lamp blinks three times far out to the north-west and a thin horn carries
across the water: the castaway from Gnaft, drifting past on his raft (the same castaway Gnome Golf shows; he stays
unnamed). The dawn card follows. He is not shown in the slice.

---

## Later world (outline only)

The slice is Act 1, **Sandpot**. Each later act adds one new place cluster, one new pressure and one vessel step, and ends
closer to home: **the Yard**, reached at Club Gnome's dock where Gnaft's raft ties up (lore `club-gnome`).

| Act | Region | New pressure | Vessel step | Connects to the slice by |
|---|---|---|---|---|
| 1 | **Sandpot** (this slice) | tide, cold nights | none | |
| 2 | **The Kelp Shallows**: reefs round a sunk Tall-One wheelbarrow, kelp forests, a drowned seed-tray village | salt (a fourth meter, or seawater gets worse), swimming between islets | a towed **raft** from the castaway's line, then your own | the castaway answers the pyre and comes back with a tow rope |
| 3 | **Bottle Reach**: a chain of washed-up bottles and a lighthouse made from a Tall-One torch stood on end | storms, a night crossing by the lighthouse | an **outrigger** with a sail made from the wreck's torn sail | the wreck's half name "...GOLD" is painted on a lighthouse crate |
| 4 | **The Mower's Water**: open sea where Gnome Golf's sea mower hunts | the sea mower (core fact 4): quiet sailing, hiding in kelp | the sail rigged for speed | Orache's tally marks: he counted its passes |
| 5 | **The far shore**: Island Links' beach, then Club Gnome's dock | none: a homecoming | | the slice's lamp was the castaway's; the dock is where his raft ties up |

**Endgame goal:** sail into Club Gnome's dock and walk up into the town square. Optional: bring Orache (he refuses until
the player finds his hat in Act 3; whether he comes stays the player's choice). Gnaft's islands (Scrapyard Isle, Mower
Graveyard, Fuel Depot Key) are seen on the horizon from Act 2 onwards, never visited: they are Gnaft's.

**Loose threads to keep loose:** how the player's gnome came to be on the toy boat; who wrote the message in the bottle;
why Orache has no hat; who stacked the first pyre stones on the Crown long ago.
