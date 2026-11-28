Epic: 2 (Metal Gnome stealth pass)
Depends on: none

(Paste of `_env.md` goes here when launched.)

## Goal
The UI explains the new hiding: the touch act button relabels itself (BONK / HIDE / LEAVE / OPEN), the HUD shows a
HIDDEN tag and a small desktop prompt ("E · HIDE"), the title screen's control line mentions hiding, and new radio
calls teach tall grass and pots in the drain.

## Read first
- `games/hedge-protocol/src/input.ts` (you own it): `buildTouch` (the `button(...)` helper, the 'BONK' button),
  `createInput`, and the `setActLabel` stub.
- `games/hedge-protocol/src/ui/hud.ts` (you own it): `updateBottom` (the pose tag), `createHud`, the `touch` flag.
- `games/hedge-protocol/src/ui/menus.ts` (you own it): `KEY_CONTROLS`, `TOUCH_CONTROLS` near the top.
- `games/hedge-protocol/src/radio/calls.ts` (you own it): `RADIO`, `RADIO_HINTS`, the voice of the existing lines.
- `games/hedge-protocol/src/cutscene/scenes.test.ts`: it checks that every call id used by the stages exists in RADIO.
- `games/hedge-protocol/src/types.ts` (`ActContext`, `Pose`), `src/sim/world.ts` (`actContext(world)` export; another
  worker is filling its body right now, the signature is fixed).

## Change
`games/hedge-protocol/src/input.ts`:
- Keep a reference to the BONK button. `setActLabel(ctx)`: set its text to `{ bonk: 'BONK', open: 'OPEN', hide:
  'HIDE', leave: 'LEAVE' }[ctx]`; touch the DOM only when the label changes; for 'hide' and 'leave' also tint the
  border amber (#ffcf5a), otherwise the normal green (#7dffa0). No touch controls → do nothing.
- In `input.test.ts`, nothing needs to change; if it builds an `Input`, keep it passing.

`games/hedge-protocol/src/ui/hud.ts`:
- Pose tag: 'hidden' shows `HIDDEN` (amber text and border, #ffcf5a); crawl / ornament as now.
- A desktop-only prompt (skip it when `touch` is true): a small box bottom-centre, 16 px above the bottom safe area,
  monospace 13 px, showing `E · HIDE`, `E · LEAVE` or `E · OPEN` from `actContext(world)` (import from
  '../sim/world'); hidden for 'bonk'. Update the DOM only when the text changes.

`games/hedge-protocol/src/ui/menus.ts`:
- `KEY_CONTROLS`: add `Hide E (at a pot)` after `Bonk/Use E`.
- `TOUCH_CONTROLS`: add `HIDE under pots (the BONK button)` and `crawl through tall grass`.

`games/hedge-protocol/src/radio/calls.ts`: write in the voice of the existing lines (short sentences, dry gnome
proverbs; the Gaffer gruff and old-fashioned, Tansy quick and cheerful, the two needling each other). Every line is
original and under 110 characters; 3 or 4 lines per call.
- New `'drain-grass'`: the tall grass. Crawl into it and a trooper walks right past; standing up in it only half
  hides you.
- New `'drain-hide'`: the upturned pots. Press the act button beside one to duck under; troopers who did not see you
  go under will not look; one that watched you do it will lift the pot. Come out by moving or pressing again.
- Rewrite `'drain-guards'`: two troopers walking set loops; each stops and stares somewhere at the corners; move
  while they stare the other way.
- Rewrite `'hint-drain'`: remind of grass, pots and the troopers' stops.
- Update `'hint-patio'`, `'hint-shed'` and `'hint-greenhouse'` with one line each about grass or pots.
- Keep every other call id; keep `RADIO_HINTS` as it is.

## Contract
`Input.setActLabel(ctx: ActContext): void` (already in the interface), `createHud(ui): Hud` unchanged, `RADIO` keys:
existing ones plus `'drain-grass'` and `'drain-hide'`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `npx vitest run src/input.test.ts src/cutscene/scenes.test.ts` (from `games/hedge-protocol`) passes. If
  scenes.test.ts fails only because the stages (another worker) reference a call id you were not asked to add, say so.

## Out of scope
`src/sim/*` (issues A, B, C), `src/view/*` (issue D), `types.ts`, `config.ts`, `app.ts`, `cutscene/scenes.ts`.
