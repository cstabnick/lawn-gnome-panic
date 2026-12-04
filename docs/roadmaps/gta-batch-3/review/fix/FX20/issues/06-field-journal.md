Epic: FX20-B (journals)
Depends on: none
Findings: G9#5 (should, D37) the Field journal inside the tablet; G9#32 (could) the "?" badge looks like a help button. Read sections 5 and 32 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
The Field journal (birding) list renders inside the Gnomlet with the kit; species cards no longer carry a round "?" badge.

## Read first
- `birding/journalUi.ts` (328 lines): `createJournalUi`, `renderList()` (the rarity badge ~lines 195-201), `renderHide()` (the hide counter tab, shown only `atHide`), `render()`, `open(t, at)`, `close()`, `refresh()`.
- `birding/birding.ts` ~lines 290-300 and ~455-470: `onJournal` toggles the journal; at the hide `journal.open('hide', true)`.
- `birding/scopeUi.ts` ~line 167: `registerAction('birdJournal', { run: () => handlers.onJournal() })`.
- `gnomlet/kit.ts`.

## Change
- `birding/journalUi.ts`: add `mount(root: HTMLElement): () => void` to `JournalUi` that renders the list (and, when `atHide` is true, the hide tab via `kitTabs`) with the kit: one `kitCard` per species (icon or swatch, name, meta lines as now), the count line as `.gnl-note`. G9#32: drop the round "?" badge; for an unseen or heard-only species write a small meta line "Rarity unknown" instead; seen species keep their rarity as a chip (tone 'info'). While mounted `isOpen()` is true and `refresh()` re-renders into root. `open(t, at)` stores tab and atHide, then `openGnomlet('birdJournal')`; `close()` closes the tablet if it shows the journal. Remove the old overlay, ✕, CSS and Escape handler once unused.
- `birding/birding.ts`: register `mountGnomletApp('birdJournal', (root) => journal.mount(root))`; `onJournal` becomes `toggleGnomletApp('birdJournal')`. Keep the hide path working (`journal.open('hide', true)` opens the tablet on the hide tab).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/birding` passes.

## Out of scope
`birding/scopeUi.ts` (read only), every other file.
