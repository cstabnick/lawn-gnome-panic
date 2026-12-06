# W4-19 audit: where the Gnomlet tablet look lives

Before the change (no code touched while auditing):

- Built in `games/gnome-theft-auto/src/gnomlet/gnomlet.ts` (`createGnomlet`). DOM: `#gta-gnomlet` (full-screen dim panel, `display:none` until open) > `.gnl-tab` (the tablet) > `.gnl-bar` (back, title, clock, home, close) + `.gnl-screen` (scrolling home grid or an app root).
- CSS: the `GNOMLET_CSS` string in `gnomlet.ts` plus `KIT_CSS` from `kit.ts` (in-app cards and buttons). `src/hud.ts` has no tablet CSS; it only owns the HUD around the `#gta-more-btn` launcher.
- Frame: a flat `9px solid #23252b` border, `border-radius:28px`, one `box-shadow` ring, a green gradient screen. No camera, no glare, no inner shadow, no status bar (the clock sat in the title bar), open and close were an instant `display` flip.
- App grid: `.gnl-grid` auto-fill tiles (`.gnl-app`, 88 px min height, 52 px icon); only the icon scaled on `:active`.
- Phone rules: `max-height:500px` (landscape phone) shrinks the border to 6 px, radius 20 px, tiles 76 px; portrait under 700 px widens the height. Panel padding uses `env(safe-area-inset-*)`. All bar buttons are 44 px.

Change: new `src/gnomlet/tabletStyle.ts` (CSS string `TABLET_CSS`, `buildStatusBar`, `applyTabletStyle`, `showShutter`, `hideShutter`) appended after `KIT_CSS`; `gnomlet.ts` wires it (clock moves to the status bar, open and close go through the shutter).
