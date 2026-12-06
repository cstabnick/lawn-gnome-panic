# Dead Grid: next features (planning)

Scope: `games/dead-grid`, Open World mode and the classic sim. Every feature below has to work
in unloaded chunks too: nations, bases, herds and tamed animals persist across window moves,
visits and cold summaries.

## Constraints (apply to every epic)

- World size stays 128×128 chunks (262 km at 2 m). Window stays 2048². Visits stay the
  degraded-rotation design from PR #415.
- Persistence rule: any state that exists in the loaded window must survive eviction. The store
  holds it as warm records, deltas, or cold summary counts. A test must show population and
  state totals are conserved across shift, visit and restore.
- Kernel memory: the WASM layout is fixed (`assembly/sim.ts` offsets are copied into
  `kernelStream.ts`; `kernelLayout.test.ts` checks them). Any new kernel plane or table means
  changing both files and rebuilding (`npm run build:wasm -w games/dead-grid`).
- Lore: names and item text go through `docs/lore/` (`npm run lore -- find <word>`).
- Prefabs: new items, weapons, containers and props go through `@lawn/prefabs` rules.
- Mobile: any new UI gets touch targets of at least 44 px and a 390×844 check.

## Requirements (from the user, in order)

1. **Territorial expansion.** Nations claim more land over time. War becomes more interesting:
   claims shift on conquest, borders move, and claim pressure drives war.
2. **Render more tiles at once.** Larger on-screen tile budget in the 2D view (more cells per
   frame, or cached tiles for unchanged regions).
3. **3D renderer for simplified world views.** A low-detail 3D view of the world (terrain
   heightfield, claims colored, bases and settlements as simple blocks). Shares the sim, not the
   tile renderer. Uses the 3D rules in `docs/rendering.md` (no z-fighting, `flatLayer`).
4. **Bridges.** A tile type (or a placed structure) that crosses water. Pathing and roads use it.
5. **Industry and weapons.** Weapon manufacturing. Gunpowder needs a chemical process; ammo
   canisters and metal parts need a metal process. Hard: requires a high-tier industrial city, or
   cooperation between several bases or nations.
6. **Herd and pack behaviour.** Animals herd (deer) or pack (wolves, boars) rather than move
   alone.
7. **Animal taming and industry.** Taming with professions and skills. Trade, and supporting
   industry, to manage tamed animals.

## Shape

| Epic | Items | Depends on | Notes |
|---|---|---|---|
| E0 | Persistence test harness | none | Foundation. Used by every later epic. |
| E1 | Territory expansion (1, 5 partly) | E0 | Kernel claim rules, republic growth. |
| E2 | Animal herds and packs (6) | E0 | Kernel flocking, group behaviour. |
| E3 | Bridges (4) | E0 | Tile type, pathing, roads. |
| E4 | Industry chain (5) | E1 | Needs claims and bases. Chemical and metal processes. |
| E5 | Taming, trade and skills (7) | E2 | Needs herds and industry. |
| E6 | Rendering: tile budget (2) and 3D view (3) | E0 | Independent of the sim. Can run in parallel with E1-E5. |

Epics E1, E2, E3 and E6 can run in parallel after E0. E4 waits for E1. E5 waits for E2 and E4.

## Epic E0: persistence harness

- Add `src/sim/persistence.test.ts`: run a population scenario, shift the window, visit, restore,
  and assert that total humans, zombies, animals, bases, factions and republics are unchanged
  (within the expected rounding of summaries).
- Done when: the test passes on the current code, so later epics extend it instead of finding a
  gap.

## Epics E1-E6

Each epic gets its own issue file once E0 passes. The plan for each:

- **E1 territory.** Kernel: a republic claims tiles adjacent to its border, weighted by
  population and wealth, and loses them when a rival with more pressure takes them. War is a
  claim contest. Persist claims in the delta (already in `claim`).
- **E2 herds.** Kernel: deer and wolves get a group id; wolves pack-hunt (move to the herd
  centroid); boars and deer herd (cohesion and alignment). Group records already exist
  (`GRP_ACTIVE`).
- **E3 bridges.** New tile kind `BRIDGE` over water with a crossing rule. Roads route across it.
  Needs a kernel tile constant and a `tiles.ts` entry.
- **E4 industry.** Processes: gunpowder from charcoal, sulphur and saltpetre (chemical process
  at an industrial base tier); ammo canisters from metal stock (metal process). Gated by base
  tier. Lore for item names.
- **E5 taming.** Tamed animals join a base's roster and work for it (haulage, guarding).
  Professions and skills per gnome: taming, handling, trading. Trade routes between bases.
- **E6 rendering.** Tile budget: measure the current per-frame tile count, then raise it (cached
  tiles for unchanged regions). 3D view: a second canvas or a three.js view using the sim's
  claims and bases, low detail.

## Out of scope for this plan

- Multiplayer for these features.
- Real-time simulation of every tile every tick (not possible at this world size; see
  `docs/roadmaps/dead-grid-2m-full-sim.md`).
