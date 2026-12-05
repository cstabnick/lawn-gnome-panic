Epic: 1 Soundboard
Depends on: none
Also read: docs/roadmaps/music-room-soundboard/_env.md (environment).

## Goal
Four Music Room soundboard achievements exist in `packages/achievements/src/catalog.ts`, each with its own cosmetic reward prefab. games/music-room/src/main.ts already calls them (do not edit it):
- `achievements.unlock('music-room-first-honk')` on any soundboard press
- `achievements.increment('music-room-sound-collector')` once per different sound ever pressed
- `achievements.unlock('music-room-camp-counselor')` when every Campy Classics sound has been pressed
- `achievements.increment('music-room-heckler')` per press relayed to an online room

## Read first
- packages/achievements/README.md (rules: every reward prefab unique to its achievement, matching `wear-*` use tag for the slot).
- packages/achievements/src/catalog.ts (format; search for an existing game's block, e.g. 'gnome-golf') and src/types.ts.
- packages/prefabs/README.md and docs/roadmaps/prefab-library/_common.md (how to add a PrefabDef), and docs/cosmetics.md (inventory of rewards already taken).

## Change
- packages/achievements/src/catalog.ts: add, with `game: 'music-room'`, `gameTitle: 'Music Room'`:
  - music-room-first-honk, title 'First Honk', description 'Play a sound on the Gnome Soundboard.', reward slot 'head'.
  - music-room-sound-collector, title 'Sound Collector', description 'Play 25 different soundboard sounds.', `target: 25`, reward slot 'neck'.
  - music-room-camp-counselor, title 'Camp Counselor', description 'Play every Campy Classic.', reward slot 'hand', `exclusive: true`.
  - music-room-heckler, title 'Heckler', description 'Play 10 soundboard sounds for an online room.', `target: 10`, reward slot 'back'.
- Rewards: reuse an unused prefab that fits the theme (search packages/prefabs/src/catalog for kazoo, horn, trumpet, bell, megaphone, whistle, record, party, banner) if `npm test -w packages/achievements` accepts it as unused; otherwise add new PrefabDefs (e.g. 'party-kazoo' hand, 'novelty-party-hat' head, 'whistle-lanyard' neck, 'boombox-pack' back) to the right cosmetics file in packages/prefabs/src/catalog/ following _common.md, then also add them to docs/cosmetics.md if that file lists rewards.
- If docs/cosmetics.md lists every achievement reward, add these four rows.

## Done when
- `npm test -w packages/achievements` passes.
- `npm test -w packages/prefabs` passes (if you added prefabs).

## Out of scope
games/** (all of it), packages other than achievements and prefabs.
