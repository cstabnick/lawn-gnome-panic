# Gnome Ashore: mechanics

All numbers live in one `src/tuning.ts` (`TUNING`) so they can be changed without touching rules. Units: metres
(the gnome is 1.2 m tall), seconds of real time unless "game hours" is said. Meters run 0-100.

## Time, tide and weather

| Thing | Rule | Default |
|---|---|---|
| Day length | one game day in real time | 14 min (1 game hour = 35 s) |
| Phases | dawn 05-07, day 07-18, dusk 18-21, night 21-05 | night is about 4.7 min |
| Start | game day 1, 09:00, mid-falling tide | |
| Tide | `level(t) = TIDE_AMP * sin(2π t / 12 game h + TIDE_PHASE)`, two highs a day | amp 0.9 m |
| Tide line restock | each high tide reseeds Shellbank's tide line (driftwood, shells, kelp, flotsam) | 6-10 nodes |
| Weather roll | once per game day at 05:00, seeded by day number and save seed | |
| Rain | 25% of days get one shower, 40-90 s, between 10:00 and 19:00 | |
| Night sky | 65% clear, 35% overcast; rolled with the day | |
| Wind | always on Gullcrown: a gust every 10-20 s, 2-3 s long | |

Orache Corkwell (world.md) tells the player tonight's sky if asked after 15:00. He is always right.

## Survival meters

| Meter | Drain / change | Multipliers | At low values |
|---|---|---|---|
| **Belly** | -5 / min | sprinting x1.5; Warmth < 25 x1.25; asleep x0.3 | < 20: "Hungry" icon, no sprint. 0: Soundness -2 / min |
| **Water** | -7 / min | midday sun (11-16, not in shade) x1.4; sprinting x1.5; asleep x0.3 | < 20: screen edge dries (vignette), tool use 15% slower. 0: Soundness -3 / min |
| **Warmth** | moves toward a target at 6 / min (12 / min when soaked) | see the target table | < 25: shiver (speed x0.85, tools 20% slower, the gait shivers). 0: Soundness -4 / min ("frost crack") |
| **Soundness** (health: the clay) | only damage and healing | | 0: the gnome shatters (failure, below) |

Warmth target (sum, clamped 0-100): day in sun 80, day in shade 65, dusk 50, night 35; Gullcrown wind -15; soaked -20;
rain and not under cover -10; within 4 m of a burning fire +40; inside Potshade +15; inside a lean-to +10.

**Soaked** (fired clay soaks up water): standing in water deeper than 0.25 m for 2 s, or in rain without cover for 20 s,
sets Soaked to 100. It falls 10 / min in sun, 25 / min within 4 m of a fire, 3 / min otherwise. While Soaked > 0: speed
x0.9 and the Warmth target -20.

**Soundness damage:** a fall of more than 3 m costs 10 per metre above 3; more than 9 m costs 60 at once. Crab pinch 6.
Gull dive 4. Bramble thorns 2 per gather without the Shell Scraper. **Healing:** asleep +4 / min if Belly and Water
are both above 40; awake +1 / min if all three meters are above 60; a Glue Patch +30 at once.

**Drinking seawater:** Water +4, then -12 over the next 8 s, and a one-line warning the first time ("Salt. Your clay
went tight.").

## Movement numbers

| State | Speed | Notes |
|---|---|---|
| Walk | 1.5 m/s | stick or keys below sprint; chosen so the 0.30 m legs can stride it (walk-and-animation.md) |
| Sprint | 3.2 m/s | not when Belly < 20, Warmth < 25 or over-loaded |
| Wade (water 0.25-0.6 m) | 1.0 m/s | sets Soaked |
| Swim (> 0.6 m) | 0.9 m/s | a "turn back" current pushes the gnome to shore past 15 m out |
| Rope ladder | 0.8 m/s up, 1.2 down | Jump lets go |
| Slope (g = rise over run along the motion) | uphill x(1 - 0.9 g), at least x0.4; downhill x(1 + 0.25 g), at most x1.15 | g > 0.85 is not walkable: the gnome slides back |
| Load | over 100% of carry weight: no sprint, speed x0.75 | |

Jump: 0.5 m high, single jump only (no flip; the gnome model's flip is for air jumps, `jumpsUsed` stays at most 1). Step
up without a jump: 0.3 m.

## Carrying

- **Pockets**: 8 slots. **Driftwood Pack** (crafted, worn on `back`): +12 slots. Stacks: 10 of a material, 5 of food, 1 tool.
- **Weight**: each item has `heft` (driftwood 2, stone 1.5, stick 0.5, most others 0.2). Carry limit 30 heft (40 with the pack).
- Hotbar = the first 4 pocket slots.
- **Baskets** at camp hold 12 slots each and never spoil food faster.

## Gathering

A node is a thing in the world with `kind`, `yield`, `hits` left and a `respawn` rule. Holding Interact runs the hands
timer; holding Tool with the right tool runs the tool timer (and costs 1 durability per completed gather).

| Node | Where | Hands | Tool | Yield | Respawn |
|---|---|---|---|---|---|
| Loose driftwood | Shellbank tide line | 1.0 s | | stick x2 | each high tide |
| Driftwood plank | Shellbank tide line, wreck | no | Hatchet, 3 chops of 0.8 s | driftwood x3 | 2 per high tide |
| Shell | Shellbank | 0.6 s | | shell x1 (30%: sharp shell) | each high tide |
| Kelp heap | Shellbank tide line | 1.5 s | Scraper 0.7 s | kelp x2 (+fibre x1 with Scraper) | each high tide |
| Limpets | Shellbank rocks, low tide only (rocks under 0.2 m of water) | 2.0 s | Scraper 0.8 s | limpet x1 | 1 game day |
| Tide-pool shrimp | Shellbank pools, low tide only | 15% grab chance per try | Spear: thrust on the flash, 70% | shrimp x1 | 4 per pool per low tide |
| Shore crab | Shellbank, low tide | no | Spear, 2 hits | crab meat x2, crab shell x1 | 3 per low tide |
| Fern | Potshade thicket | 1.4 s | Scraper 0.6 s | fern x1 (x2 Scraper) | 1 game day |
| Grass tuft | Potshade, Gullcrown foot | 1.2 s | Scraper 0.5 s | fibre x2 (x3 Scraper) | 1 game day |
| Bramble | Potshade thicket | 1.0 s (2 thorn damage) | Scraper 1.0 s, no damage | blackberry x2 | 1 game day |
| Island pine | Potshade rim | no | Scraper 1.5 s | resin x1 | 2 game days |
| Fallen twigs | Potshade | 0.8 s | | stick x1 | 1 game day |
| Drip Pool | Potshade | drink 1.0 s: Water +15 | | fill the Tin Pail (3 draughts) | never empties |
| Dew | fern and grass, 05:00-08:00 | 0.8 s: Water +5 | | | each dawn |
| Loose stone | Shellbank rocks (4 only), Gullcrown scree | 1.0 s | | stone x1 | Gullcrown: 1 game day |
| Flint nodule | Gullcrown | no | Hatchet 2.0 s | flint x1 | 2 game days |
| Gull feather | Gullcrown | 0.5 s | | feather x1 | 1 game day |
| Wreck crate | the toy sailboat wreck | 2.0 s, once | | fixed loot (world.md) | never |

## Crafting

Three stations: **hands** (anywhere, from the Bag), **Workbench** (a placed station), **Fire** (a burning campfire, for
cooking and boiling). A recipe is pure data in `src/data/recipes.ts`.

| Result | Station | Inputs | Time | Notes |
|---|---|---|---|---|
| Cord | hands | fibre x3 | 2 s | |
| Shell Scraper | hands | sharp shell, stick, cord | 3 s | tool, 60 uses |
| Stone Hatchet | hands | stone, stick, cord x2 | 4 s | tool, 80 uses |
| Stick Spear | hands | stick x2, sharp shell or glass shard, cord | 3 s | tool, 40 uses |
| Torch | hands | stick, dry fern, resin | 2 s | burns 4 min, light radius 8 m |
| Campfire | hands, placed | stick x4, dry fern + one fire-starter use | 3 s | fuel 120 s |
| Lean-to | hands, placed on a shelter spot | stick x6, fern x6, cord x2 | 6 s | bed allowed, Warmth +10, rain cover |
| Workbench | hands, placed on a camp spot | driftwood x4, cord x2, stick x2 | 6 s | |
| Rope | Workbench | cord x6 | 4 s | |
| Rope Ladder | Workbench | rope x2, stick x6 | 6 s | placed at Gullcrown's Cliff Step |
| Flint Striker | Workbench | flint, wreck nail | 3 s | fire-starter, 25 uses |
| Bow Drill | Workbench | stick x2, cord | 3 s | fire-starter, 10 uses, 6 s per light, 60% each try |
| Fern Bedroll | Workbench | dry fern x6, cord x2 | 4 s | bed: sleep, save, respawn |
| Rain Catch | Workbench, placed | driftwood x2, kelp x3, stick x2 | 5 s | fills 1 draught per 10 s of rain, holds 6 |
| Drying Rack | Workbench, placed | stick x6, cord x2 | 4 s | fern to dry fern in 2 game h; meat + salt to smoked in 4 game h |
| Wicker Basket | Workbench, placed | fibre x10 | 5 s | storage, 12 slots |
| Driftwood Pack | Workbench | driftwood x2, cord x3 | 5 s | worn, +12 slots |
| Feather Fan | Workbench | gull feather x4, stick, cord | 3 s | tool, 30 uses: fans a fire |
| Glue Patch | Workbench | resin x2, ash | 3 s | Soundness +30 |
| Windbreak | Workbench, placed | driftwood x3, kelp x4, stick x2 | 5 s | halves wind on fires within 5 m |
| Pyre Frame | hands, on the Pyre Spot | driftwood x12, cord x4 | 10 s | step 1 of the goal |
| Signal Pyre | hands, on the Pyre Frame | dry fern x6, resin x3 | 6 s | step 2; lit with a fire-starter at night |
| Cooked shrimp / crab / limpet | Fire | the raw item | 6 s | |
| Kelp crisp | Fire | kelp x2 | 6 s | |
| Fresh water | Fire | Tin Pail of seawater | 60 s | 3 draughts + salt pinch x1 |

**Food values** (Belly / Water): blackberry 6/2, raw shrimp 6/0 (20%: Water -10, "gut ache"), cooked shrimp 15/0, raw
limpet 5/0, roast limpet 12/0, crab meat raw 10/0 (20% gut ache), cooked crab 22/0, kelp 4/0, kelp crisp 8/0, smoked
crab 22/0. Raw meat spoils in 1 game day, cooked in 2, smoked and dried never. Spoiled food is "off": Belly +2, gut ache 60%.

## Tools and durability

| Tool | Uses | Does | Breaks into |
|---|---|---|---|
| Hands | - | slow gather, 15% shrimp grab | |
| Shell Scraper | 60 | fern, fibre, kelp, limpets, resin, bramble without thorns | sharp shell (50%) |
| Stone Hatchet | 80 | driftwood planks, flint, lean-to stakes faster | stone |
| Stick Spear | 40 | shrimp (timing), crabs, shoo gulls (no damage to gulls) | sharp shell (50%) |
| Feather Fan | 30 | +3 heat / s to a fire while held | feather x2 |
| Strike-tin (wreck) | 3 | light a fire at once | |
| Flint Striker | 25 | light a fire at once | flint |
| Bow Drill | 10 | light a fire: 6 s, 60% each try | stick |
| Torch | 4 min burn | light at night | |

- 1 use per completed gather or hit. The hotbar shows a bar; at 20% it turns amber and the item says "worn".
- **Repair** at the Workbench: half the recipe's inputs (rounded up) restore 50% of max uses. A tool can be repaired twice;
  the third time it must be rebuilt.
- A broken tool drops what the table says into the pockets (or at the feet if full).

## Fire

- Fuel in seconds, cap 600: stick +40, driftwood +120, dry fern +15 (and a 3 s flare).
- Warmth +40 within 4 m, light 10 m, crabs keep 6 m away, drying rack and cooking work within 3 m.
- Rain without a roof or windbreak: -3 fuel per second. Every 120 s of burning leaves ash x1 in the fire ring.

## Shelter and base

- **Snap spots, not free building.** Each place has fixed spots (world.md): `shelter` (lean-to), `camp` (fire ring,
  workbench, rack, rain catch, basket), `bed`, `pyre`, `ladder`, `windbreak`. Build mode shows free spots within 6 m as
  rings (`LAYER.marker`) and the ghost of the piece.
- **Sleep** only on a lean-to or bedroll, from 19:00 to 04:00, with Belly and Water above 20. Sleeping skips to 06:00
  (meters drain at the asleep rate for the skipped hours, Soundness heals), saves, and sets the respawn bed.
- **Potshade is the base.** It is the only place with a roof that is not built, and the only fresh water.

## The goal (slice)

1. Talk to Orache at Potshade after the first night's sleep: he gives the **Pyre** idea and marks Gullcrown on the Chart.
2. Craft the Rope Ladder and place it at Gullcrown's Cliff Step (the scree above it is too steep to walk).
3. Build the **Pyre Frame**, then the **Signal Pyre** on the Pyre Spot.
4. On a **clear** night (21:00-04:00), light it with any fire-starter.
5. **Hold the signal**: the pyre has Heat 0-100, starting at 60. Each gust removes 8-15 (halved by a Windbreak); feeding
   driftwood +20 (max one per 2 s); fanning +3 / s. While Heat >= 40 the Signal bar fills (120 s to full). Heat 0 puts it
   out: it keeps its frame, and needs driftwood x4 and dry fern x2 to restack.
6. Full Signal bar: a lamp out on the Sea blinks three times, a far horn sounds, then the dawn card and stats card
   (days survived, items gathered, tools broken, times shattered, distance walked).

Lighting it on an overcast night works, but the Signal bar does not fill and Orache's line says why.

## Failure

- **Shatter** (Soundness 0): a crack-and-scatter effect (clay shards, no gore), then "Glued back together" at the respawn
  bed (or the wreck if there is none), 06:00 next day, Soundness 40, Belly and Water 50, Warmth 60.
- What the gnome carried stays where it shattered as a **dropped bundle** (all pockets and the pack). On Shellbank below
  the high-tide line the next high tide takes it. The Chart marks it.
- Placed pieces, baskets and the pyre are never lost. There is no game over.

## Save

- `localStorage` key `gnome-ashore.save.v1`: the whole `World` JSON (clock, tide phase, seed, nodes, placed pieces,
  inventories, meters, flags). Written on sleep and every 60 s; loaded at start. A "New island" button wipes it.
- `@lawn/cloudsave` in `'choose'` mode is a later add; the save shape must not need changing for it.
