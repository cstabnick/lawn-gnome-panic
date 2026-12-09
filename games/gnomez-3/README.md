# GnomeZ 3

Online 3D zombie-gnome survival in the Fencelands, on a mass-scale WASM simulation. Design: [docs/design/gnomez-3/README.md](../../docs/design/gnomez-3/README.md). Plan: [docs/roadmaps/gnomez-3.md](../../docs/roadmaps/gnomez-3.md).

## How to play

```bash
npm run dev -w games/gnomez-3      # http://localhost:5213/ (play)
```

You are a gnome in the Fencelands, a fenced basin with seven key sites, goblins, Hatless (zombie gnomes) and a few hundred thousand NPCs on a mass-scale simulation. Nothing carries over between lives except the chronicle and your achievements. There is no win screen: survive, find the sites, found a society, and watch what happens.

### Modes

- **Play** (default): a third-person 3D view. Pick a life on the spawn screen (fresh gnome with an easy, normal or hard start, take over any living gnome nearby, or a gnome fired at a Kiln your society holds).
- **Watch**: the forked Dead Grid 2D view over the same live world, with time warp. Open it with the Watch button, the `K` key, or from the spawn and death screens. Speeds: pause, 1x, 5x, 15x, 40x (ticks per real second; one in-game day is 1440 ticks), and Skip 1 day / 7 days (a week, one season) / 28 days (a year) at the kernel's top speed with a progress bar and Cancel. Jump in when you want a life again. Only the host of an online room can watch; with guests present every speed above 1x and every skip needs all of them to agree.
- `?mode=watch`: the standalone Dead Grid sandbox UI (no player), kept as the balance lab together with `npm run sim`.

### Controls

| Action | Desktop | Touch |
|---|---|---|
| Move | `WASD` or arrows, mouse look (click to lock the pointer; drag looks when it is not locked) | left stick, drag the right side to look |
| Run, crouch, walk | `Shift`, `C` (toggle), hold `X` | Run and Crouch buttons |
| Vault | `Space` | Vault button |
| Use, search, board, pick up | `E` (hold to search), `F` boards or leaves a vehicle | Use button, Board / Exit button |
| Attack, aim | left and right mouse button | Attack button |
| Bag | Bag button | Bag button |
| Map (crude paper map) | `M` | Map button |
| Radio | `R` | Radio button |
| Talk to a gnome | `T` | Talk button |
| Faction board | `G` | Fac button |
| Watch the world | `K` | Watch button |
| Drive | `W` gas, `S` brake, `A` `D` steer, `Space` handbrake, `F` exit | `<` `>` steer, Gas, Brake, Hand, Exit |

Gamepad: `@lawn/gamepad` (sticks, triggers drive).

### Society

Talk to an NPC, give gifts, cooperate or betray to move their trust, then recruit them with an offer they value. With 3 followers near you, found a faction by paying 8 mats, 10 food and 10 water. The faction board (Overview, Policies with an Auto switch per section, People, Orders) sets how the society grows; officers recruit for you when the recruiting policy says so. Claim sites for bonuses (births at the Kiln, trade at the Fence Gate, reveal at the Mast). A Reckoning, a coup or a breakaway can change who leads.

### Body parts

Every gnome, goblin, Hatless and beast (and you) has a head, torso, two arms and two legs, plus small parts: hands, eyes, mouth and ears. A blow lands on one main part (head blows hit hardest). Torso, arm and leg blows crack the clay, and a cracked gnome sheds dust (slow damage) until a **mending wrap** binds it; meds close cracks a little. Blows to the head can chip or knock off an eye, an ear or the mouth; arm blows can hurt a hand. Chipped parts settle back over time; a part knocked off is gone for good, even after you leave and come back. What it costs: hurt legs slow you, hurt arms and hands weaken your blows, hurt eyes darken your view, and a gnome who cannot hear or whose mouth is hurt cannot talk. A big bang (a hard crash) rings your ears. A **bad tooth** comes on now and then; pull it with **tooth pliers** and your mouth is numb for a while. Tap the little gnome on the HUD for the list. Rules and numbers: `src/game/bodyParts.ts`; plan: `docs/roadmaps/gnomez-3-body-parts.md`.

### Finding your way

The wilds are cut into named areas about 400 m across (Thimble Pines, Kettle Greywood, Ladle Orchard, ...), each with its own trees and ground cover: pinewood, birch grove, oak wood, orchard rows, open meadow, heath, greywood, toadstool glade, crags. A line at the top of the screen names where you are and points to the nearest settlement ("Town 420 m NE"); a banner shows when you cross into a new area. Every settlement has one district style (red brick, whitewash, timber, pastel, fieldstone, concrete, tin shack, olive drab), so towns look like themselves. Buildings come from archetypes (cottage, townhouse, farmhouse, barn, shed, cabin, shop, meeting hall, workshop, warehouse, barracks, bunker, watchtower, greenhouse, pavilion, ruin) with their own size inside the lot, storeys, roof and features; homesteads stand alone between settlements; rooms are furnished from prefab tags, with chests, crates and barrels to search. Every choice is a stable seeded pick (`src/world/stablePick.ts`), so adding an archetype or a prefab later changes only the few slots the new one wins. Every settlement keeps one name for the life of the world ("Kettleford", "Great Thimblebury", "Cobble Garrison"), shown on the wayfinder, the crude map and in Watch. Between settlements each area has a land use: wild woods and meadows, farmland (fields of wheat, barley, cabbages, pumpkins, sunflowers, hay, with hedgerows and farm tracks; the kernel grows food on them), pasture behind dry-stone walls, golf links, suburbs of lanes and houses out of towns and cities, allotments and commons (`src/world/landuse.ts`, `landStamp.ts`, `sprawl.ts`; props in `src/view/landProps.ts`). Plan: `docs/roadmaps/gnomez-3-world-revamp.md`.

### Online

One desktop browser hosts through `@lawn/mp` (game `gnomez-3`, room code only, 16 players): press Online > Host. Friends join with `?online=join&room=CODE`; phones can join but not host. The host keeps the world: it saves every 60 seconds and on leave to IndexedDB (`?online=resume&room=CODE` loads it again; the days that passed are caught up at the world tier, at most 14, `?catchup=0` turns that off). Far-apart players get their own kernel window (up to 4, then light windows).

### URL parameters

`?seed=N`, `?shape=fenced-basin|...`, `?regions=8` (smaller world), `?hour=N` (pin the time of day), `?weather=fog`, `?speed=N` (kernel ticks per second in play), `?spawn=fresh|takeover|kiln&difficulty=easy|normal|hard` (skip the spawn screen), `?online=join|resume&room=CODE`, `?catchup=0`, `?mode=watch`, `?use=golf|farmland|pasture|suburb|allotments|common` (start at the nearest area with that land use). Test hooks live on `window.__gz3`.

### Balance lab

`npm run sim -w games/gnomez-3 -- --days 5 --seed 1337` runs a world headless and prints the targets (populations, factions, wars per season, coups, danger share) against their ranges. The Lab ML optimizer in Watch has a "GnomeZ 3 targets" objective.

## The forked Dead Grid core

Forked from Dead Grid; the text below documents the kernel as forked.

## Commands

```bash
npm run dev -w games/gnomez-3        # Start Vite dev server on port 5213
npm run build:wasm -w games/gnomez-3 # Recompile assembly/sim.ts -> src/wasm/simBytes.ts
npm run build -w games/gnomez-3      # Type-check + Vite production build
npm test -w games/gnomez-3           # Run Vitest simulation tests
```

## Controls

- **Pan**: Drag (with `Inspect` tool) or Right-Drag anytime, or `WASD` / Arrow keys
- **Paint**: Select `+Zombies`, `+Humans`, `+Animals`, `Airdrop`, or `Clear` and click-drag across the map
- **Zoom**: Mouse wheel (zooms toward cursor) or 2-finger pinch
- **Time Warp**: `Space` (Pause/Resume), `0.1x` / `0.25x` / `0.5x` slow-mo, `1`–`4` (`1x`, `5x`, `15x`, `40x`)
- **Recenter**: `R` or `H`
- **3D view**: `V` or the `3D` button (top right)

## Features

- **256k Agent WASM Kernel** (`assembly/sim.ts`): Zero-heap-allocation fixed linear memory (`32 MB` / `512` pages, set in `scripts/build-wasm.mjs`) supporting `512×512`, `768×768`, and `1024×1024` grids and `262,144` SoA agents.
- **Open World mode** (`src/world/`, `worldMode: 'open'`): a seeded virtual world of up to `64×64` regions (`2048×2048` tiles each, 1 tile = 2 m, about 262 km across). Settlements, a road graph (highway / arterial / street / lane), city blocks and lots, trees (new `TREE` tile), parks, buildings, herds of deer, wolves and boars, and 2D floor plans. The kernel holds one `2048×2048` window that moves in `1024`-tile steps as you walk across the world: agents crossing the edge are handed over (exact records for recently left chunks, synthesised records for the rest), factions and bases are frozen with their chunk and restored when you return. Every chunk gets a population step on a distance-tiered cadence (near chunks every sweep, mid-range every 4th, far every 16th). Chunks outside the window also get full tile-level simulation in rotation: every 4 sweeps the kernel visits one 2×2 block of already-generated chunks for 8 ticks, following a near/mid/far band pattern (`VISIT_PATTERN` in `src/world/stream/visitTiers.ts`), then returns to the camera window (`WindowStreamer.visit`, `docs/roadmaps/gnomez-3-2m-full-sim.md`). Chunks are generated in a Web Worker ahead of the camera. The world map shows the whole world with the window outlined. Classic modes are unchanged.
- **2D Shallow-Water, Terraforming & Farmland**: Water flows downhill based on `ELEVATION + WATER_DEPTH`, floods or drains into new land, and societies cultivate farmland, dig irrigation canals, or build polders/levees (while unmaintained farms/walls/roads revert to wild nature).
- **Natural Disasters**: Organic and spawnable `Wildfire`, `Flash Flood`, `Earthquake`, `Plague`, and `Drought` brushes, plus a `Water` hydrological overlay.
- **Nation-States, Republics & Road Infrastructure**: Societies organically expand territory borders, federate with friendly neighbors into **Republics** (pooling treasury aid and sharing borders), maintain claimed roads, invest late-game materials into new paved highways, and watch unmaintained roads decay back to nature.
- **Topography & Water Styles**: Multi-octave fBm + ridged elevation with 4 water generators (`Coastal Mainland`, `River Valleys`, `Archipelago`, `Arid Basin`) and a `Topography` contour overlay.
- **3 Species, Social Tiers & Children**: Humans (solo, small roving groups, or up to 32 fortified societies), Zombies (Walkers, Runners, Pack Alphas forming hordes), and Wild Animals (Deer, Wolves, Boars). Healthy societies, small groups, and cooperative pairs birth **children** who stay near home, flee zombies, draw rations, and mature into adults.
- **Non-City Solo Stashes & Small Group Bases**: Solo survivors cache supplies in hidden wilderness **stashes** and upgrade them into **hideouts**, while small roving groups establish **group bases** outside cities—storing food, water, gear, and materials, healing members, and risking discovery by raiders or zombie attacks.
- **Reduced Edge Migration**: Zombie edge migration is dialed down (`0.05x` default, 128-tick cadence) so hordes emerge primarily from cities and infections rather than constant map-edge spawns.
- **Real Inventory, Personalities & Prisoner's Dilemma**: Humans carry food, water, gear, meds, and materials, and negotiate daily resource encounters using Cooperation, Bravery, Greed, Trust, and Reputation.
- **Historical Graphs & Scenario Sandbox**: Interactive multi-tab analytics modal (`Populations`, `Social Tiers`, `Prisoner's Dilemma`, `Inventory Avg`, `Nations & Roads`) plus local scenario saving and JSON export/import.
- **Scenario Builder & ML Optimizer Lab (`Lab ML`)**: Run multi-threaded Web Worker `N seeds × M values` 1D sweeps, interactive **2D Phase-Space Heatmaps** (click any cell to inspect/apply), or a WebGPU-accelerated surrogate-assisted evolutionary ML optimizer (`Surrogate-Assisted Evo`, `Adaptive ES (1/5th Rule)`, `LHS Random Exploration`) on `256×256` fast proxy or `512×512` grids against built-in or **Custom Weighted** objectives, with **Pareto Frontier**, **Feature Importance**, session run history, and CSV/JSON export.
- **Emergent Economy & Loot Table Editor (`Economy`)**: Societies compute dynamic supply/demand commodity prices (`Food`, `Water`, `Gear`, `Mats`), generate GDP wealth, and trade across borders; includes an Economy Inspector (macro KPIs, price history chart, society market table), customizable per-biome loot multipliers, and paintable loot area brushes (`City`, `Military`, `Farm`, `Industry`).
