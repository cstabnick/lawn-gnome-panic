# W4-7 audit: the two shop sheets before the redesign

Written before any code change. Files under `games/gnome-theft-auto/src/`.

## Shared generic parts

- `glazeUi.ts` holds `GLAZE_CSS` (one stylesheet scoped to `#gta-glaze`), the widgets `optionGrid`, `sliderRow`, `swatchRow`, `sectionLabel` and the `Panel`/`PanelCtx` contract. Classes: `.gz-frame .gz-head .gz-title .gz-tabs .gz-tab .gz-body .gz-foot .gz-price .gz-btn(-buy|-ghost) .gz-grid .gz-card .gz-sec .gz-slider .gz-swatch`.
- `craft/craftShop.ts` (another shop) also imports `GLAZE_CSS`. It must stay untouched, so the redesign adds rules and never edits `GLAZE_CSS`.
- `ui/style.ts` (`.gta-btn` round dark-glass HUD buttons) is used by neither sheet.

## Pay 'n' Glaze (`glazeShop.ts`, 414 lines)

- Layout: one `.gz-frame` bottom sheet (max 62vh, portrait) or a right-hand column (46vw, max-height 500px landscape). Head (title, slogan, close), a scrolling tab row, a body with the active panel, a foot (price, price lines, Quick Respray / Reset / Buy).
- Look: the generic glaze look. Dark `#181c20` card, yellow `#ffd23f` accent, system-ui, rounded buttons. Nothing says Pay 'n' Glaze except the title text. Brand pink is used only for the client WORK ORDER ribbon (`CLIENT_CSS`).
- Hardcoded: title, slogan 'New Coat. Who Dis?', client-mode strings, tab text (`${icon} ${label}`), Handling tab appended last, price text, inline `style.cssText` for slogan, price lines and button row.
- Staff: `staffOf('pay-n-glaze')` (Chrome-Knuckle Cass) is used only for quips shown as a HUD toast. No portrait in the sheet.
- The car preview is the 3D stage behind the sheet (`glazeStage.ts`); the sheet has no showroom frame.
- Behaviour to keep: open/close/Escape/arrows, per-open tab rebuild (`glazePanelsFor(spec)`), client work-order mode, price lines, Quick Respray price, purchase quips, all `deps.*`.

## Ammu-Gnation (`gunShop.ts`, 406 lines; opened by `gunStore.ts` and, as the Pocket Kit, by `gunModKit.ts`)

- Layout: the same `.gz-frame` re-scoped under `#<rootId>` (GLAZE_CSS string-replaced), weapon tabs, a body of a stats grid plus one `optionGrid` card row per mod slot, a foot with total, price lines, Test fire / Reset / Buy & Fit.
- Look: glaze look with an orange (`#ff7a1a`) override on the active tab, buy button and title. No signage, no staff.
- Hardcoded: title/slogan from options, the orange, `STAT_ROWS`, `SOUND_NAMES`, inline styles for slogan, price lines, button row and colour chips.
- Staff: `staffOf('ammu-gnation')` (Corporal Hollis Pegg) only for quip toasts; the Pocket Kit passes no `quipShop`.
- Options to keep: `rootId` (two instances need two ids), `title`, `slogan`, `orderFee`, `feeLabel`, `quipShop`.
- Behaviour to keep: stat arrows, Owned/Fitted marks on cards, `orderCost`, preview/testFire/onFit/onClose deps.

## Plan

- A theme module per shop (`gunShopTheme.ts`, `glazeShopTheme.ts`) holds that shop's CSS and palette constants. Each shop module builds its own DOM structure with its own class prefix (`am-`, `pg-`). Panels inside Pay 'n' Glaze keep their `.gz-*` widget classes (shared with panel code) and are restyled under `#gta-glaze` by the theme CSS appended after `GLAZE_CSS`.
- Staff portrait: a small DOM gnome face built from `staff.look` colours (hat, shirt, beard) plus name, role and a quip line in a speech panel.
