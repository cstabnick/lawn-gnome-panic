# Homeward Gnome: world

## The Far Beds

The Far Beds are the wild end of the Yard, past the Bare Patch fence and away from the town square: beds nobody has
weeded, a lawn nobody has mowed in a long time, and the trickle from a cracked downspout that has cut itself a creek.
A long rain (gnomes call it the Long Wet) washed out the old **Post Path** that once joined the households out here, and
since then the settlements have been cut off from the town and from each other. The Long Post, the Yard's post office's
outward round, sends carriers out on foot to join them up again.

Tone: the quiet corner of a loud Yard. Mowers are a far-off sound from the town side, never on screen in the slice
(the long grass is long because no mower comes here; why is a loose thread). Dry jokes, small kindnesses, rain.

### Map of the slice

One continuous `@lawn/level` document, `far-beds-1.level.json`, 300 x 220 m, so the walk between locations is part of
the journey (no loading screens). Origin at the map centre, +x east, +z south. Three zones in the document's
`data.zones` name the locations for the map, music and receiver lookup.

```
 north
   +--------------------------------------------------------------------------+
   |  Sodbrush's Can            . . the Spill (creek) . .        COBBLE TOP   |
   |   (-75,-70)              .                         .         (95,-70)    |
   |        long wet grass  .      SPILL HEAD             .   /^^ledges^^\     |
   |   mole-hill ridge     .      (water butt) (5,-90)     . /  Cobblestair \   |
   |  ~~ puddle field ~~  .                                ./ the Scree      \  |
   |      THE SOAKS      .   the Ford (0,0)   SPILLFORD  /  foot camp (70,-5) |
   |  sprinkler pits    .    stepping-stone bar  (30,5)  meadow (mud in rain) |
   |  Soaks bank (4 m) .                                                      |
   |  POTHOUSE POST   .  . . . . . . . . . . flows south off the map . . .    |
   |   (-110,70)  Bare Patch fence (west edge)                                |
   +--------------------------------------------------------------------------+
 south
```

Height: the Soaks sit at y 4, the Spill's bed at y 0 to 0.5, the east meadow at y 1.5, Cobble Top at y 16.

## Location 1: Pothouse Post and the Soaks

**Purpose.** Home base and the tutorial. Everything about the loaded walk is taught here on forgiving ground: packing,
balance, wet grass, puddles, a first plank, a first waypost. The player starts and ends the slice here.

**Layout** (about 110 x 100 m, the west third of the map):

- **The Pothouse Post** (-110, 70): an upturned terracotta flower pot 4 m tall with a door cut in its side, a brass
  post-horn sign, a job board, the material ration crate, a bench, and a shelter corner (the first rest point, so the
  player never needs to build one to end day 1). Behind it the Bare Patch fence, with the sound of Foreman Yarrow
  Teacup's crew on the other side.
- **The Soaks** (centre -70, 20): an unmown lawn of long wet grass, ankle to waist high on a gnome, swaying. Three
  hidden **sprinkler pits** (sprinkler heads sunk in the lawn: a 0.4 m hole you only see within 4 m; stepping in is a
  jolt). One live **lawn sprinkler** at (-60, 10) sweeps a 12 m arc on a 40 s timer: inside the spray, wetness rises fast
  and the jet's push is a roll disturbance like a gust. Its timer shows by sound and by the grass ahead darkening.
- **The puddle field** (-85, -10): five puddles 3 to 8 m across, 0.05 to 0.3 m deep, joined by a soft soil strip that
  turns to mud in rain. The straight line to Sodbrush's Can goes through it.
- **The mole-hill ridge** (-55, -40): a line of mole hills, a 1 m high bumpy ridge with a dry, firm top. A longer route
  that stays dry. The mole is scenery: it is digging away from the wet and wants nothing from you.
- **The Soaks bank** (-25, 30 to -25, -40): the lawn ends in a 4 m earth bank down to the Spill, 28-35° (too steep when
  wet). The old **Post Path** zig-zags down it in three switchbacks, broken in three places (washed out).

**Terrain challenge.** Reading the ground in grass: holes you cannot see, puddles of unknown depth, a moving wet zone,
soil that turns to mud when the day's drizzle comes. The choice of the dry long way (ridge) or the wet short way
(puddles) with a seed load that must stay dry.

**Delivery hosted: D1 "Seed for the Shed".** From the Pothouse to Plantain Sodbrush at Sodbrush's Can (-75, -70), a
watering can on its side at the north edge of the Soaks, where she keeps the Far Beds' seed. Cargo: 3 seed sacks
(9 kg, `keepDry`). Par 5 in-game minutes, base pay 10. Tutorial prompts: pack the hod (auto-pack, then try moving a sack
to a hook and feel the lean), lean, brace, the first plank over the ditch by the Pothouse (one plank in the ration), a
waypost on the ridge.

**Infrastructure taught.** Waypost, plank, path segment (repairing the first broken switchback on the bank, on the way
into D2).

**Gnomes.**

| Gnome | Role | Note |
|---|---|---|
| Nettle Haybale | The Yard's postgnome (existing, snigms) | At the Pothouse each morning only: hands over the town's letters. "I carry the letters as far as the Pothouse. Past that, they are yours." |
| Burnet Inkpot (new) | Keeper of the Pothouse Post | The job board, the ration, the shelter. Dry, kind, counts everything |
| Plantain Sodbrush (new) | Seed keeper, Sodbrush's Can | Receiver of D1, giver of D2 |
| Foreman Yarrow Teacup (existing, incregnomtal) | Heard over the fence only | One line on day 1, no model needed |

## Location 2: Spillford on the Spill

**Purpose.** Water. The creek is the first real obstacle: a ford you can wade with a light load, a deep pool you cannot,
banks that are too steep when wet, and a creek that rises when it rains. It teaches bridges and the price of building
with what you carry.

**Layout** (about 90 x 140 m, the middle of the map):

- **The Spill**: a creek 4 to 9 m wide running north to south, fed at **Spill Head** (5, -90) by the overflow of a big
  water butt under a cracked downspout. A waterfall 2 m high at Spill Head, then a run of riffles (shallow, fast) and
  pools (deep, slow).
- **The Ford** (0, 0): the one natural crossing, a gravel bar 7 m wide, 0.1 m deep in dry weather (shallow), 0.28 m in
  rain (wade), and deep in heavy rain once `CREEK_RISE` passes 0.15. Half-sunk stones at the upstream edge make a
  natural partial stepping-stone line with a 1.8 m gap.
- **The Narrows** (5, -45): the creek squeezes between two flat stones 6 m apart over a deep pool: the rope bridge spot
  (and a plank bridge does not reach).
- **The west bank** is the foot of the Soaks bank: a strip of slick mud and roots. **The east bank** is a low earth bank
  (1 to 1.5 m, 25-30°) up to the meadow.
- **Spillford** (30, 5): five gnome households in things the creek washed up: two watering cans, a jam jar on its
  side, a boot, a tin with a door. A drying line, a small kiln (a flower pot with a chimney) where Sorrel fires creek
  clay, a post box on a stake. Lantern light at dusk.
- **The meadow** (30 to 60, -20 to 40): soil and clover between Spillford and the rockery: firm when dry, the worst mud
  on the map in rain.

**Terrain challenge.** Water depth and current against load: a full hod in the wade zone at the ford is a near-certain
fall in rain; the same crossing is easy dry and light. Slick banks. The creek level changes during the delivery (the
day-1 rain starts as D2 begins), so the plan you made at the top of the bank can be wrong at the bottom.

**Delivery hosted.**

- **D2 "Planks for the Ford"** (arrives here). From Sodbrush's Can to Sorrel Dipjug at Spillford: 4 planks (8 kg) and a
  letter. Par 7 min, base pay 15. The dilemma: Sorrel wants the planks for a footbridge at the ford, but the planks are
  also what you could build with on the way. Use two to repair the bank path and you deliver two ("Many thanks"; Sorrel:
  "Half a bridge is still more than we had."). Wade the rising ford with all four and risk the spill. If the player
  delivers all four, Spillford builds a plank bridge at the ford next morning (a pre-authored piece appears, built by
  Spillford: the first time the player sees the world change because of them).
- **D3 "Clay for the Hill"** (departs here). From Sorrel to Comfrey Flintpail at the Cobblestair foot camp: 4 clay jars
  of fired creek-clay tiles (8 kg, `fragile`), for Comfrey's lookout roof. Par 8 min, base pay 20. Route: across the
  meadow (mud if it has rained) to the foot camp, about 60 m. The fragile flag doubles fall damage, so the meadow mud is
  the test; a path segment chain or the ridge of stones along its north edge are the answers.

**Infrastructure taught.** Plank bridge (ford, short gaps), stepping stones (closing the 1.8 m gap at the ford), rope
bridge (the Narrows), rope line (down the west bank when it is too slick).

**Gnomes.**

| Gnome | Role | Note |
|---|---|---|
| Sorrel Dipjug (new) | Ford keeper and clay-firer of Spillford | Receiver of D2, giver of D3. Wades to her knees as a habit, never with a load |
| Cress Wadebucket (new) | Old Spillford gnome, sits on the boot's toe | Reads the creek: tells you the level ("Ankle and rising. I'd wait, but I'm not you.") |
| A Spillford child, Pip (new, first name only) | Runs to meet carriers | Walks the player's bridges and tips its hat: the first hat-tips the player gets |

## Location 3: Cobblestair

**Purpose.** Height. A rock garden is a mountain to a gnome: ledges, scree, wind, and a view of everything the player
has crossed. It teaches climbing (ladder, rope), the shelter, and the zip line: the first build that turns the return
trip into a reward. The slice's climax is here, as dusk comes.

**Layout** (about 100 x 120 m, the east third, rising 1.5 to 16 m):

- **The foot camp** (70, -5): a flat stone at the rockery's base where Comfrey keeps her stores and a tarp. Receiver of
  D3. A campfire, a material stall once Trust 2.
- **The Scree** (60 to 80, -15 to -35): a slope of loose gravel at 22-26°: steep, walkable dry, slips when wet. Spilled
  items roll all the way down it.
- **The Stair** (75 to 90, -35 to -60): five rock ledges, each 1 to 2.5 m high, with walkable shelves between them (some
  only 1.5 m deep: a lopsided hod and a gust here is a fall off the shelf). Moss on the north faces (slip). Two ledges
  have natural ramps on the long way round; three need a ladder or a rope line on the short way.
- **The Saddle** (85, -62): a narrow ridge of rock 2 m wide between the Stair and the top. Wind is strongest here
  (`WIND_HEIGHT` scaling and an exposed bonus): the roll test with a tall load.
- **Cobble Top** (95, -70), y 16: a broad flat rock with Comfrey's **lookout**, a pinwheel on a pole that tells the wind
  (it spins faster before gusts), and the slice's best view: the Soaks, the Spill, Spillford's lanterns, the Pothouse
  far off. A flat 3 x 3 m spot for a shelter.
- **The zip spot**: from a ledge below Cobble Top (90, -55, y 13) a clear line runs west-south-west 38 m down to the
  meadow north of Spillford (55, -40, y 2.5): a 28 % drop, inside the zip line's limits. From there the Narrows rope bridge
  and the Soaks path bring you home.

**Terrain challenge.** Vertical: ledges a gnome cannot step, a loaded climb that the ladder refuses over `LADDER_MAX_R`
(so you must ferry: carry the heavy crate up in two trips, or haul it up on a rope line while you climb free), wind
on narrow ledges, scree that eats dropped cargo. And time: the climb takes the light, and coming down the rock at night
is the hardest walk in the slice.

**Delivery hosted.**

- **D4 "A Vane for the Lookout"**. From the foot camp to Cobble Top: one heavy iron casting for Comfrey's weathervane
  (12 kg, `heavy`; too heavy for the ladder with anything else on the hod). Par 9 min, base pay 25. The player sets the
  casting down at each ledge, climbs, and hauls it up on a rope line (Interact on a rope line's top with cargo at its
  foot: a 4 s haul that costs stamina), or builds the long ramp route with path segments.
- **D5 "Weather for the Post"** (departs here, ends at Location 1). From Comfrey back to Burnet Inkpot at the Pothouse:
  the day's weather notes and a letter (1 kg, `keepDry`), before dusk. Par: dusk. Base pay 30. The light load is the
  point: this is the run where the zip line, the rope bridge and the bank path the player built pay off. The day-1
  script holds the weather clear and sets a crosswind at the Saddle. Arriving home and resting at the Pothouse ends the
  slice (a short end card: the Post map with the three settlements lit, the pieces the player built, and the tips they got).

**Infrastructure taught.** Ladder, rope line (and hauling cargo on it), shelter (Comfrey's lookout has room for one;
building it lets the player rest on the top if dusk catches them), zip line.

**Gnomes.**

| Gnome | Role | Note |
|---|---|---|
| Comfrey Flintpail (new) | Weather-watcher of Cobblestair, keeper of the lookout | Receiver of D3 and D4, giver of D5. Talks about wind the way others talk about neighbours |

## Shared pieces seeded in the slice

Six pieces come from `src/data/shared-seed.json` with `origin: 'shared'`, built by three carriers of the Long Post
(new names to record: **Teasel Ropewell**, **Madder Pegbag**, **Vetch Lanternby**). They show the layer working before
there is a server:

| Piece | Where | Why it is there |
|---|---|---|
| Waypost "Slippery" | top of the Soaks bank | warns of the wet bank |
| Plank | the Pothouse ditch, second crossing | shows a plank someone else left |
| Rope line, worn to 30 % | Spill west bank, south of the ford | a used, weathered piece the player can repair |
| Waypost "Rest here" | Spillford | |
| Ladder, broken | Stair ledge 2 | salvage it for 1 plank, or repair |
| Waypost "Go left" | the Saddle | points to the safe side in wind |

## Later regions (outlines)

The Far Beds go on north and east past Cobblestair. Each later region adds one terrain idea, one infrastructure idea and
one or two settlements, and is joined to the slice through one of its edges. They are separate level documents loaded
at their edge (a short fade).

### The Slough (the mud flat)

North of the Soaks, through the gap at Spill Head: the dug-over bed of a vegetable patch the Long Wet turned into a mud
flat 200 m across. Ground is `mud` even when dry (crusted, with sink holes) and swallows dropped cargo (an item left in
mud for a day is buried). The idea: **long chains of path segments** (boardwalks) as the only sane way across, and
**lost cargo** everywhere, half sunk, waiting to be returned. Settlement: **Wormcast**, on stilts of bean canes. Joins
the slice at Sodbrush's Can.

### The Clippings (the hedge maze)

East of the Slough: an old box-hedge knot garden, overgrown into a maze with walls 4 m tall. Sheltered from wind and
rain but dark; the map does not show the inside until the player has walked it or placed wayposts. The idea:
**wayposts as navigation** (others' "Go left" signs matter here), and **rope lines over the hedge tops** as shortcuts.
Settlement: **Knotwell**, at the maze's sundial centre, gnomes who have not been outside it in years.

### The Heap (the compost mountain)

North-east of Cobblestair, reached by the zip line from Cobble Top's far side: a compost heap 30 m high, warm,
steaming, soft. Ground shifts: pieces built on it lose wear fast (`weathering × 3`) and tilt over days, so the Heap is
where **repair** matters and where shared pieces from many carriers keep a route alive. Warm cargo (bread, soup) stays
warm here. The best zip lines on the map run from its top. Settlement: **Heaptop**, stokers who turn the heap.

### The Lily Basin (optional fourth)

West of the Spill's lower run: a sunken pond with lily pads that hold a gnome but not a load. Shown on the map as a
blue blank; could host a **raft** or a **pulley line** across water, if a fourth region is wanted.

### The far end: the Garden Gate

Every road in the Far Beds runs, in the end, to the Garden Gate at the Yard's farthest corner (the same gate the
Faster Than Lawn mowers race to, seen from the quiet side). There is a post box on the gate, with no settlement near it.
Once in a while, a letter at the Pothouse is addressed only "To the gnome at the Gate". Nobody knows who writes them,
and the gate is never opened. That is the game's long goal and its loose thread: walk all the way there, join every
settlement to the Post on the way, and deliver the letter.
