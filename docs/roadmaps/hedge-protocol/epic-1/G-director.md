Epic: 1 (Metal Gnome foundation fill, rerun)
Depends on: none

## Environment (same for every issue)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`: Vite + TypeScript + three.js 0.187, an original top-down stealth game titled **Metal Gnome**. The
  player (codename **Garden Snake**) sneaks into the New Neighbours' yard, held by a military gnome outfit called **the Neatline** (Commandant Sodwell),
  to stop **the Metal Gnome**, a two-legged walking lawn mower that can step over any fence.
- All shared types are in `games/hedge-protocol/src/types.ts`, tuning numbers in `src/config.ts`, grid helpers in
  `src/sim/grid.ts`, the cast in `src/cast.ts`, the cutscene format in `src/cutscene/script.ts`. Read them; do not edit
  them (the planner owns them). `src/app.ts` wires everything; do not edit it either.
- Every other module is already implemented (stages, boss, actors, audio, input, scenes, radio). No other worker is
  running. Edit ONLY the files this issue lists. Keep every exported signature of your file exactly as the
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
`games/hedge-protocol/src/cutscene/director.ts` plays a `SceneScript`: gnome actors, the mower actor, camera shots,
typewriter subtitles (spoken with the mutter voice), letterbox, title cards, fades, shakes and the mask-removal
moment; tap/Enter advances a line, Esc/Skip ends the scene.

## Read first
- `games/hedge-protocol/src/cutscene/script.ts`: the whole format (every step kind is commented). Implement all of it.
- `games/hedge-protocol/src/cast.ts`: `CAST`, `castLook(id)`, `castName(id)`, `CastMember.voice`, `.gear`.
- `games/hedge-protocol/src/audio.ts`: the `Audio` interface (`say(text, voice, {phone})` returns seconds, `sfx`, `music`, `stopVoice`).
- `games/hedge-protocol/src/view/bossView.ts`: `createBossView(scene)` and `play('stomp'|'rev'|'rise')` (another worker builds the model).
- `games/hedge-protocol/src/sim/grid.ts`: `cellCenter` (marks are cells).
- `packages/gnome/src/types.ts` lines 120-180 (`GnomeModel`, `PlayerState`) and `packages/gnome/src/gear.ts` (`buildGear(slot, id)`).
- `games/hedge-protocol/src/cutscene/director.ts`: the stub (keep `SceneCtx` and `playScene` exactly).

## Change
`games/hedge-protocol/src/cutscene/director.ts`:
- Resolve a `Pos`: `[x, z]` as is; `'mark:<name>'` → `cellCenter(ctx.world.stage.marks[name])` (unknown mark or no
  world: [0,0] and `console.warn`). A `Subject` is an actor id if a scene actor has that id, else a Pos.
- Actors: gnomes via `createGnomeModel(castLook(cast))`; add `CAST[cast].gear` items with `buildGear('head', id)` on
  `model.rig` / `buildGear('hand', id)` on `model.arms.right` (wrap each in try/catch). `masked: true`: hide
  `model.hat` and put `buildGear('head', 'hp-balaclava')` on (try/catch; fallback: a black sphere cap over the head at
  the head's height, read the head height from the model's bounding box top minus 0.35). Animate every gnome each
  frame with `model.update(state, dt)` (velocity = walk velocity). The 'mower' cast uses `createBossView(ctx.scene)`
  positioned at `at`, rotation.y = yaw.
- Steps run in order with `await`; `async: true` on walk/gesture starts it and moves on. Implement every step:
  `cam` (cut / dolly with smoothstep / orbit / game = camera at player-actor + (0, 12, 6.5) looking at it),
  `say` (see subtitles), `walk` (straight segments at speed, default 2.2, face the walking direction),
  `face`, `look`, `spawn`, `hide`, `unmask` (1.6 s: right arm raises to the head 0.4 s; the mask object rises 0.6 and
  fades/shrinks over 0.5 s and is removed; `ctx.audio.sfx('unmask')`; the hat (`model.hat`) reappears scaling 0 → 1.15
  → 1 with a spring over 0.4 s; arm lowers), `emerge` (actor y from -1.0 to 0 over s with a slight bob, `sfx('splash')`
  at start, plus 8 small white spheres splashing out and falling), `gesture` (arm keyframes ~0.8 s: nod = rig.rotation.x
  dip twice, shrug = both arms out, point = right arm forward, salute = right arm to the head, wave = left arm up and
  waving), `mower` (call `bossView.play(action)`, wait 1.2 s; 'stomp' also shakes 0.4 s), `wait`, `title` (centred card,
  big letter-spaced text, sub line under it, fade in 0.5 s, hold, fade out 0.5 s), `fade` (full-screen black overlay
  opacity tween), `sfx`, `music`, `shake` (camera jitter of amp, decaying over s), `mark` (sprite '!' red or '?' orange
  above the actor's head for 1 s; for '!' also `sfx('alert')`, for '?' `sfx('suspicious')`).
- Subtitles: a bottom card (inside the letterbox, above the bottom safe area, max-width 760px, full width minus 24px on
  phones): speaker name in the cast `color`, text typed out at ~45 chars/s while `ctx.audio.say(text, CAST[cast].voice,
  { phone: step.radio })` plays. Radio lines get a small "RADIO" badge and a green scanline tint on the card. A line
  finishes when typing is done and `max(voiceSeconds, 1.2 + text.length / 22)` has passed; advancing (`advancePressed`)
  while typing completes the text, advancing after it moves on. Speaker = the scene actor named by `who`, whose `cast`
  gives name/voice (use `castName`).
- Letterbox: black bars top and bottom (12vh each) sliding in over 0.4 s unless `script.letterbox === false`.
- `skipPressed` from `ctx.input()` ends the scene at once (stop the voice, finish fades). On touch devices the input
  module already shows a SKIP button bottom-right (88x48 px at right/bottom 12 px + safe area) while a scene plays, and a
  tap anywhere else sets `advancePressed`. So: add your own small "Skip ▶▶" button (top-right, 44 px tall, below the
  safe-area inset, `pointer-events:auto`, click → end the scene; stop the pointerdown from propagating) ONLY when
  `ctx.ui.querySelector('[data-hedge-input]')` is null (desktop). Keep the subtitle card's bottom edge at least
  `calc(env(safe-area-inset-bottom) + 72px)` above the screen bottom so it never sits under the touch SKIP button.
- Input: poll `ctx.input()` every animation frame while the scene runs (it clears edges on read, so read once per frame
  and keep the flags). The director runs its own `requestAnimationFrame` loop to animate actors and the camera; the app
  keeps rendering the scene.
- Cleanup: remove every actor, overlay and DOM node it added; restore nothing else (the app moves the camera after).
- `?scene=<id>` already plays a scene from `app.ts`; you do not need to add that.

## Contract
`interface SceneCtx { scene; camera; ui; world: World | null; audio: Audio; input: () => InputState }` and
`playScene(ctx: SceneCtx, script: SceneScript): Promise<void>` unchanged. Prefab ids used: 'hp-balaclava' (head).

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `games/hedge-protocol/src/cutscene/director.test.ts` (new, vitest): a pure helper you export, e.g.
  `resolvePos(pos, world)` and `lineHoldSeconds(text, voiceSeconds)`, is tested (marks resolve to cell centres,
  holds grow with text length). Run `npx vitest run src/cutscene/director.test.ts` from `games/hedge-protocol`.

## Out of scope
`src/cutscene/scenes.ts` and `src/radio/calls.ts` (another worker writes the scripts), `src/cutscene/script.ts`,
`src/view/*`, `src/app.ts`.
