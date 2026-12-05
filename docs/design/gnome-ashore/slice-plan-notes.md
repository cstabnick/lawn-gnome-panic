# Gnome Ashore: slice plan notes

Input for the planner (decompose skill). Every feature of the first playable slice, grouped by file-ownership area, each
with acceptance criteria. Numbers come from [mechanics.md](mechanics.md); places from [world.md](world.md); the gait from
[walk-and-animation.md](walk-and-animation.md); ids from [content.md](content.md).

Suggested epics: **E0** foundation (planner) -> **E1** areas 1-6 in parallel (plus area 7 catalogs) -> **E2** goal,
polish, achievements, smoke, demo -> **E3** party slice (area 8) -> later: co-op.

## 0. Foundation (planner writes it before workers start)

- `npm run new -- gnome-ashore` (three.js template from an existing 3D game's setup, port 5394); `AGENT_INDEX.md` row.
- `src/types.ts`: `World` (clock, tide phase, seed, weather, meters, soaked, inventory, nodes, placed pieces, flags),
  `ItemId`, `NodeKind`, `Action` union (`gather`, `craft`, `place`, `eat`, `drink`, `talk`, `give`, `light`, `feed`,
  `sleep`), `Recipe`, `Placement`, `Spot`. Pure JSON, no three.js.
- `src/tuning.ts`: every number in mechanics.md as `TUNING`.
- `src/anim/gaitTypes.ts`: `GaitPart`, the signal names (walk-and-animation.md).
- Stubs with final signatures for each module below.
- Done when: `npm run build -w games/gnome-ashore` passes with stubs; the page shows the player's gnome on a flat plane.

## 1. World and generation (`src/world/`)

| Feature | Acceptance |
|---|---|
| Island level doc | `src/data/sandpot.level.json` validates with `@lawn/level` (`validate`); 280 x 200 m bounds; generator `sandpot-island` registered and versioned; markers for spawn, every snap spot, every node field, the Pyre Spot, the Cliff Step ladder spot |
| Height function | `groundAt(x, z)` pure and deterministic; the Gut bed at -0.4 m; Shellbank 0-2 m; Gullcrown top at 32 m; Cliff Step a 6 m face whose slope exceeds 0.85; scree slope 0.6-0.8; Dune Path slope <= 0.5 everywhere (test samples it) |
| Colliders | the pot as a hollow cylinder (walk inside, not through the wall), rocks, wreck hull, the spade shaft; `groundAt` includes walkable tops |
| Node fields | each node kind spawned from its markers with a seeded RNG; counts per mechanics.md; same seed gives the same island |
| Tide line restock | at each high tide, 6-10 new tide-line nodes between the low- and high-water lines; old ones below the water line are removed |
| Surfaces | `surfaceAt(x, z)`: sand, rock, scree, compost, water (for gait and sounds) |

## 2. Rules and physics (`src/sim/`, all pure; render-free)

| Feature | Acceptance |
|---|---|
| Clock and phases | 14 min day; phase names right at 05, 07, 18, 21; `sleep` skips to 06:00 |
| Tide | `tideLevel(t)` per mechanics.md; the Gut is dry at low, 0.4 m at mid, 1.3 m at high |
| Weather | one roll per day from (seed, day); rain shower window and length; clear/overcast night; Gullcrown gusts every 10-20 s |
| Meters | Belly, Water, Warmth, Soundness drain, targets and multipliers as specified; Soaked set and dried as specified; seawater rule; damage at 0 |
| Movement | walk 1.5, sprint 3.2, wade 1.0, swim 0.9, ladder 0.8/1.2; slope factor; no walk above slope 0.85 (slide back); 0.3 m step-up; 0.5 m single jump; fall damage; load and over-load; turn-back current past 15 m |
| Inventory | 8 pockets + 12 with the pack; stack sizes; heft and carry limit; hotbar = first 4; baskets of 12 |
| Gathering | hands and tool timers per node; yields, sharp-shell 30%, respawn rules; low-tide-only nodes; shrimp timing (spear 70% on the flash, hands 15%); crab 2 hits; thorn damage without the Scraper |
| Crafting | every row of the recipe table, by station; inputs taken, result given, time honoured; placed recipes need a free matching spot within 6 m |
| Tools | durability per use; worn at 20%; repair (half inputs, +50%, twice); break returns per table |
| Fire | fuel seconds and cap; warmth/light/crab radius; rain fuel loss unless covered; ash every 120 s; cooking and boiling within 3 m |
| Food | values, gut ache chance, spoilage timers, ants take one unguarded food item per night visit unless a fire is within 3 m |
| Shelter and sleep | lean-to or bedroll; time window; meter gates; asleep drain and healing; save and respawn bed |
| Creatures | crab pinch after 1 s adjacent, flee fire; gull warn 8 m / dive 5 m / shoo 10 s; Lid Crab blocks until given a glass shard or wreck nail |
| Orache | dialogue state: intro, Pyre idea after the first sleep (marks Gullcrown), forecast after 15:00 (always true), name-an-item |
| Goal | Pyre Frame, Signal Pyre, light at night; Heat model (start 60, gusts -8..-15, windbreak halves, driftwood +20 max one per 2 s, fan +3/s); Signal bar fills only while Heat >= 40 and the night is clear; 120 s to win; Heat 0 puts it out (restack cost) |
| Failure | Soundness 0 -> shatter -> respawn rules; dropped bundle; the tide takes bundles below the high-water line |
| Save | `gnome-ashore.save.v1` on sleep and every 60 s; load on start; "New island" wipes |
| Actions | every player change goes through `applyAction(world, action)` (co-op later relays these) |

## 3. View and meshes (`src/view/`)

| Feature | Acceptance |
|---|---|
| Terrain mesh | from `groundAt`; sand/rock/compost/scree painted by blending (no flat recolour meshes); the wet-sand band follows the tide |
| Sea and tide | one water plane at `tideLevel`; shallows lighter; never z-fights with sand (`npm run zfight` clean at low, mid and high tide) |
| Scenery | pot, spade, rocks, wreck, bottle, saucer, pines, ferns from prefabs; static ones through `buildStaticPrefabs` / `buildPrefabInstances` |
| Nodes and pieces | each node and placed piece is its prefab; nodes disappear or shrink when used; build-mode ghost and free-spot rings on `LAYER.marker` |
| Player gnome | `await loadMyGnome()`; `createGnomeModel(getMyGnome()?.look ?? fallback)`; held tools with `buildHeld` and `setEquipmentOverride('hand')`; the pack overrides `back` |
| Gait and layers | `src/anim/gait.ts` and the other layers exactly as walk-and-animation.md (frame order, signals, numbers); `applyGait` writes legs, leg `scale.y`, arms (outward only), rig rotation and lift |
| Footprints | instanced decals on `LAYER.decal`, ring buffer 200, 90 s fade, removed below the water line |
| Creatures | crabs (`critter-crab` legs animated through its pivots), gulls circling and diving, an ant column at night, Orache idling |
| Lighting | sun and moon arc with the clock; night readable on a phone (a moonlit floor, not black); fire and torch point lights capped at 4 |
| Camera | third person, orbit and zoom, collides with the pot wall and rocks, pulls in inside Potshade |
| Mobile | runs at 30+ fps on a mid phone: shadows on the gnome and near props only, instanced scenery, `DPR <= 2` |

## 4. HUD and UI (`src/ui/`, a container appended to `#ui`, never restyling `#ui`)

| Feature | Acceptance |
|---|---|
| Meters | Belly, Water, Warmth rings and a Soundness gnome icon with crack lines; Soaked drip icon; low states pulse |
| Clock and tide | a small dial: sun/moon position and a tide arrow (rising/falling, high/low); tonight's sky once Orache told it |
| Context prompt | the nearest interactable within 2 m: name, action, hold progress ring |
| Hotbar | 4 slots with durability bars and worn colour; tap/1-4 to select; tap again / F to eat or drink |
| Bag and crafting | pockets, pack, recipe list filtered by station in reach, greyed rows show what is missing; examine by right-click / long-press |
| Build mode | ghost, free spots, Place / Rotate / Cancel |
| Basket UI | two-column transfer, tap to move |
| Dialogue | Orache's lines in a bottom card, tap or E to advance, never blocks movement for more than the card |
| Goal UI | the Pyre steps as a three-line checklist; on lighting, Heat and Signal bars |
| Chart | Orache's hand-drawn map: the three places, the dropped bundle, the player arrow |
| Cards | shatter card, dawn card, stats card, pause menu with "New island" |
| Touch | floating stick left; Action 64 px, Tool 56, Jump 52, Bag 48, Map 48, Pause 44; all >= 44 px, inside safe-area insets; portrait and landscape layouts as README.md; no hover-only UI; checked at 390x844 and 844x390 |
| Desktop and pad | every key in README.md; `@lawn/gamepad` `firstPad()` map; `onTabHidden` opens pause |

## 5. Audio and effects (`src/fx/`, `src/audio.ts`)

| Feature | Acceptance |
|---|---|
| Synth audio | WebAudio only (no files) or CC0 with `CREDITS.md` lines: surf loop by tide level, wind loop louder on Gullcrown, gull calls, crab clicks, fire crackle, rain, footsteps per surface on `onStep`, chop, craft, the far horn |
| Music | optional quiet `@lawn/music` track if one fits; mutable; volume through `@lawn/volume` |
| Effects | fire and torch flames (sprites/particles), smoke, rain, splash on wading, sand puffs on steps, drips when Soaked, clay-dust shatter (no red), pyre flare on feeding, the far lamp's three blinks |

## 6. Tests (`vitest`, pure modules)

| Test | Acceptance |
|---|---|
| `sim/*.test.ts` | meters over a simulated day match TUNING within 1%; tide and Gut depths; each recipe consumes and produces exactly; tool wear, repair limits and break returns; fire fuel and rain; spoilage; sleep gates and skip; shatter and bundle; goal Heat and Signal bar (overcast never wins; 120 s of Heat >= 40 does) |
| `world/*.test.ts` | the level validates; deterministic generation by seed; Dune Path slope <= 0.5; Cliff Step unwalkable without the ladder; every snap spot is on walkable ground |
| `anim/gait.test.ts` | the list in walk-and-animation.md |
| `save.test.ts` | round-trip of a full `World`; an old/missing save starts a new island |
| A scripted playthrough | `applyAction` sequence from spawn to the full Signal bar on a clear night completes without the view |
| Smoke | `bash tools/smoke.sh <url> <markers>` clean (no console errors; HUD, hotbar and touch buttons present); `npm run zfight -- <url>` clean at low and high tide |

## 7. Shared catalogs (own workers; shared code, allowed alongside the game)

| Feature | Acceptance |
|---|---|
| Prefabs | the 24 new game prefabs and 5 reward prefabs in `packages/prefabs/src/catalog/gnome-ashore.ts`, registered in the catalog index; `npm test -w packages/prefabs` passes; neck reward passes `npm test -w packages/gnome` (gear clearance) |
| Achievements | the 6 defs in `packages/achievements/src/catalog.ts`; `npm test -w packages/achievements` passes; the game calls `createAchievementTracker({ game: 'gnome-ashore', ui })` and `unlock` / `increment` from its events |
| Lore | settings row, entries and rulings listed in content.md; `npm run lore` passes |
| Docs | game `README.md` (run, controls, mobile, why single-player), `CREDITS.md`, `AGENT_INDEX.md` row, a demo script `demos/*.json` |

## 8. Party slice: Low Tide (E3, after the core slice passes)

`npm run new-mini -- gnome-ashore low-tide`. Rules from `packages/party/README.md`.

| Feature | Acceptance |
|---|---|
| Round | 4 gnomes on a cut of Shellbank, 45 s (`maxSeconds` 45), the tide rising from low to high over the round, pushing everyone up the beach |
| Verb | grab: walk to a tide-line item, press Action to pick it up (one carried at a time), drop it in your own basket; shells 1, driftwood 2, a message bottle 5 |
| Built from the game | uses the game's `tideLevel`, Shellbank generation and node yields (refactored once out of `Ctx` if needed); no copied code |
| Places | most value wins; ties by first to reach it; `report()` with value and items as stats |
| CPU | walks to the best value per distance, avoids water deeper than 0.4 m |
| Test | `src/minigames/minigames.test.ts` runs `testMinigame(def)`; `#minigame` plays it standalone |

## Not in the slice

Boats and other islands, co-op (next epic: `GAMES` entry, relayed `Action`s, host-owned world), seasons, farming,
fishing rods, free-form building, cloud save, any change to `packages/gnome` or another game.
