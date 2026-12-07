# @lawn/ui

Shared DOM UI pieces that follow [docs/ui-standards.md](../../docs/ui-standards.md). For now: one small icon set, so
UI chrome (buttons, status lines, wallets, close buttons) uses consistent icons instead of emoji.

- Self-drawn here (CC0, part of this repo): 24x24 grid, one 2 px stroke, round caps and joins, `fill="none"`,
  `stroke="currentColor"`, so an icon takes its button's text colour.
- `iconSvg(name, size?)`: SVG string. `icon(name, size?)`: SVG element. Both decorative (`aria-hidden`).
- `setIconLabel(el, name | null, label, { size?, hideLabel? })`: sets an element's content to icon + label. With
  `hideLabel` the control is icon-only and `label` becomes its `aria-label` and `title`. Cheap every frame: it does
  nothing when the content is unchanged. After using it on an element, do not set that element's `textContent`.
- Icons: `close`, `back`, `chevron-down`, `chevron-up`, `chat`, `send`, `emote`, `map`, `user`, `gnome-hat`, `help`,
  `acorn`, `chip`, `play`, `eye`, `check` (`ICON_NAMES`).

Adding an icon: add its inner SVG to `PATHS` in `src/icons.ts` with the same stroke rules (no fills, no inline
styles), then `npm test -w packages/ui`. Never mix in another icon set or an emoji.

World content is not chrome and keeps its own glyphs: card suits, slot symbols, the emotes players send, item
pictures from `@lawn/prefabs`.
