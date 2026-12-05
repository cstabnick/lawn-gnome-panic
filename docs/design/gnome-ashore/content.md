# Gnome Ashore: content

Every object goes through `@lawn/prefabs` (AGENTS.md "New objects go through the prefab library"). Ids marked **new**
must be added as `PrefabDef`s in a new catalog file `packages/prefabs/src/catalog/gnome-ashore.ts` (rules in
`docs/roadmaps/prefab-library/_common.md`), with `npm test -w packages/prefabs` passing. Everything else exists today.
Big scenery is the prefab built at a `scale` (a prefab is modelled near gnome size; `buildPrefab(id, { scale })`).

## Items (inventory and UI icons via `prefabIcon` / `prefabIconElement`)

| Item | Prefab | Notes |
|---|---|---|
| Stick | `stick` | |
| Driftwood | `plank` | node: `driftwood-pile` |
| Shell / Sharp shell | **new** `sea-shell` / **new** `sharp-shell` | a cockle; a razor shell |
| Kelp | **new** `kelp-frond` | node: **new** `kelp-heap` |
| Fibre | `grass-tuft` | node: `grass-tuft`, `marram-grass` |
| Cord / Rope | `cord` / `rope-coil` | |
| Stone / Flint | `stone-chunk` / **new** `flint-nodule` | |
| Gull feather | `feather` | |
| Resin | **new** `resin-bead` | node: `island-pine` |
| Ash | `charcoal` | |
| Glass shard / Wreck nail / Rag | `glass-shard` / `nails` / `rag` | wreck loot |
| Fern / Dry fern | `fern-clump` (both; dry fern gets a straw `tint` if the prefab has one, else a UI badge) | node: `fern-clump`, `giant-fern` |
| Blackberry | `blackberry` | node: `flowering-bush` (bramble) |
| Shrimp / Limpet / Crab meat | **new** `shrimp` / **new** `limpet` / **new** `crab-claw` | cooked and smoked states: same prefab, a UI badge |
| Kelp crisp | `kelp-frond` + badge | |
| Salt | `salt-pinch` | |
| Fresh water draught | `spigot-water` | |
| Tin Pail | `tin-pail` | wreck loot |
| Strike-tin | **new** `strike-tin` | a small tin of three strike-sparks |
| Flint Striker | `flint-striker` | |
| Bow Drill | **new** `bow-drill` | |
| Shell Scraper | **new** `shell-scraper` | held tool, `hold` grip |
| Stone Hatchet | **new** `stone-hatchet` | held tool |
| Stick Spear | **new** `stick-spear` | held tool |
| Feather Fan | **new** `feather-fan` | held tool |
| Torch | `torch` | |
| Glue Patch | `glaze-pot` | |
| Driftwood Pack | **new** `driftwood-pack` | `wear-back`; game gear, overrides `back` |
| Message bottle | `message-bottle` | examine only; the note is unreadable |

## Placed pieces and scenery

| Thing | Prefab | Notes |
|---|---|---|
| Campfire / fire ring | `campfire`, `fire-ring` | |
| Lean-to | `dayg-survivor-lean-to` | if it reads too grim for the Yard, **new** `fern-lean-to` instead |
| Workbench | `workbench` | |
| Fern Bedroll | `bedroll` | |
| Wicker Basket | `wicker-basket` | |
| Drying Rack | `drying-rack` | |
| Windbreak | `windbreak` | |
| Rain Catch | **new** `rain-catch` | kelp sheet on a stick frame over a shell bowl; mode `full` shows water |
| Rope Ladder | **new** `rope-ladder` | 6 m, hung from two pegs |
| Signal Pyre | **new** `signal-pyre` | `modes`: `frame` (driftwood only), `stacked` (fern and resin packed in); flames are an effect, not a prefab |
| Toy sailboat wreck | **new** `toy-sailboat-wreck` | on its side, mast snapped, sail torn into a shelter, 3 crate parts named for hiding when opened; stern name "...GOLD" |
| Crate | `wooden-chest` or `loot-sack` | inside the wreck |
| Potshade (the pot) | **new** `giant-flowerpot-tipped` | terracotta pot on its side with a drainage hole; game scale about 26 m. Collider is the game's (a hollow cylinder) |
| Saucer shard (Drip Pool) | **new** `saucer-shard` | half a cracked pot saucer; the water surface is a game mesh on `LAYER.area` |
| Orache's Bottle | `message-bottle` at a large scale | rag door: `rag`; tally marks: decal |
| The Spade | `giant-spade` | stood upright in the rocks |
| Gullcrown rocks | `rock-garden`, `garden-rock` | scree: instanced `stone-chunk` |
| Tide pools / east rocks | `rock-pool`, `garden-rock` | |
| Island pine | `island-pine` | `buildPrefabInstances` for several |
| Gull nest | **new** `gull-nest` | twigs and feathers, no eggs shown |
| Bottle-cap lid (the Lid Crab's shield) | **new** `bottle-cap-lid` | |
| Shore crab / Lid Crab | `critter-crab` (Lid Crab at scale 1.6 holding `bottle-cap-lid`) | pivots `body`, `leg-0..3` |
| Gulls | `bird-gull` | |
| Ants | `rootwell-ant` | a column of 6-10, instanced |
| Wreck ribs (a second, older wreck on the east rocks, scenery) | `wreck-rib` | |

Characters, terrain, water, the tide plane, footprints, flames, smoke and rain are game code (effects and terrain a prefab
cannot express); the PR says so.

**New prefabs, in all (24 game items, 5 rewards; none of these ids exist yet):** `sea-shell`, `sharp-shell`, `kelp-frond`, `kelp-heap`, `flint-nodule`, `resin-bead`,
`shrimp`, `limpet`, `crab-claw`, `strike-tin`, `bow-drill`, `shell-scraper`, `stone-hatchet`, `stick-spear`,
`feather-fan`, `driftwood-pack`, `rain-catch`, `rope-ladder`, `signal-pyre`, `toy-sailboat-wreck`,
`giant-flowerpot-tipped`, `saucer-shard`, `gull-nest`, `bottle-cap-lid`, plus the reward items below
(`shell-string`, `sailcloth-bindle`, `gull-feather-cap`, `bottle-cap-buckler`, `fern-sun-hat`). `fern-lean-to` only if
needed.

## NPCs and creatures

| Who | Where | Wants | Does |
|---|---|---|---|
| **Orache Corkwell** (gnome, the player's look rules do not apply: a fixed `GnomeLook`, hatless, white beard, sea-green coat) | Potshade, his Bottle | to be left in peace, and for someone to finally use the Crown | gives the goal, the night forecast, names items; idles with `@lawn/emotes`-style game-local poses (sit, whittle) |
| **The Lid Crab** | Shellbank rock path | a shinier lid | blocks the path, pinches; steps aside for a glass shard or wreck nail |
| Shore crabs | Shellbank, low tide | you away from their burrows | pinch if you linger, flee fire, can be speared for food |
| Gulls | Gullcrown nests | their nests left alone | warn at 8 m, dive at 5 m, shooed by spear or torch |
| Ants | Potshade at night | food left out | carry one food item away per visit; kept off by fire |
| The castaway from Gnaft | offstage | | his lamp answers the pyre |

## Achievements (`packages/achievements/src/catalog.ts`, `game: 'gnome-ashore'`, `gameTitle: 'Gnome Ashore'`)

| Id | Title | When | Reward |
|---|---|---|---|
| `ashore-first-night` | Made It Till Morning | wake from the first sleep | neck: **new** `shell-string` (a string of small shells) |
| `ashore-camp` | Under the Pot | have a workbench, a fire ring and a bedroll placed inside Potshade | back: **new** `sailcloth-bindle` (the wreck's sail as a bindle on a stick) |
| `ashore-beachcomber` | Beachcomber | 150 gathers on the Shellbank tide line (`target: 150`) | hand: `shell-scraper` |
| `ashore-fair-trade` | Fair Trade | give the Lid Crab a shiny thing | hand: **new** `bottle-cap-buckler` (a bottle-cap lid as a little shield) |
| `ashore-seen` | Seen | the Signal bar fills (the slice goal) | head: **new** `gull-feather-cap` |
| `ashore-unbroken` | Not a Scratch | reach `ashore-seen` without ever shattering on this island | head: **new** `fern-sun-hat`, `exclusive: true` |

Every reward prefab is unused by other achievements (check against `docs/cosmetics.md`); `npm test -w
packages/achievements` checks fit. The game's own Driftwood Pack overrides `back` while worn.

## Voice and tone

The Yard's house style, quieter than the Yard's sports games: dry, small, practical. No pop culture (no talking
volleyball, no island-show jokes), no fourth-wall jokes, no gore (things crack, chip and scatter into clay dust).

- **Prompts** are one line and plain: "Low tide. The pools are open." / "Your clay is drying out. Find fresh water." /
  "The Hatchet is worn."
- **Orache** speaks in short, kind, slightly sideways lines:
  - "You came in on the boat with the gold name. Everybody comes in on something."
  - "Pot's dry, pool's sweet, ants are honest. Leave food out and they'll take it, but they'll only take one."
  - "There's a place on the Crown where a fire shows to the whole Sea. Nobody's ever got it to burn long enough."
  - "Clear tonight. Bring a coat you haven't got." / "Cloud. Your fire would just be talking to itself."
  - On his hat: "Some other time." (always, the thread stays loose)
- **Shatter card:** "You came apart. Somebody glued you back. It wasn't neat."
- **Dawn card (goal):** "Three blinks, then a horn. He'll be back with a tow rope at first light."
- **Examine lines** come from each prefab's `examine` (4-6 per new prefab, in-world voice, per `_common.md`).

## Lore to record later (do not write yet)

Run `npm run lore -- find <word>` before each. All `the-yard`, status draft until the game is built.

- **Settings row:** add `gnome-ashore` to `the-yard` in `docs/lore/settings.md` ("Sandpot, an island in the Sea").
- **Places:** Sandpot; Shellbank; the Gut; Potshade; the Drip Pool; the Compost Thicket; Orache's Bottle; Gullcrown; the
  Cliff Step; the Crown; the Spade; the Signal Pyre (the Pyre Spot).
- **People and creatures:** Orache Corkwell; the Lid Crab; the gulls of Gullcrown (relate to `seagulls`); the Potshade
  ants.
- **Objects:** the toy sailboat wreck "...GOLD" and its unreadable message bottle (loose thread).
- **Rulings to add (`docs/lore/rulings.md`):**
  1. Gnome Ashore is in the Yard; Sandpot is an island in the Sea of `gnaft-sea` (extends R-007).
  2. In the Yard, gnomes get hungry, thirsty and cold, and fired clay soaks up water (Soaked) and frost-cracks; healing is
     rest and glue. Consistent with core fact 2 and DayG's cracks model, but recorded for the Yard.
  3. A shattered gnome in Gnome Ashore is glued back together at its bed (the Yard's "nobody shatters for good").
  4. The lamp that answers the pyre is the castaway from Gnaft (`gnome-golf` `ambient.ts`); he stays unnamed.
  5. Loose threads, listed so nobody answers them: how the player came on the toy boat, the message in the bottle, why
     Orache is hatless, who first stacked stones on the Crown.
- **Not yet:** the later regions (Kelp Shallows, Bottle Reach, the Mower's Water) are outline names only; record them
  when a slice builds them.
