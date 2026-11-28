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
`games/hedge-protocol/src/ui/menus.ts` (title, mission failed, stage clear, pause, ending screens) and
`games/hedge-protocol/src/ui/radio.ts` (the radio-call panel with two talking heads).

## Read first
- `games/hedge-protocol/src/ui/menus.ts` and `src/ui/radio.ts`: the stubs (keep every exported signature).
- `games/hedge-protocol/src/radio/calls.ts`: `RadioCall`, `RadioLine` (another worker writes the calls).
- `games/hedge-protocol/src/cast.ts`: `CAST` (name, role, color, voice, look), `castName(id)`, `castLook(id)`.
- `games/hedge-protocol/src/audio.ts`: `Audio.say(text, voice, { phone: true })` returns seconds; `sfx('select')`; `stopVoice()`.
- `games/hedge-protocol/src/types.ts`: `InputState` (advancePressed, skipPressed), `World.stats`, `StageDef`.
- `packages/gnome/src/model.ts` line ~106 `createGnomeModel(look)` and `packages/volume` (`createVolumeButton(el, store)`; get the store with `createVolumeStore()` from '@arcade/volume').

## Change
`src/ui/menus.ts` — every screen is a full-screen overlay `div` appended to `ui` with `pointer-events: auto`, removed
when its promise resolves. Buttons are real `<button>`s, min 48 px tall, keyboard reachable (Enter/Space activate the
focused one, arrow keys move focus, first button focused). Style: black/dark-green, monospace, scanlines (a repeating
linear-gradient overlay), green glow text. Safe-area padding. Fits 390x844 and landscape phones.
- `showTitle(ui, canContinue)`: big title "HEDGE PROTOCOL", tagline "Tactical Lawn Ornament Action", a slowly drifting
  hedge silhouette (CSS only), buttons NEW MISSION and (if canContinue) CONTINUE, a volume button
  (`createVolumeButton(el, createVolumeStore())`) in a corner, and a footer line with controls: "Move WASD/stick ·
  Crawl C · Still Q (hold) · Bonk/Use E · Throw F · Radio R · Pause Esc". Resolves `{ action: 'new' | 'continue' }`.
- `showMissionFailed(ui)`: red "MISSION FAILED", a random short quip from 4-5 dry one-liners (e.g. "Cracked, not
  shattered. Glue up and go again."), buttons CONTINUE (→ 'retry') and QUIT TO TITLE (→ 'title').
- `showStageClear(ui, world, next)`: "AREA CLEAR", the stage title, stats (time mm:ss, alerts, bonks, ornament
  dodges) and a rank: 0 alerts = "GHOST", 1-2 = "HEDGEHOG", more = "GARDEN HOSE"; "Next: <next.title>"; button
  PROCEED (or auto after 6 s).
- `showPause(ui)`: "PAUSED" with RESUME / QUIT TO TITLE; Esc also resumes.
- `showEnding(ui, totals)`: credits-style roll: "MISSION COMPLETE", totals (time, alerts, bonks), a few lines of
  thanks ("Hedge Protocol — a gnome-sized stealth game"), button BACK TO TITLE.

`src/ui/radio.ts`, `playRadio(ui, call, audio, input)`:
- A panel across the top half (bottom half on landscape phones is fine too) with two portrait frames, left = the
  player's gnome, right = whoever else speaks in the call (the first non-player `who`), each frame a 96x96 canvas
  (72 px on narrow screens) rendering that cast member's gnome head-and-shoulders with a tiny three.js renderer: one
  shared `THREE.WebGLRenderer({ alpha: true })` drawing into each canvas via `renderer.setSize` + `drawImage`, or one
  renderer per canvas (dispose on close). Build gnomes with `createGnomeModel(castLook(id))`, camera at the face.
  Green tint + scanlines over the frames, a frequency readout like "141.80" between them (invent one per cast member).
  If WebGL is unavailable, show the cast colour and initials instead.
- Lines: the speaking frame lights up (the other dims); name (`castName`) + role; text types out at ~45 chars/s while
  `audio.say(text, CAST[who].voice, { phone: true })` plays. Advance rules: `advancePressed` (or a tap/click on the
  panel) completes typing, then moves to the next line; lines also auto-advance after
  `max(voiceSeconds, 1.5 + text.length / 20)` s. `skipPressed` ends the call. A "▶" hint blinks when a line is done.
- Poll `input()` once per animation frame while open. Resolve when the last line is done; remove everything; call
  `audio.stopVoice()`.

## Contract
Exactly the stub signatures: `showTitle(ui, canContinue): Promise<{action:'new'|'continue'}>`,
`showMissionFailed(ui): Promise<'retry'|'title'>`, `showStageClear(ui, world, next): Promise<void>`,
`showPause(ui): Promise<'resume'|'title'>`, `showEnding(ui, totals): Promise<void>`,
`playRadio(ui, call, audio, input): Promise<void>`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/ui/hud.ts`, `src/input.ts`, `src/radio/calls.ts`, `src/app.ts`, `src/audio.ts`.
