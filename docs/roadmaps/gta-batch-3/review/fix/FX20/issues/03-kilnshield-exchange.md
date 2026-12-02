Epic: FX20-A (tablet panels)
Depends on: none
Findings: G9#5 (must, D37) Kiln-Shield and Kerbside Exchange; G9#4 (blocker) Exchange rows squash; G9#33 (should, D43) locked contracts; G9#7 (should) Kiln-Shield empty state; G9#28 icon. Read sections 4, 5, 7, 28, 33 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
Kiln-Shield and the Kerbside Exchange render inside the Gnomlet with the kit. Exchange rows never overlap; Locked shows only the next two contracts then "and N more"; an unlocking mission is named only if the player has seen it in the journal.

## Read first
- `lockup/insurance.ts` (335 lines): `createInsurance`, `render()`, `open()`, `close()`, `deps.phone.addApp({ id: 'kiln-shield' ... })`.
- `city/exchangeApp.ts` (242 lines): `exchangeRows(...)` (top of file), `ExchangeRow` (`state`, `note` e.g. "After '<mission>'"), `installKerbsideExchange`, the phone app.
- `quests/quests.ts`: what `getJournal()` returns (`quests`, `givers`, `saves`, `activeId`) and `QuestSave.state`.
- `gnomlet/kit.ts`.

## Change
- `lockup/insurance.ts`: `mountGnomletApp('kiln-shield', ...)` with the kit (a card per vehicle, prices via `formatAcorns`, the existing actions as `kitBtn`). Empty state: `kitEmpty({ icon: '🛡', text: 'Nothing in your garages to cover yet. Park a ride in a Lock-Up and Kiln-Shield will quote it.', action: { label: 'Open Ledger', run: () => openGnomlet('ledger') } })`. Old backdrop/modal, CSS and Escape handler removed; `open()` routes to `openGnomlet('kiln-shield')`.
- `city/exchangeApp.ts`:
  - `mountGnomletApp('kerbside-exchange', ...)`: a `.gnl-note` "Dot Pennywort's board · Central Bus Stop", then sections Active, Open, Locked, Done, each list inside a `div.gnl-list` (children never shrink). Each row is a `kitCard` (title, plus a 'City' chip tone 'info' when `r.city`; meta "who · place"; meta `` `${formatAcorns(r.reward)} · ${note}` ``). Active and Open cards get `kitBtn('Show on map', ...)` doing what the old row click did (the toast, and `pinGiver` for open rows), then `ctx.close()`. Done: a `.gnl-note` "N of M jobs done".
  - D43: Locked lists only the first two locked rows (existing order), then a `.gnl-note` "and N more" when more exist. A locked row keeps its "After '<title>'" note only if that unlocking quest has been seen in the journal (its save exists with state open, active or done); otherwise its note reads "Later in the story". Write this as a pure exported function `lockedPreview(rows: ExchangeRow[], seen: (questId: string) => boolean, max = 2): { shown: ExchangeRow[]; more: number }` (returns copies with `note` rewritten) and test it in `city/exchangeApp.test.ts` (create or extend). You need the unlocking quest id per locked row: read how `exchangeRows` builds the "After ..." note and expose it on `ExchangeRow` as `unlockedBy?: string`.
  - G9#4: remove the old overlay entirely and make `open()` route to `openGnomlet('kerbside-exchange')`; if you must keep it, add `#gta-exchange .ex-row{flex:none}`.
  - G9#28: the app icon becomes '📋' (📌 is the pinned-tile glyph).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/city src/lockup` passes.

## Out of scope
`quests/*`, `gnomlet/*`, `ledger.ts`, every other file.
