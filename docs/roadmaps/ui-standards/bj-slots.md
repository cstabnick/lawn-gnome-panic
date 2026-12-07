Epic: 1 (apply UI standards)
Depends on: none
Issue: BJ-2 Gnome Blackjack slots HUD and camera toggle

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, Node and deps already installed; do NOT run npm install).
- Repo rules that apply: UI modules append their own container to `#ui` and never restyle or hide `#ui`; every control is at least 44x44 px on touch, no hover-only UI, safe-area insets kept as they are.
- Other workers are editing OTHER files in the same games at the same time. Edit only the files listed under "Change". Do not commit, do not start a dev server, do not run `vite build` / `npm run build` (the planner runs the full build after all workers finish).
- The shared icon package `@lawn/ui` already exists and is already a dependency of both games. Its whole API:

```ts
import { icon, iconSvg, setIconLabel, type IconName } from '@lawn/ui';
type IconName = 'close' | 'back' | 'chevron-down' | 'chevron-up' | 'chat' | 'send' | 'emote' | 'map' | 'user'
  | 'gnome-hat' | 'help' | 'acorn' | 'chip' | 'play' | 'eye' | 'check';
/** SVG string, decorative (aria-hidden), stroke = currentColor. */
function iconSvg(name: IconName, size?: number /* px, default 20 */): string;
/** Same, as an element to append. */
function icon(name: IconName, size?: number): SVGSVGElement;
/** Replaces target's children with [icon][<span class="lui-label">label</span>] (or the label alone when name is null).
 *  hideLabel: icon only, and label becomes aria-label + title. Adds class "lui-il" (inline-flex, centred, 0.4em gap).
 *  Cheap to call every frame: no-op when nothing changed. */
function setIconLabel(target: HTMLElement, name: IconName | null, label: string,
  opts?: { size?: number; hideLabel?: boolean }): void;
```
  IMPORTANT: never set `textContent` on an element after `setIconLabel` was used on it (that would wipe the icon); always go through `setIconLabel` for it from then on.

## The UI standard you are applying (summary of docs/ui-standards.md)
- "Chrome" (buttons, headings, status lines, labels, system/chat-log messages, wallet, panels) is plain and literal. "World" content keeps its personality: card suits ♠♥♦♣, slot reel symbols, the emote glyphs players send (👋💃 etc. in EMOTES), NPC dialogue and item blurbs. Do NOT change world content.
- No emoji in chrome: replace emoji prefixes and typed glyphs (🟢🟡🟠⚪ status dots, 👤 🗺️ 🎨 😀 💬 ❓ 🎮 🌰 🪙 🎰 🪑 👁 🎲 ✕ ▾ ✓ ←) with an `@lawn/ui` icon where the icon helps, or with plain text where it does not.
- No small uppercase letter-spaced labels: remove `text-transform: uppercase` and `letter-spacing` from labels/headings (keep uppercase only for room-code inputs and for game result calls like "BUST", "PUSH", "BLACKJACK +15").
- Badges/colour/motion only for non-default or in-flight states. The normal state gets no dot. No infinite animations on static things; one-shot animations on a change are fine and stay.
- Flat solid colours: no `linear-gradient` / `radial-gradient` in chrome CSS.
- Copy: short plain verbs and nouns, sentence case.


## Goal
Gnome Blackjack's slots HUD and the camera-view toggle follow the UI standard: no emoji in buttons and titles, a flat jackpot banner, 44 px touch targets.

## Read first
- games/gnome-blackjack/src/slots/hud.ts: the whole file (231 lines): CSS (lines ~21-60), back button (~80), SPIN button (~149, ~220), title (~193), free button (~214).
- games/gnome-blackjack/src/app.ts: only around line 500, where the `label` for the slots cashier button is built (`` `\u{1F330} ${CASHIER_ACORNS} → \u{1FA99} ${CASHIER_CHIPS}` ``).
- games/gnome-blackjack/src/camera.ts: lines ~55-100 (the view toggle button and its `label()`).

## Change
- games/gnome-blackjack/src/slots/hud.ts:
  - `import { setIconLabel } from '@lawn/ui';`
  - Back button `'🪑 Back to Blackjack'` -> `setIconLabel(backBtn, 'back', 'Back to blackjack', { size: 16 })`.
  - SPIN button: idle label `Spin (${st.bet})`, while spinning `Spinning…`; the initial text `Spin`. Plain text, no emoji, sentence case.
  - Title `` `🎰 ${spec.name}` `` -> `spec.name`.
  - Free button `` `Free 🪙 +${cashier.free}` `` -> `setIconLabel(freeBtn, 'chip', `Free +${cashier.free}`, { size: 18 })` (and never set its textContent elsewhere).
  - Chips readout (`.sl-chips`): show it with the chip icon via `setIconLabel(chipsEl, 'chip', <the current number text without any emoji>, { size: 16 })`; read how it is set now and keep its number format.
  - CSS: `.sl-banner.jackpot` -> replace the `linear-gradient(135deg, ...)` background with the flat `#3a0f13`. `.sl-btn-sm`: `min-height: 44px`. In the max-width:640px media query `.sl-btn`: `min-height: 44px`.
  - Leave reel symbols (`glyph` in slots/catalog.ts) and the paytable symbols alone: world content.
- games/gnome-blackjack/src/app.ts (only the one label): `label: `${CASHIER_ACORNS} acorns → ${CASHIER_CHIPS} chips`` (the slots HUD shows `cashier.label` as button text).
- games/gnome-blackjack/src/camera.ts: toggle labels `'👁 First person'` -> `'First person'`, `'🎲 Table view'` -> `'Table view'`; its button `min-height:40px` -> `min-height:44px`.

## Contract
`SlotsHudApi`, `SlotsHud`, `createSlotsHud` keep their signatures. `cashier.label` stays a plain string.

## Done when
- `npx tsc --noEmit -p games/gnome-blackjack` passes (if a type error is in a file you do not own, report it, do not fix it).
- `npm test -w games/gnome-blackjack` passes (includes slots/view.test.ts and slots/engine.test.ts).
- No code point >= 0x1F000 left in slots/hud.ts, camera.ts, or in app.ts's label line; no `gradient` in slots/hud.ts.

## Out of scope
hud.ts (the table HUD), slots/catalog.ts, slots/view.ts, net.ts, minigames/*, everything else in app.ts.
