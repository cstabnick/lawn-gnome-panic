Epic: 1 Jukebox
Depends on: none

## Environment
Repo root: /Users/connor/Documents/lawn-gnome-panic/.claude/worktrees/music-room-jukebox (a git worktree; run everything
from there, never cd to another checkout). macOS, `node_modules` is installed. Other workers are editing other files in
`games/music-room/src/jukebox/` at the same time: touch only the file this issue owns. Do not commit.

## Goal
`renderWav(build, seconds)` renders any `@lawn/music` song offline to a stereo 48 kHz 16-bit WAV blob, and
`downloadBlob` saves it.

## Read first
- `games/music-room/src/jukebox/render.ts`: the stub with the final signatures.
- `packages/music/tools/analyze.mjs` lines 100-125: the working offline render to follow:
  ```js
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const buffer = await Tone.Offline(({ transport }) => {
    const out = keep(new Tone.Volume(-12).toDestination());
    builder(Tone, keep, out);
    transport.start(0);
  }, durationS, 2, 48000);
  for (const d of disposables) { try { d.dispose(); } catch {} }
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const wav = encodeWav(left, right, buffer.sampleRate);
  ```
- `packages/music/src/engine.ts` lines 15-25: `Tone`, `Keep`, `SongBuilder` types.

## Change
- `games/music-room/src/jukebox/render.ts`:
  - `renderWav(build: SongBuilder, seconds: number): Promise<Blob>`: `const T = await import('tone')`, then the render
    above with `T` in place of `Tone` (cast `T as unknown as Tone` for the builder if the namespace type needs it;
    `Tone` is the type exported from `@lawn/music`). The buffer `Tone.Offline` resolves to is a `ToneAudioBuffer`: use
    `getChannelData(0)` / `numberOfChannels` / `sampleRate` (check the Tone 15 types under
    `node_modules/tone/build/esm/core/context/`). Encode with `import { encodeWav } from '@lawn/music'` (returns
    `Uint8Array`) and return `new Blob([wav], { type: 'audio/wav' })`. Dispose everything in `finally`. No peak
    normalisation. -12 dB like the analyzer is fine; -6 dB is acceptable if the result is quiet.
  - `downloadBlob(blob, filename)`: `URL.createObjectURL`, a temporary `<a download>` appended to `document.body`,
    `.click()`, remove it, `URL.revokeObjectURL` in a `setTimeout(..., 1000)`.
  - `wavFileName(gameName, title)`: keep the signature; strip characters invalid in file names (`/\?%*:|"<>`),
    collapse spaces, keep it readable: 'Club Gnome - Fountain Folk.wav'.
- No test file (this game has no test runner). No DOM access at import time.

## Contract (keep exactly)
```ts
export async function renderWav(build: SongBuilder, seconds: number): Promise<Blob>;
export function downloadBlob(blob: Blob, filename: string): void;
export function wavFileName(gameName: string, title: string): string;
```

## Done when
- `npx tsc --noEmit -p games/music-room` passes.
- Only `render.ts` changed.

## Out of scope
`catalogShared.ts`, `catalogLocal.ts`, `panel.ts`, `catalog.ts`, `main.ts`, `types.ts`, `packages/` (encodeWav is already exported).
