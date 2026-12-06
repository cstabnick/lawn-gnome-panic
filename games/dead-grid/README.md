# Dead Grid

A WebAssembly-core post-apocalyptic society simulator sandbox inspired by *DayZ*. Up to `262,144` (256k) humans, zombies, and wild animals roam, scavenge, hunt, play Prisoner's Dilemma resource encounters, form small groups or fortified societies, and battle across `512×512`, `768×768`, or `1024×1024` topographic worlds.

## Commands

```bash
npm run dev -w games/dead-grid        # Start Vite dev server on port 5209
npm run build:wasm -w games/dead-grid # Recompile assembly/sim.ts -> src/wasm/simBytes.ts
npm run build -w games/dead-grid      # Type-check + Vite production build
npm test -w games/dead-grid           # Run Vitest simulation tests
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
- **Open World mode** (`src/world/`, `worldMode: 'open'`): a seeded virtual world of up to `64×64` regions (`2048×2048` tiles each, 1 tile = 2 m, about 262 km across). Settlements, a road graph (highway / arterial / street / lane), city blocks and lots, trees (new `TREE` tile), parks, buildings, herds of deer, wolves and boars, and 2D floor plans. The kernel holds one `2048×2048` window that moves in `1024`-tile steps as you walk across the world: agents crossing the edge are handed over (exact records for recently left chunks, synthesised records for the rest), factions and bases are frozen with their chunk and restored when you return. Every chunk gets a population step on a distance-tiered cadence (near chunks every sweep, mid-range every 4th, far every 16th). Chunks outside the window also get full tile-level simulation in rotation: every 4 sweeps the kernel visits one 2×2 block of already-generated chunks for 8 ticks, following a near/mid/far band pattern (`VISIT_PATTERN` in `src/world/stream/visitTiers.ts`), then returns to the camera window (`WindowStreamer.visit`, `docs/roadmaps/dead-grid-2m-full-sim.md`). Chunks are generated in a Web Worker ahead of the camera. The world map shows the whole world with the window outlined. Classic modes are unchanged.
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
