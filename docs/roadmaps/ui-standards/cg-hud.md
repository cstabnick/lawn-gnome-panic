Epic: 1 (apply UI standards)
Depends on: none
Issue: CG-1 Club Gnome HUD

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
Club Gnome's main HUD (top bar, chat, emote row, footer) and the HUD-related strings in main.ts follow the UI standard: icons instead of emoji, no status dot for the normal online state, no uppercase tracked labels.

## Read first
- games/club-gnome/src/hud.ts: the whole file (CSS string at the top, `statusText`, `createHud`, `button()`, `setAccount`, the animated-emote row near line 440-460).
- games/club-gnome/src/main.ts: only the lines that call `hud.setAccount(...)` (~line 277) and `hud.system(...)` with emoji (~lines 90, 645, 647). Use `grep -n "hud\.\|🌰\|👤" games/club-gnome/src/main.ts`.

## Change
- games/club-gnome/src/hud.ts:
  - `import { setIconLabel } from '@lawn/ui';`
  - `statusText(...)` returns plain text with no emoji: online -> `${inRoom} here · ${inTown} in the club`; connecting -> `Connecting…`; retrying -> `Reconnecting…`; unavailable/offline -> `Offline: just you`. Keep the same switch cases. Also the initial `statusLine` text becomes `Connecting…`.
  - Give the status line a modifier class for the non-default states so they stand out: add CSS `.th-status.warn{color:#ffcc33;}` and in `setStatus` toggle `warn` on when status is anything other than `'online'`.
  - Top-right buttons: `setIconLabel(mapBtn, 'map', 'Map')`, `setIconLabel(creatorBtn, 'gnome-hat', 'Gnome')`, account button `setIconLabel(accountBtn, 'user', <name>)`.
  - CHANGE THE API: `setAccount(label: string)` becomes `setAccount(name: string): void` where `name` is the plain name ("Guest" or the player's name) and the HUD adds the user icon via `setIconLabel(accountBtn, 'user', name)`. Update the doc comment in the `Hud` interface accordingly (e.g. `/** The account button's name, e.g. "Guest" or "Pip"; the HUD adds the person icon. */`).
  - Round buttons: emote button `setIconLabel(emoteBtn, 'emote', 'Emotes', { hideLabel: true, size: 22 })`; chat button `setIconLabel(chatBtn, 'chat', 'Open chat', { hideLabel: true, size: 22 })`. Remove their separate `setAttribute('aria-label', ...)` lines if setIconLabel now sets the same.
  - Close buttons: the chat close `✕` (`closeChatBtn`) and the map panel close `✕` (`closeBtn`) -> `setIconLabel(x, 'close', 'Close chat' / 'Close', { hideLabel: true })`.
  - The log collapse toggle (`toggle`, text `▾`/`▴` or similar): use `setIconLabel(toggle, collapsed ? 'chevron-up' : 'chevron-down', collapsed ? 'Show chat' : 'Hide chat', { hideLabel: true, size: 18 })` wherever its text is set now (read the code to find every place; keep the same collapsed logic and which direction means what).
  - Footer `PRIVACY` link: text `Privacy`; in `.th-privacy` CSS remove `letter-spacing:1px;` and raise `font-size` to 13px.
  - Animated-emote "Edit" button (~line 452, `doc.createTextNode('🎨')` + label span): replace the 🎨 text node with `icon('gnome-hat', 20)` (import `icon` too). In `.th-anim-lbl` CSS remove `text-transform:uppercase;letter-spacing:0.5px;` and set `font-size:11px`. Leave the animated emote buttons' own `icon` strings alone (they are world content from the emote catalog).
  - The `.th-here-tag` and travel list stay as they are.
  - Do not change the `.th-pop` one-shot bounce on the action button (it is a motivated one-shot).
- games/club-gnome/src/main.ts (ONLY these lines, touch nothing else):
  - `hud.setAccount(a.enabled && !a.signedIn ? '👤 Guest' : `👤 ${myName}`)` -> `hud.setAccount(a.enabled && !a.signedIn ? 'Guest' : myName)`.
  - `hud.system(`+${n} acorns 🌰`)` -> `hud.system(`+${n} acorns`)`; the welcome gift and daily visit lines: drop ` 🌰` (keep the rest of the sentence). Any other `hud.setAccount` calls get the same treatment.
  - Fix the comment that mentions "the 😀 row" to say "the emote row".

## Contract
- `Hud.setAccount(name: string): void` takes a plain name (no emoji). main.ts is the only caller; check with `grep -rn "setAccount" games/club-gnome/src`.
- Every other `Hud` member keeps its exact signature.

## Done when
- `npx tsc --noEmit -p games/club-gnome` passes (other workers' files may be mid-edit; if a type error is in a file you do not own, report it and do not fix it).
- `npm test -w games/club-gnome` passes.
- `grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}✕▾▴]" games/club-gnome/src/hud.ts` finds nothing except inside the EMOTES data it imports (it should find nothing at all in hud.ts). Use `python3 -c` if your grep lacks -P support for these ranges.

## Out of scope
guide.ts, panel.ts, overlay.ts, avatars.ts, walletHud.ts, shops/*, config.ts (EMOTES stay), and every other part of main.ts.
