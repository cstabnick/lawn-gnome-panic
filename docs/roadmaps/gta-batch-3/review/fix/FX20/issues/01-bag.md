Epic: FX20-A (tablet panels)
Depends on: none
Finding: G9#5 (must, D37) for the Bag; G9#20 (Acorns written one way) inside it.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first; its Environment and Gnomlet contract apply).

## Goal
The Bag app opens inside the Gnomlet tablet (tabs Bag / Crumbs & Co. built with the kit), instead of closing the tablet and opening the grey bottom sheet.

## Read first
- `bag/bagUi.ts`: `createBagUi`, `render()`, `open(tab)`, `close()`, `refresh()`, the CSS.
- `bag/runtime.ts` lines ~160-200: `openSheet`, `deps.phone.addApp({ id: 'bag' ... run: openSheet })`, `registerAction('bag', { run: openSheet })`, the per-frame `ui.refresh()` while `ui.isOpen()`.
- `gnomlet/kit.ts`.
- `grep -rn "\.open('shop')\|bag.open\|ui.open(" games/gnome-theft-auto/src --include=*.ts` to find other callers (the Crumbs & Co. counter may open the shop tab).

## Change
- `bag/bagUi.ts`: add `mount(root: HTMLElement, tab?: BagTab): () => void` to `BagUi` that renders the same content into `root` with kit classes: a `kitTabs` row (Bag / Crumbs & Co.), a `.gnl-note` line "`formatAcorns(acorns)` in the wallet", one `kitCard` per item (icon = the existing `prefabIconElement` icon, title = name, meta = blurb and "×count", actions = Use and the quick-slot ☆/★ button as `kitBtn(..., 'ghost')`), prices through `formatAcorns`, `kitMsg` for errors. Empty bag: `kitEmpty({ icon: '🎒', text: 'Nothing in the bag yet. Crumbs & Co. sells snacks.', action: { label: 'Open Crumbs & Co.', run: () => switch to the shop tab } })`. While mounted `isOpen()` is true and `refresh()` re-renders into root. If the shop counter in the world calls `open('shop')`, make `open(tab)` route to the tablet too (store the wanted tab, then `openGnomlet('bag')`). Remove the old backdrop/modal path and its CSS once nothing uses it.
- `bag/runtime.ts`: `mountGnomletApp('bag', (root) => ui.mount(root, pendingTab))`; `openSheet` and the `registerAction('bag')` run become `toggleGnomletApp('bag')` after the blocked check.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in `bag/*`.
- `cd games/gnome-theft-auto && npx vitest run src/bag` passes.
- No inline styles; the Bag tile, its pin and the bag key all open the tablet on the Bag.

## Out of scope
Every file but `bag/bagUi.ts` and `bag/runtime.ts`.
