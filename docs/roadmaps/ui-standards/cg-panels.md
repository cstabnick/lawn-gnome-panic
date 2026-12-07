Epic: 1 (apply UI standards)
Depends on: none
Issue: CG-2 Club Gnome guide, panels, overlay, name tags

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
Club Gnome's guide (Chicory's help), counter panels, the game overlay's back bar and the player name tags follow the UI standard: no emoji in chrome, no infinite pulse.

## Read first
- games/club-gnome/src/guide.ts: GUIDE_CSS, QUESTIONS, the help button (~line 129) and where the `pulse` class is added/removed.
- games/club-gnome/src/panel.ts: the close button `x` (~line 106).
- games/club-gnome/src/overlay.ts: the back button (~line 98, text `← ${backLabel}`).
- games/club-gnome/src/avatars.ts: the name tag (~line 116, `(busy ? '🎮 ' : '') + a.name`) and its CSS near line 87.

## Change
- games/club-gnome/src/guide.ts:
  - Question labels lose their emoji: `Where am I?`, `How do I play games?`, `What are acorns?` (answers unchanged; Chicory's call-outs unchanged: that is NPC voice).
  - Help button: `setIconLabel(btn, 'help', 'Help')` instead of `btn.textContent = '❓ Help'`.
  - Replace the infinite pulse with a static highlight: delete the `@keyframes cg-guide-pulse` rule and the reduced-motion media rule, and change `.cg-guide-help.pulse` to `.cg-guide-help.pulse{box-shadow:0 0 0 3px #ffcc33;}` (a steady ring until the guide has been opened once). Keep the class name `pulse` and the JS that adds/removes it, so behaviour stays the same. Update the header comment (line 2) to say the Help button is highlighted instead of "a ❓ Help button ... pulses".
- games/club-gnome/src/panel.ts: close button `setIconLabel(x, 'close', 'Close', { hideLabel: true })` instead of `x.textContent = '✕'` (remove the now-duplicate aria-label line). Update the comment on line 3 to say "the close button". Make sure its CSS still centres it (the `lui-il` class is inline-flex centred).
- games/club-gnome/src/overlay.ts: back button `setIconLabel(back, 'back', backLabel, { size: 18 })` instead of `` `← ${backLabel}` ``.
- games/club-gnome/src/avatars.ts: the busy marker becomes an icon, not an emoji. Build the tag content as: when busy, `tag.replaceChildren(icon('play', 12), document.createTextNode(' ' + a.name))`, else `tag.textContent = a.name`. Keep whatever change-detection the existing code has (only rewrite when busy or the name changed). Fix the comment on line 2 ("with 🎮 while they are in a game" -> "with a play mark while they are in a game").
- Import from `@lawn/ui` only what you use (`setIconLabel`, `icon`).

## Contract
No exported signature changes in these four files.

## Done when
- `npx tsc --noEmit -p games/club-gnome` passes (if a type error is in a file you do not own, report it, do not fix it).
- `npm test -w games/club-gnome` passes.
- No emoji, `✕`, `←` or `❓` left in guide.ts, panel.ts, overlay.ts, avatars.ts (check with a python3 one-liner scanning for code points >= 0x2190).

## Out of scope
hud.ts, main.ts, walletHud.ts, shops/*, config.ts, npc data.
