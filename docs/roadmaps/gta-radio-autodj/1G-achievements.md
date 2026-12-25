Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
Two new Gnome Theft Auto radio achievements, each with a new cosmetic gear reward.

## Read first
- `packages/achievements/README.md` and `packages/achievements/src/catalog.ts` (search `gta-pl-adagio` for the GTA entry style).
- `packages/prefabs/README.md`, `docs/roadmaps/prefab-library/_common.md` (prefab rules), and `packages/prefabs/src/catalog/gta-campus-gear.ts` (a small GTA wearable file to copy the shape of `wear-head` / `hold` items).

## Change
- `packages/prefabs/src/catalog/gta-radio-gear.ts` (new), registered wherever the catalog index lists files (check how `gta-campus-gear.ts` is registered and do the same):
  - `crackle-crystal-set`: "Crackle Crystal Set", a little hand-held crystal radio (wooden base, copper coil, a bent wire aerial, a cat's-whisker arm), `category: 'tool'`, `uses: ['hold']`.
  - `cue-headphones`: "Cue Headphones", DJ headphones worn with one cup pushed back (band, two cups, a coiled lead), `category: 'armor'`, `uses: ['wear-head']`.
- `packages/achievements/src/catalog.ts`: next to `gta-pl-adagio`, add
  - `{ id: 'gta-radio-static', game: 'gnome-theft-auto', gameTitle: 'Gnome Theft Auto', title: 'Bad Reception', description: 'Keep the radio on through thirty seconds of static while badly hurt.', reward: { slot: 'hand', prefabId: 'crackle-crystal-set', label: 'Crackle Crystal Set' } }`
  - `{ id: 'gta-radio-mixes', game: 'gnome-theft-auto', gameTitle: 'Gnome Theft Auto', title: 'Seamless', description: 'Hear the Turfton FM auto-DJ mix ten songs into each other from behind the wheel.', target: 10, reward: { slot: 'head', prefabId: 'cue-headphones', label: 'Cue Headphones' } }`
  (the game already calls `unlock('gta-radio-static')` and `increment('gta-radio-mixes')`).

## Done when
- `npm test -w packages/prefabs` and `npm test -w packages/achievements` pass.

## Out of scope
Everything under `games/`.
