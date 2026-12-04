Epic: FX20-B (journals)
Depends on: none
Finding: G9#5 (should, D37) the Hunting and Catch journals inside the tablet. Read section 5 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
The Gnomlet's Hunting journal and Catch journal apps open inside the tablet (journal content only, with the kit). The lodge counter and the Bent Pin shop keep their own sheets in the world (they are shops, not menus).

## Read first
- `hunting/lodgeUi.ts` (274 lines): `createLodgeUi`, `LodgeTab = 'lodge' | 'journal'`, how the journal tab renders, `open(t, at)`, `close()`, `isOpen()`.
- `hunting/hunting.ts` ~line 172: `createHuntHud(deps.ui, () => { lodgeUi.isOpen() ? close : open('journal', false) })`.
- `hunting/huntHud.ts` ~line 49: `registerAction('huntJournal', { run: onJournal })` (read only).
- `fishing/shopUi.ts` (360 lines): `createShopUi`, `ShopTab = 'shop' | 'journal'`, the journal tab render, `open(tab, atCounter)`.
- `fishing/fishing.ts` ~line 191: `createFishHud(deps.ui, input, () => { shopUi.isOpen() ? close : open('journal', false) })`.
- `gnomlet/kit.ts`.

## Change
- `hunting/lodgeUi.ts`: export a `mountJournal(root: HTMLElement): () => void` on `LodgeUi` that renders the journal tab's content with the kit (`kitCard` per species: name, meta lines, `kitStats` for counts/best; `kitEmpty` when nothing yet). While mounted, `isOpen()` returns true and the existing `refresh` (if any) re-renders into root.
- `hunting/hunting.ts`: `mountGnomletApp('huntJournal', (root) => lodgeUi.mountJournal(root))`; the HUD callback becomes `toggleGnomletApp('huntJournal')`.
- `fishing/shopUi.ts`: the same: `mountJournal(root)` on `ShopUi`, journal content only, kit classes.
- `fishing/fishing.ts`: `mountGnomletApp('fishJournal', (root) => shopUi.mountJournal(root))`; the HUD callback becomes `toggleGnomletApp('fishJournal')`.
- The counter sheets (`open('lodge', true)`, `open('shop', true)`) stay exactly as they are, journal tab included.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/hunting src/fishing` passes.

## Out of scope
`hunting/huntHud.ts`, `fishing/fishHud.ts`, every other file.
