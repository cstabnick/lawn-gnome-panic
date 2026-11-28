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
`games/hedge-protocol/src/ui/hud.ts`: the in-game HUD in a green night-vision terminal style: life bar, alert /
evasion banner with countdown, a radar, pebble count, keycard icon and the stage title card.

## Read first
- `games/hedge-protocol/src/types.ts`: `World`, `Player`, `Guard`, `AlertPhase`.
- `games/hedge-protocol/src/config.ts`: `GUARD.viewRange`, `GUARD.viewHalfAngle`.
- `games/hedge-protocol/src/sim/grid.ts`: `blocksMove`.
- `packages/prefabs/README.md` lines 20-30: `prefabIconElement(id, emojiFallback, size)`.
- `games/hedge-protocol/src/ui/hud.ts`: the stub (keep `Hud` and `createHud`).

## Change
`games/hedge-protocol/src/ui/hud.ts`, `createHud(ui)` appends one root `div` (pointer-events none) and returns:
- `update(world)` (called every frame; only touch the DOM when a value changed):
  - Top-left: "LIFE" label and a bar (green, turns orange under 50%, red and blinking at 1) from `player.hp / maxHp`;
    under it the player's gnome name is not needed.
  - Top-right: a 132x132 px radar canvas (110 px on screens narrower than 420 px), centred on the player, showing about
    9 cells radius: walls/blocking cells dim green squares, guards as bright dots with a small cone wedge in their facing
    (cameras as squares), the player as a white arrow, the exit as a pulsing ring. In 'alert' and 'evasion' the radar
    shows static noise (random grey pixels) and the word "JAMMED" instead.
  - Top-centre banner: in 'alert' a red "ALERT" with the `phaseTimer` as `9.84`, in 'evasion' an amber "EVASION" with
    its timer; hidden while sneaking. Pulse in on change.
  - Bottom-left (above the touch joystick area: keep `bottom: calc(env(safe-area-inset-bottom) + 170px)` on touch
    devices (`matchMedia('(pointer: coarse)')`), 16px otherwise): pebble icon `prefabIconElement('hp-pebble-pouch', '🪨', 28)`
    and `× n`; keycard icon `prefabIconElement('hp-keycard', '💳', 28)` shown only when `hasKey`; the current pose as a
    small tag ("CRAWL" / "STILL") when not 'stand'.
- `stageCard(title, subtitle)`: centred, letter-spaced title over a thin line and the subtitle, fades in 0.4 s, holds
  2 s, fades out 0.6 s.
- `setVisible(v)`: shows/hides the root. `dispose()`: removes it.
- Respect safe areas: `top: calc(env(safe-area-inset-top) + 10px)`, left/right likewise. Monospace font, text-shadow
  glow `0 0 6px #3f3`. Works at 390x844 and in landscape phones (radar may shrink to 96 px when height < 430px).

## Contract
`interface Hud { update(world: World): void; stageCard(title: string, subtitle: string): void; setVisible(visible: boolean): void; dispose(): void }`,
`createHud(ui: HTMLElement): Hud`. Prefab ids for icons: 'hp-pebble-pouch', 'hp-keycard' (another worker adds them now;
`prefabIconElement` falls back to the emoji).

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/ui/menus.ts`, `src/ui/radio.ts`, `src/input.ts` (another worker builds the touch controls), `src/app.ts`.
