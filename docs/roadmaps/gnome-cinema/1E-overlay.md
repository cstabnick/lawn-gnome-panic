Epic: 1 Trailer
Depends on: none
Port: 5225

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue (UI rules, how to snap screenshots).

## Goal
`games/gnome-cinema/src/overlay.ts` draws the trailer's on-screen text over the 3D canvas: cinema letterbox bars,
fake five-star reviews slammed onto the screen, big title cards ("THIS SUMMER", "ONE GNOME", "NO BRAKES"), white/black
cut flashes, and the end card with the title and "Powered by gnomeAI". Pure DOM + CSS, no libraries.

## Read first
- `games/gnome-cinema/src/config.ts`: `Overlay`, `Review`, `TitleCard`, `END_CARD`, and `TIMELINE` (to see how the
  reviews and titles are used and how long they hold).
- `games/gnome-cinema/src/overlay.ts`: the stub.
- `games/gnome-cinema/src/director.ts`: when each method is called.

## Change
- `games/gnome-cinema/src/overlay.ts`: keep `export function createOverlay(parent: HTMLElement): Overlay`.
  - Append one root `div` (`position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:10`) to `parent`
    (the `#ui` element; never restyle `#ui`). Inject one `<style>` element with all CSS (class prefix `cin-`).
  - Letterbox: two black bars (top/bottom) that slide in/out over 0.4 s. Height in landscape
    `max(0px, (100dvh - 100vw / 2.39) / 2)`; in portrait (`@media (orientation: portrait)`) 9dvh each, so a phone in
    portrait still shows a usable picture. Text and the end card must stay inside the picture area (between the
    bars) and inside `env(safe-area-inset-*)`.
  - `review(r)`: a block in the lower-left third of the picture (on portrait phones: centred, lower third): a row of
    gold ★ (r.stars of them; U+2605, colour #ffcc33, text-shadow glow), the quote in big bold italic white with
    curly quotes (“…”), font `"Impact", "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif`, size
    `clamp(20px, 4.2vw, 54px)`, heavy black text-shadow for readability over explosions, and `— SOURCE` in small caps
    underneath. Entrance: slams in (scale 1.6 -> 1, opacity 0 -> 1, slight rotate -3deg -> 0) in 0.18 s with a short
    shake; exit: fades and drifts left over 0.3 s at r.hold. A newer review replaces an older one immediately.
    Quotes are up to ~75 characters: wrap to max-width ~70% of the screen (90% on portrait).
  - `title(t)`: centred huge spaced-out capitals (`letter-spacing: 0.25em`, `clamp(28px, 7vw, 110px)`, same font),
    optional `sub` smaller underneath; enters by zooming from 0.85 to 1 with opacity, holds, leaves at t.hold over
    0.3 s. A newer title replaces an older one.
  - `flash(kind)`: a full-screen white or black div at opacity 1 fading to 0 over 0.25 s (inside the root, above the
    text).
  - `endCard()`: inside the picture area, top part: `END_CARD.title` very big with a metallic gold gradient text fill
    (`background: linear-gradient(...); -webkit-background-clip: text; color: transparent`) and heavy shadow,
    `END_CARD.tagline` under it, a row of the five review sources from TIMELINE as small laurel-style credits (e.g.
    "★★★★★ The Turfton Trowel") in a wrapping row, `END_CARD.rating` in a small bordered box like a film rating
    block, and at the bottom `END_CARD.poweredBy` ("Powered by gnomeAI") in a clean modern style with a small
    sparkle glyph (✦) and a subtle shimmer animation. Fades in over 0.8 s, staggered (title, tagline, credits,
    poweredBy last). Stays until `clear()`.
  - `clear()`: removes all review/title/flash/end-card elements now (letterbox unchanged).
  Use only `setTimeout` / CSS animations; keep track of timers so `clear()` cancels them.

## Contract
`export function createOverlay(parent: HTMLElement): Overlay` with `Overlay` exactly as in `src/config.ts`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- Snapshots on your port 5225 with `?autoplay=1` (the whole trailer runs, shots may still be placeholders) at 1, 9,
  24, 57, 60 s, once at the default 960x540 and once at a phone size: copy `games/gnome-cinema/snap.mjs` to
  `/tmp/claude-0/1E/snap-phone.mjs`, change its viewport to `{ width: 390, height: 844 }`, and run it from the
  `games/gnome-cinema` folder (`node /tmp/claude-0/1E/snap-phone.mjs ...` needs `createRequire`, which it already
  uses). Reviews, titles and the end card are readable, inside the picture, not clipped at either size; "Powered by
  gnomeAI" is visible at 60 s. No console errors.

## Out of scope
All other files (shots, fx, score, lobby, and the planner's files listed in _common.md).
