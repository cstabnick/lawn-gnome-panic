Epic: 1 (apply UI standards)
Depends on: none
Issue: CG-3 Club Gnome wallet and shops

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
Club Gnome's wallet pill, Cashier and shop grid show acorns and chips with the `@lawn/ui` `acorn` / `chip` icons instead of 🌰 / 🪙, and lose their uppercase tracked labels.

## Read first
- games/club-gnome/src/walletHud.ts (whole file, 65 lines): `text` at ~line 50 and the one-shot `cg-wallet-pulse` (keep that pulse: it fires once when the value changes, which is motivated).
- games/club-gnome/src/shops/cashier.ts (whole file): lines ~29-90 build the trade buttons and the acorns/chips lines.
- games/club-gnome/src/shops/shopGrid.ts (whole file): the CSS (`.cgs-slot`, `.cgs-ribbon`), the price label using `sym` (~line 75), the `'Owned ✓'` button text (~line 141).

## Change
- games/club-gnome/src/walletHud.ts: render the pill as `[acorn icon] 1,234 · [chip icon] 560`. Build it once with two value spans (e.g. `acornVal`, `chipVal`) next to `icon('acorn', 16)` and `icon('chip', 16)`, then on update set only the spans' `textContent`. Keep the pulse behaviour (restart the class when the value changes, as now). Fix the comment on line 1 to "The acorns · chips pill under the map name.".
- games/club-gnome/src/shops/cashier.ts:
  - `acornsLine` -> `setIconLabel(acornsLine, 'acorn', `${fmt(acorns)} acorns`, { size: 18 })`; `chipsLine` -> `setIconLabel(chipsLine, 'chip', `${fmt(getChips())} chips`, { size: 18 })`.
  - Trade button labels (`labelFor`): plain text with no emoji: `All my acorns → ${chips} chips` and `${t.label} acorns → ${chips} chips`. Keep `Tap again to trade`. Keep the arrow `→` (it is text meaning "becomes", allowed). Since these are set with `textContent` today, keep using textContent for them (no icon).
  - Free button: `Free chips +${fmt(free)}` and, when capped, `Free chips stop at ${OAK.freeChipsCap}`.
  - Clary Tillbox's subtitle quote and the THANKS lines stay (NPC voice).
- games/club-gnome/src/shops/shopGrid.ts:
  - Price: replace the `sym` emoji with the icon: price element content = `icon(opts.currency === 'acorns' ? 'acorn' : 'chip', 14)` + the number text (use `setIconLabel(priceEl, name, String(price), { size: 14 })` or append; your choice, but no emoji).
  - `.cgs-slot` CSS: remove `letter-spacing:.04em;text-transform:uppercase;`, set `font-size:12px`, and make the slot text sentence case (if the slot names are lower-case ids like `head`, capitalise the first letter in JS: `Head`, `Back`, `Neck`, `Hand`).
  - `.cgs-ribbon` CSS: remove `letter-spacing:.05em;`.
  - `'Owned ✓'` -> `setIconLabel(btn, 'check', 'Owned', { size: 16 })` (and wherever that button's text is later changed, use setIconLabel too, per the IMPORTANT note).
  - Leave the `prefabIconElement(item.prefabId, '🎁', 56)` fallback as is (item picture = world content).
- Import from `@lawn/ui` only what you use.

## Contract
No exported signature changes. `createWalletHud`'s signature stays.

## Done when
- `npx tsc --noEmit -p games/club-gnome` passes (if a type error is in a file you do not own, report it, do not fix it).
- `npm test -w games/club-gnome` passes (includes `shops/catalog.test.ts`).
- No 🌰, 🪙 or ✓ left in walletHud.ts, cashier.ts, shopGrid.ts.

## Out of scope
hud.ts, main.ts, guide.ts, panel.ts, overlay.ts, avatars.ts, shops/catalog.ts (the coming-soon items' emoji pictures stay: item pictures, not chrome).
