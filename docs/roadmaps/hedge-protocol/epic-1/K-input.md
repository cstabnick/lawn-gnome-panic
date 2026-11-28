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
`games/hedge-protocol/src/input.ts`: keyboard, gamepad and on-screen touch controls feeding one `InputState`.

## Read first
- `games/hedge-protocol/src/types.ts`: `InputState` (every field is commented).
- `games/hedge-protocol/src/input.ts`: the stub (keep `Input`, `InputMode`, `createInput`).
- `packages/gamepad/README.md` if it exists (only to see whether a helper fits; plain `navigator.getGamepads()` is fine).

## Change
`games/hedge-protocol/src/input.ts`, `createInput(ui)`:
- Keyboard (listen on `window`): move WASD / arrow keys (moveX right +1, moveZ up the screen = -1); C toggles crawl;
  Q held = ornament; E or Space = actPressed; F = throwPressed; R = radioPressed; Escape or P = pausePressed;
  Enter, Space, E or a click/tap anywhere in 'scene' mode = advancePressed; Escape in 'scene' mode = skipPressed (not
  pausePressed). Edge flags set on keydown (ignore `e.repeat`) and cleared after each `read()`. `preventDefault` for
  the game keys. Releasing focus (blur) clears held keys.
- Gamepad (polled inside `read()`): left stick (deadzone 0.2) and d-pad move; A = act/advance; X = throw; B toggles
  crawl; LB or RT held = ornament; Y = radio; Start = pause; Back/Select = skip. Detect edges by remembering last buttons.
- Touch (only when `matchMedia('(pointer: coarse)').matches` or the URL has `?touch=1`): one container appended to
  `ui` (`pointer-events: none` on the container, `auto` on controls), `touch-action: none`.
  - 'play' mode: a floating virtual joystick on the left 45% of the screen (appears where the thumb lands, base 120 px,
    knob 56 px, max radius 50 px → move vector, deadzone 0.15); on the right, 4 round buttons, each >= 64 px, in a
    thumb arc above `env(safe-area-inset-bottom)`: BONK (act, biggest, 80 px), THROW, CRAWL (toggle; shows an active
    state), STILL (held while touched = ornament). A small RADIO button (48 px) at the top-left under the safe area
    inset, below where the HUD life bar ends (top: calc(env(safe-area-inset-top) + 64px)), and a pause button
    (48 px, "II") next to it. Labels in a monospace font, translucent dark green with a bright border.
  - 'scene' mode: hide play controls; a tap anywhere = advancePressed (the cutscene director and radio panel draw their
    own Skip button; you do not).
  - 'menu' mode: hide everything (menus use their own buttons).
  - Use pointer events with `setPointerCapture`; support multitouch (joystick + a button at once).
  - Fits 390x844 portrait and 844x390 landscape; buttons never overlap the joystick zone.
- `setMode(mode)` switches what is shown; it also clears pending edges. `dispose()` removes listeners and DOM.

## Contract
`type InputMode = 'play'|'scene'|'menu'`, `interface Input { read(): InputState; setMode(mode: InputMode): void; dispose(): void }`,
`createInput(ui: HTMLElement): Input`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `games/hedge-protocol/src/input.test.ts` (new, vitest, environment node): factor the keyboard state into a pure
  exported helper (e.g. `createKeyState()` with `down(code)`, `up(code)`, `snapshot(mode): InputState`) and test: W
  gives moveZ -1; D+S gives a vector; C toggles crawl; an edge (E) reads true once then false; Escape in 'scene' gives
  skipPressed not pausePressed. Run `npx vitest run src/input.test.ts` from `games/hedge-protocol`.

## Out of scope
`src/ui/*`, `src/app.ts`, `src/types.ts`.
