Epic: 1 (Hedge Protocol foundation fill)
Depends on: none

## Environment (same for every issue)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`: Vite + TypeScript + three.js 0.187, an original top-down stealth game. The player's
  gnome sneaks into the New Neighbours' yard, held by a military gnome outfit called **the Neatline** (Commandant Sodwell),
  to stop the **Lawnstrider**, a two-legged walking lawn mower that can step over any fence.
- All shared types are in `games/hedge-protocol/src/types.ts`, tuning numbers in `src/config.ts`, grid helpers in
  `src/sim/grid.ts`, the cast in `src/cast.ts`, the cutscene format in `src/cutscene/script.ts`. Read them; do not edit
  them (the planner owns them). `src/app.ts` wires everything; do not edit it either.
- Every other module exists as a STUB with its final exported signature. Twelve other workers are filling the other
  stubs at the same time. Edit ONLY the files this issue lists. Keep every exported signature of your file exactly as the
  stub has it (you may add exports).
- Check your work with `npx tsc --noEmit -p games/hedge-protocol` from the repo root (safe while others edit). If it
  fails ONLY in a file you do not own, ignore that error and say so in your report. If your issue adds a test, run it
  with `npx vitest run <path>` from `games/hedge-protocol`. Do not run `vite build`, do not start a dev server, do not commit.
- Simulation files (`src/sim/*`) are pure: no three.js, no DOM, no `window`.
- Mobile matters: every UI target at least 44 px, works in a 390x844 portrait viewport, respects
  `env(safe-area-inset-*)`. UI modules append their own container to the `ui` element they are given; never restyle or
  hide `#ui` itself.
- All names, story and dialogue are original. Do not reference other video games or their characters.


## Goal
The props and gear Hedge Protocol needs exist as `@lawn/prefabs`, its achievements exist with cosmetic rewards, and
`games/hedge-protocol/src/achievements.ts` unlocks them from game events.

## Read first
- `docs/roadmaps/prefab-library/_common.md` (from "## What a prefab is" to the end): the modelling rules.
  Ignore its "Environment" section (wrong path); use this repo.
- `packages/prefabs/src/types.ts`, `packages/prefabs/src/palette.ts`, `packages/prefabs/src/catalog/cosmetics-head-b.ts`
  (a finished example with the examine voice), `packages/prefabs/src/catalog/index.ts` (register new files there).
- `packages/achievements/README.md` and the "Gnome Souls" block in `packages/achievements/src/catalog.ts` (search `---- Gnome Souls`).
- `games/hedge-protocol/src/types.ts`: `GameEvent`, `World.stats`. `games/hedge-protocol/src/achievements.ts`: the stub.

## Change
- New `packages/prefabs/src/catalog/hedge-protocol.ts` exporting `HEDGE_PROTOCOL: PrefabDef[]`, registered in
  `catalog/index.ts` (append near the end). Every item original, garden-scale, gnome-made, in the style of the example
  (tags, `about` starting "Hedge Protocol: ...", 5 `examine` lines). Ids and uses exactly:
  - `hp-balaclava` — 'Infiltration Mask', armor, `['wear-head']`: a snug black knitted hood with an eye slit (dark
    knit ball scaled to a head cap, a dark band with a lighter slit stripe at the front). Must sit on the head like the
    other wear-head items (size like 'brick-beret' but taller and rounder, ~0.32 wide).
  - `hp-turf-helmet` — 'Turf Trooper Helmet', armor, `['wear-head']`: olive-drab rounded army helmet with a rim, a
    strap and a small grass-sprig badge.
  - `hp-keycard` — 'Shed Keycard', trinket/document, `['place']` (a pickup): a small yellow card with a stripe and a clip, standing on edge or lying flat.
  - `hp-pebble-pouch` — 'Pebble Pouch', `['place']`: a little drawstring pouch with three grey pebbles spilling out.
  - `hp-glaze-ration` — 'Glaze Ration', consumable `['place']` (heals chips): a small tin of glaze with a brush.
  - `hp-security-cam` — 'Neatline Security Camera', prop `['place']`: a boxy camera with a lens and a red light (glow),
    on a short bracket; the lens faces +z.
  - Rewards (each unique, not used by any other achievement): `hp-ornament-medal` (neck, `['wear-neck']`: a ribbon
    with a little ceramic ornament gnome medal), `hp-pebble-sling` (hand, `['hold']` with `grip`: a forked-twig slingshot
    with a rubber band), `hp-mower-cog-cape` (back, `['wear-back']`: a short olive cape pinned with a mower cog clasp),
    `hp-ghost-hood` (head, `['wear-head']`: a mossy green sneaking hood with leaves sewn on).
  - `npm test -w packages/prefabs` must pass (it checks sizes, grounding, grips, wear fit). Also run
    `npm test -w packages/gnome` (gear clearance for wear-neck items).
- `packages/achievements/src/catalog.ts`: a `// ---- Hedge Protocol ----` block, `game: 'hedge-protocol'`,
  `gameTitle: 'Hedge Protocol'`, ids:
  - `hedge-protocol-ashore` 'Hat Back On' — finish The Culvert. No reward.
  - `hedge-protocol-ghost` 'Garden Ghost' — clear a stage with no alerts. Reward head `hp-ghost-hood`.
  - `hedge-protocol-ornament` 'Just a Statue' — fool troopers 10 times by standing still as an ornament (`target: 10`). Reward neck `hp-ornament-medal`.
  - `hedge-protocol-bonk` 'Lights Out' — bonk 25 troopers (`target: 25`). Reward hand `hp-pebble-sling`.
  - `hedge-protocol-lawnstrider` 'Uncut' — topple the Lawnstrider. Reward back `hp-mower-cog-cape`.
  - `hedge-protocol-perfect` 'Nobody Saw a Thing' — finish the whole mission with no alerts. Reward head
    `hp-balaclava`, `exclusive: true`.
  `npm test -w packages/achievements` must pass.
- `games/hedge-protocol/src/achievements.ts`: `createTrophies(ui)` creates `createAchievementTracker({ game:
  'hedge-protocol', ui })` (from '@lawn/achievements') and implements: `onEvent(e, world)`: 'ornamentDodge' →
  `increment('hedge-protocol-ornament')`; 'bonk' → `increment('hedge-protocol-bonk')`; 'bossDown' →
  `unlock('hedge-protocol-lawnstrider')`. `stageCleared(world)`: drain → unlock 'hedge-protocol-ashore';
  `world.stats.alerts === 0` → unlock 'hedge-protocol-ghost'. `gameCleared(totals)`: alerts 0 → unlock
  'hedge-protocol-perfect'. Calls are async; use `void` and never throw (wrap in try/catch).

## Contract
`interface Trophies { onEvent(e: GameEvent, world: World): void; stageCleared(world: World): void; gameCleared(totals: { alerts: number }): void }`,
`createTrophies(ui: HTMLElement): Trophies`. Prefab ids exactly as listed (other workers load them by id right now).

## Done when
- `npm test -w packages/prefabs`, `npm test -w packages/gnome` and `npm test -w packages/achievements` pass (run from repo root).
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
Every other file in `games/hedge-protocol`, other catalog files (only `catalog/index.ts` gets one import + spread line).
