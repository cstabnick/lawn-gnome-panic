Epic: 1 Soundboard
Depends on: none
Also read: docs/roadmaps/music-room-soundboard/_env.md (environment + contract).

## Goal
`games/music-room/src/soundboard/panel.ts` shows the Gnome Soundboard: a grid of big tap-friendly sound tiles grouped by game, campy set first and open, with search, a "Play for the room" toggle and a line showing who just played what.

## Read first
- games/music-room/src/soundboard/panel.ts: the stub. Keep `Soundboard` and `createSoundboard` signatures exactly.
- games/music-room/src/soundboard/types.ts: `SoundboardSound`, `CAMPY_GROUP`, `SHARE_KEY`.
- games/music-room/src/jukebox/panel.ts: copy its look and structure (CSS string injected once, `el()` helper, `<details>` groups with `<summary>`, search input, colours #1b1420/#2a1f30/#3d2f47/#5a4a66/#f4ecdf/#ffd54f, 44px min targets, safe-area padding). Do not import from it; write your own.

## Change
- games/music-room/src/soundboard/panel.ts only. Implement `createSoundboard(parent, sounds)`:
  - Append ONE container `<section id="mr-soundboard" aria-label="Gnome Soundboard">` to `parent` (never restyle `parent`). Inject a `<style id="mr-soundboard-style">` once. All selectors under `#mr-soundboard`.
  - Header: `<h2>` "Gnome Soundboard", a count ("N sounds"), a search `<input type="search" placeholder="Search sounds">` (font-size 16px so iOS does not zoom), and a toggle button "Play for the room" with `aria-pressed`, state read from / saved to `localStorage[SHARE_KEY]` ('1' default on, '0' off; wrap storage in try/catch).
  - A status line `<div class="mr-sb-now" aria-live="polite">` (empty → hidden) for "You played X" / "<who> played X" (who's name coloured with `color`, `#rrggbb` from the number). Clears after 3 s.
  - Groups: one `<details>` per `group`, in first-appearance order of `sounds`; summary = groupName + count. The `CAMPY_GROUP` group is `open` by default; the rest closed. While the search has text, show only matching tiles (case-insensitive on title and groupName), open every group with a match, hide empty groups; clear search restores.
  - Tiles: `<button class="mr-sb-tile">` in a CSS grid `grid-template-columns: repeat(auto-fill, minmax(104px, 1fr))`, min-height 64px, icon (or '🔊' when none) above the title, title wraps (`overflow-wrap:anywhere`). `touch-action: manipulation`.
  - Pressing a tile: call `trigger(sound)` (below); flash the tile (add class `mr-sb-hit` for 250 ms: yellow border/background), set status "You played <title>", then call every `onPlay` listener with `(sound, shareOn)`.
  - `trigger(sound)`: a `Map<string, Promise<SoundTrigger>>` caches `sound.load()` per id. Await it and call the trigger inside try/catch. On load failure: tile gets `disabled`, title attribute "Could not load", class `mr-sb-broken` (opacity .45), and the cache entry is kept so it is not retried. Do not call onPlay for a failed load.
  - `playRemote(id, who, color)`: find the sound by id (ignore unknown), trigger it, flash its tile, status "<who> played <title>". No onPlay call.
  - Keyboard: tiles are buttons, so Enter/Space work. Do NOT add global key listeners (main.ts owns the keyboard for instruments). Inside the search input, keys must not reach the instruments: main.ts already ignores INPUT targets, nothing to do.
  - Layout: section full width, padding 16px, `padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px))`, border-top like the jukebox. Fits a 390 px wide portrait phone without horizontal scroll.

## Contract (keep exactly)
```ts
export interface Soundboard {
  onPlay(fn: (sound: SoundboardSound, shared: boolean) => void): void;
  playRemote(id: string, who: string, color: number): void;
}
export function createSoundboard(parent: HTMLElement, sounds: readonly SoundboardSound[]): Soundboard;
```

## Done when
- `npx tsc --noEmit -p games/music-room` has no error in panel.ts.
- `npm test -w games/music-room` passes.

## Out of scope
Every other file (main.ts, catalogs, types.ts, jukebox).
