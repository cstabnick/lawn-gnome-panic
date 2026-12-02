Epic: 1 Trailer
Depends on: none
Port: 5226

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue (UI rules, how to snap screenshots).

## Goal
`games/gnome-cinema/src/lobby.ts` draws the cinema itself, the page you land on when you walk into the Gnomeplex from
Club Gnome: a glowing marquee, a "NOW SHOWING" poster for the Gnome Theft Auto trailer and a big Watch button; and the
small bar shown while the trailer plays (Skip, sound on/off).

## Read first
- `games/gnome-cinema/src/lobby.ts`: the stub (exact exports to keep).
- `games/gnome-cinema/src/main.ts`: how `createLobby` / `createPlayerBar` are used (show/hide order).
- `games/gnome-cinema/src/config.ts`: `TRAILER_NAME`, `TRAILER_SECONDS`, `END_CARD`, `TIMELINE` reviews.

## Change
- `games/gnome-cinema/src/lobby.ts`: keep the exported interfaces and functions exactly.
  - `createLobby(ui, { onPlay })`: one root `div` appended to `ui` (`position:absolute; inset:0; pointer-events:auto;
    z-index:20`), hidden by default (`display:none`), one injected `<style>` (class prefix `cin-lobby-`). The look: a
    dark theatre (deep red velvet curtains as two CSS gradient side panels with vertical fold stripes, a dark floor
    gradient). At the top a marquee sign: "GNOMEPLEX" in big bold letters, framed by a row of round bulbs (small
    circles) whose glow chases (CSS animation with staggered `animation-delay`). Under it "NOW SHOWING". Centre: a
    poster card (portrait ratio ~2:3, max-height 52dvh) with a dark sky-to-fire gradient, the title `TRAILER_NAME`
    in gold metallic text, "THE OFFICIAL TRAILER", one featured review line (the first review in TIMELINE, with
    stars), and at the bottom small credits text "Starring YOU. Powered by gnomeAI.". Use `prefabIconElement` from
    `@lawn/prefabs` to put a `parachute-canopy` and a `gta-getaway-car` icon on the poster (check its signature in
    `packages/prefabs/src/icon.ts`; if it is async or needs options, follow it; icons are small, ~64 px).
    Under the poster a big button (min 56 px tall, wide, gold on dark red, rounded) "▶ Watch the trailer" in
    'start' mode and "↻ Watch again" in 'end' mode, plus small text "Running time 1 min · Rated G for Gnome"
    (minutes from `Math.round(TRAILER_SECONDS / 60)`). Clicking the button calls `onPlay()`; Enter/Space also do
    when the lobby is visible. Layout fits 390x844 portrait and 844x390 landscape (in landscape, poster left and
    marquee + button right, or scale down: nothing may overflow or need scrolling), respects
    `env(safe-area-inset-*)`.
  - `show(mode)` sets the button text and shows the lobby with a 0.3 s fade; `hide()` hides it.
  - `createPlayerBar(ui, { onSkip, onToggleMute })`: a small fixed bar at the top-right inside the safe area
    (`pointer-events:auto`, z-index 30), hidden by default: a sound button (🔊 / 🔇, toggles by calling
    `onToggleMute()` and showing the returned state) and a "Skip ⏭" button. Both at least 44x44 px, translucent
    dark, white text. Escape also skips while the bar is shown. `show()` / `hide()`.

## Contract
Exactly the stub's exports: `Lobby`, `createLobby(ui, { onPlay })`, `PlayerBar`, `createPlayerBar(ui, { onSkip, onToggleMute })`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- Snapshots on your port 5226 of the plain URL (the lobby) at 1.5 s, at the default 960x540 and at 390x844 and
  844x390 (copy `games/gnome-cinema/snap.mjs` to `/tmp/claude-0/1G/`, edit the viewport, run it from
  `games/gnome-cinema`), and of `?autoplay=1` at 2 s showing the player bar. Nothing overflows, the button is visible
  without scrolling at every size. No console errors.

## Out of scope
All other files (shots, fx, overlay, score, and the planner's files listed in _common.md).
