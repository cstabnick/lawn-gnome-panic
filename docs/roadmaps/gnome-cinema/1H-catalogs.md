Epic: 1 Trailer
Depends on: none
Port: none

## Environment
Repo root `/home/user/lawn-gnome-panic` (Linux, node on PATH, packages installed: never `npm install`). Other workers
are editing files under `games/gnome-cinema` at the same time; you touch none of them. Never commit.

## Goal
The new game Gnomeplex Cinema (`games/gnome-cinema`, it plays a trailer for Gnome Theft Auto) gets its three
achievements, each with a new cosmetic reward prefab. The game already calls them by these ids:
`cinema-opening-night` (unlock: watched the trailer to the end), `cinema-encore` (increment once per full showing,
target 3), `cinema-walkout` (unlock: pressed Skip).

## Read first
- `packages/achievements/README.md`: "Adding achievements for a new game" (rules: every reward prefab unique, matching
  `wear-*` / `hold` use tag).
- `packages/achievements/src/catalog.ts`: look at the `gta-pilot` entry (~line 545) for the shape; append to the end of
  `ACHIEVEMENTS` (the array closes at the last `];`).
- `docs/roadmaps/prefab-library/_common.md`: the rules for a `PrefabDef`.
- `packages/prefabs/src/catalog/gta-pardonlin-gear.ts`: `painters-beret` (a `wear-head` example, ~line 233) and
  `cello-case` (a `wear-back` example, ~line 255); `packages/prefabs/src/catalog/tools.ts` `golden-putter` (~line 325,
  a `hold` example with `grip`).
- `packages/prefabs/src/catalog/index.ts`: how a catalog file is imported and spread (e.g. `HEDGE_PROTOCOL`).

## Change
- `packages/prefabs/src/catalog/gnome-cinema.ts` (new): `export const GNOME_CINEMA: readonly PrefabDef[]` with three
  prefabs, each with `about`, 5 `examine` lines in the repo's style (one plain description, a gnome saying, a tip, a
  joke, an odd detail; gnomes are fired clay; nothing gets wet or bloody), `tags`, `emoji: []`:
  - `usher-cap`: `category: 'armor'`, `uses: ['wear-head']`: a cinema usher's pillbox cap, deep red (tint 0x8a1a22)
    with a gold band and a tiny gold chin strap; sized like `painters-beret` (radius ~0.11).
  - `popcorn-bucket`: `uses: ['hold']`, `category: 'consumable'` or `'tool'` (whichever the catalog uses for held
    snacks; check `consumables.ts`), a red-and-white striped bucket (alternate thin cylinder rings or vertical box
    stripes) heaped with popcorn (cluster of small cream balls), about 0.16 tall, with a `grip`.
  - `film-reel-pack`: `uses: ['wear-back']`, two silver film reels (flat cylinders with 5 dark holes each) stacked on a
    small strap backpack, with a loop of dark film strip; sized like `cello-case`'s footprint but much smaller.
- `packages/prefabs/src/catalog/index.ts`: import and spread `GNOME_CINEMA` like the others.
- `packages/achievements/src/catalog.ts`: append three defs with `game: 'gnome-cinema'`, `gameTitle: 'Gnomeplex Cinema'`:
  - `cinema-opening-night`: title "Opening Night", description "Watch the Gnome Theft Auto trailer all the way to the
    end.", reward `{ slot: 'head', prefabId: 'usher-cap', label: 'Usher Cap' }`.
  - `cinema-encore`: title "Encore!", description "Watch the trailer to the end three times.", `target: 3`, reward
    `{ slot: 'hand', prefabId: 'popcorn-bucket', label: 'Popcorn Bucket' }`.
  - `cinema-walkout`: title "Walked Out", description "Skip the trailer. Everyone's a critic.", reward
    `{ slot: 'back', prefabId: 'film-reel-pack', label: 'Film Reel Pack' }`.

## Done when
- `npm test -w packages/prefabs` passes.
- `npm test -w packages/achievements` passes.
- `npm test -w packages/gnome` passes (gear clearance).

## Out of scope
Everything under `games/`. Other catalog files except `index.ts`.
