Epic: 1 Jukebox
Depends on: none

## Environment
Repo root: /Users/connor/Documents/lawn-gnome-panic/.claude/worktrees/music-room-jukebox (a git worktree; run everything
from there, never cd to another checkout). macOS, `node_modules` is installed. Other workers are filling
`catalogShared.ts`, `catalogLocal.ts` and `render.ts` in `games/music-room/src/jukebox/` at the same time: touch only
`panel.ts`. Repo rules: UI modules append their own container to the shared `#ui` element and never restyle or hide
`#ui`; every game plays on a phone (44 px touch targets, no hover-only UI, fits 390x844 portrait and landscape).
Do not commit.

## Goal
A Jukebox section under the jam stations: every song from every game grouped by game, a search box, Play/Stop for
each song, and a Download (WAV) button with a length picker.

## Read first
- `games/music-room/src/jukebox/types.ts`: `JukeboxSong`, `RENDER_LENGTHS`, `DEFAULT_RENDER_SECONDS`, `JUKEBOX_MUTE_KEY`.
- `games/music-room/src/jukebox/render.ts`: `renderWav(build, seconds): Promise<Blob>`, `downloadBlob(blob, filename)`,
  `wavFileName(gameName, title)` (being implemented in parallel; the signatures are final).
- `games/music-room/src/stage.ts` lines 1-60: the look to match (style injected once into `<head>` with an id, `mr-`
  class prefix, colours #1b1420 / #2a1f30 / #3d2f47 / #f4ecdf / accent #ffd54f, 10-14 px radii).
- `games/music-room/src/main.ts`: already calls `createJukebox(ui, SONGS)` after the stage; key presses in INPUT
  elements are ignored by the jam, so the search box is safe.

## Change
- `games/music-room/src/jukebox/panel.ts`: implement `createJukebox(parent, songs)` (keep the signature):
  - Inject a `<style id="mr-jukebox-style">` once. Append one `<section id="mr-jukebox">` to `parent`.
  - Header: "Jukebox", a count ("<n> songs from <m> games"), a search `<input type="search">` filtering by title,
    note or game name (case-insensitive), and a length `<select>` from `RENDER_LENGTHS` (labels "1 min", "2 min", ...,
    default `DEFAULT_RENDER_SECONDS`) used for downloads.
  - Now-playing bar: "Now playing: <title> (<gameName>)" and a Stop button; hidden when nothing plays.
  - Body: one collapsible group per game (`<details>`, first group open), in the order `songs` is given; each row shows
    title, note (dimmer), a Play/Stop toggle button and a Download button (min 44x44 px each).
  - Play: `import { playSong, stopSong, setMuteKey } from '@lawn/music'`. Call `setMuteKey(JUKEBOX_MUTE_KEY)` once at
    creation. On Play: mark the row loading, `const build = await song.load()`, ignore the result if another song was
    picked meanwhile, then `playSong(build)`, highlight the row and update the bar. Pressing the playing row (or the
    bar's Stop) calls `stopSong()`. Only one song plays at a time.
  - Download: stop live playback first (`stopSong()`; offline rendering and the live transport must not overlap),
    disable the button and show "Rendering... " with the length; `const blob = await renderWav(await song.load(), seconds)`,
    then `downloadBlob(blob, wavFileName(song.gameName, song.title))`. Only one render at a time (disable the other
    Download buttons while it runs). On error, `console.warn` and show "Could not render" on that row for 3 s.
    Wrap play errors the same way; the jam must never break.
  - Layout: full width under the stations, padding 16px, rows wrap on narrow screens, the list scrolls inside the page
    (no fixed heights that clip on phones), `padding-bottom: env(safe-area-inset-bottom)`.
  - Keep it framework-free DOM code like `stage.ts`.

## Contract (keep exactly)
```ts
export function createJukebox(parent: HTMLElement, songs: readonly JukeboxSong[]): void;
```

## Done when
- `npx tsc --noEmit -p games/music-room` passes.
- Only `panel.ts` changed.

## Out of scope
`catalogShared.ts`, `catalogLocal.ts`, `render.ts`, `catalog.ts`, `main.ts`, `types.ts`, `stage.ts`, `index.html`, `packages/`.
