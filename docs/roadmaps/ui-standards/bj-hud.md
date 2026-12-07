Epic: 1 (apply UI standards)
Depends on: none
Issue: BJ-1 Gnome Blackjack table HUD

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
Gnome Blackjack's table HUD (games/gnome-blackjack/src/hud.ts) follows the UI standard: chip/acorn icons instead of emoji, no uppercase tracked labels, 44 px touch targets for the small status-bar buttons.

## Read first
- games/gnome-blackjack/src/hud.ts: the whole file. The CSS string (lines ~33-109), `button()` / `text()` helpers (~line 145-155), the status bar + Table menu (~265-300), chat button (~333), seat plates (~420-450), broke row (~520-530).

## Change (games/gnome-blackjack/src/hud.ts only)
- `import { setIconLabel } from '@lawn/ui';`
- CSS:
  - `.bj-bw` (speaker name over a speech bubble): remove `letter-spacing` and `text-transform: uppercase`, set `font-size: 12px; font-weight: 700; opacity: 0.7;`. In the phone media query set `.bj-bw { font-size: 11px; }`.
  - `.bj-menu-title`: remove `text-transform: uppercase; letter-spacing: 0.05em;`, set font to `700 14px system-ui, sans-serif`.
  - `.bj-small`: `min-height: 44px` (both in the main rule and in the phone media query, which has 30px now). `.bj-menu-btn` and `.bj-roomin`: `min-height: 44px` / `height: 44px` (currently 36px).
  - Keep `.bj-roomin { text-transform: uppercase }` (room codes are codes).
  - Keep the result badges (BLACKJACK / PUSH / BUST) as they are: game calls.
- Status bar button `'🎰 Stand up · Slots'` -> plain text `Play slots`.
- Table menu button `'Table ▾'` -> `setIconLabel(menuBtn, 'chevron-down', 'Table', { size: 16 })`, but with the label BEFORE the chevron. setIconLabel puts the icon first, so instead build it once: `menuBtn.textContent = 'Table '; menuBtn.append(icon('chevron-down', 16)); menuBtn.classList.add('lui-il');` (import `icon` too), and never set its text again. If the existing code flips the arrow when the menu opens, flip by swapping the icon element (`chevron-up` when open) instead.
- Chat button (`'\u{1F4AC}'`) -> `setIconLabel(chatBtn, 'chat', 'Chat', { hideLabel: true, size: 22 })`. If the code changes that button's text elsewhere (e.g. to a close mark while chatting), use setIconLabel with `'close'` / `'Close chat'` there.
- Seat plates' chips: `` text(p.chips, `\u{1FA99} ${seat.chips}`) `` -> `setIconLabel(p.chips, 'chip', String(seat.chips), { size: 13 })`. Make sure `p.chips` is never set via `text()` elsewhere; if it is cleared for empty seats, use `setIconLabel(p.chips, null, '')`.
- Broke row: free button `` `Free 🪙 +${f.freeChips}` `` -> `setIconLabel(freeBtn, 'chip', `Free +${f.freeChips}`, { size: 18 })`; cashier button `` `\u{1F330} ${CASHIER_ACORNS} → \u{1FA99} ${f.cashierChips}` `` -> plain `text(cashBtn, `${CASHIER_ACORNS} acorns → ${f.cashierChips} chips`)`. Check that these buttons are not also written with `text()` elsewhere (freeBtn would then wipe the icon).
- Any other emoji in chrome strings in this file: replace by the same rules. Leave the suit glyphs and card labels alone.

## Contract
`HudApi`, `HudFrame`, `Hud`, `createHud` keep their exact signatures.

## Done when
- `npx tsc --noEmit -p games/gnome-blackjack` passes (if a type error is in a file you do not own, report it, do not fix it).
- `npm test -w games/gnome-blackjack` passes.
- No code point >= 0x1F000 and no `▾` left in hud.ts (python3 one-liner).

## Out of scope
app.ts, camera.ts, slots/*, net.ts, minigames/*, cards.ts, scene.ts.
