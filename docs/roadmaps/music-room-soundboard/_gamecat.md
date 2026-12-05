## How to write a game catalog file (rules for issues 3-6)
- Export one `SoundboardSound` per distinct one-shot sound effect the game's module can play by itself (e.g. every member of its `SfxName` union, every key of its `sfx` object, every recipe id). Read the module to find the full list; include all of them, not a sample.
- `id`: `<game folder>:<sound name>` in kebab-case. `group`: game folder name. `groupName`: the game's `<title>` from `games/<game>/index.html`. `title`: a short human name ('coinPickup' → 'Coin pickup'). `icon`: one fitting emoji (optional, but nice).
- `load()` imports the module lazily, so nothing of the game loads until a tile is pressed. Pattern (paths are relative to `games/music-room/src/soundboard/`, so `../../../<game>/src/...`):
```ts
type GolfAudio = typeof import('../../../gnome-golf/src/audio');
const golf = (name: Parameters<GolfAudio['sfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../gnome-golf/src/audio').then((m) => {
    m.startAudio();               // whatever unlock/init the module needs; load() runs inside a click
    return () => m.sfx(name);
  });
```
  Wrap the trigger body in try/catch so it never throws. Keep a static import of types only (`import type`, `typeof import(...)`); never a static value import of another game's file.
- Leave out: music, songs, looping or continuous sounds (engines, ambience, rain, rolls), speech/TTS/announcers, and anything that needs live game state (a `Ctx`, `SimState`, `Game`, a Phaser scene) to play. If a module offers no standalone one-shots, or importing it breaks `npx tsc --noEmit -p games/music-room` (e.g. it needs `vite/client` types or imports Phaser/three at top level with side effects), skip that game.
- A module that needs an init function with a harmless argument (e.g. a volume store from `@arcade/volume`: `createVolumeStore()`) is fine; create it once inside load and cache it in a module-level variable.
- At the top of your file, a comment: which games are included and which were skipped, with a one-line reason each.
- Do not edit the other games' files, `catalog.ts`, `types.ts` or `panel.ts`.

## Done when (issues 3-6)
- `npx tsc --noEmit -p games/music-room` has no error in your file.
- `npm test -w games/music-room` passes.
- Every game listed in your issue is either in your array or named in the skip comment with a reason.
