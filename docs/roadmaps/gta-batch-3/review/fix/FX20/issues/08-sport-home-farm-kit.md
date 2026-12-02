Epic: FX20-B (journals and kit)
Depends on: none
Findings: G9#6 (must, D37) in-tablet apps share no kit; G9#7 (should) bare empty states; G9#34 (could) small text inconsistencies; the Farm half of G9#10 (drop the dead-end Ledger promise). Read sections 6, 7, 10 and 34 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first; rule 2 "kit only, no inline style" is the heart of this issue).

## Goal
Race Club, Snowdrop, The Courts (Founders' Green), Hedgeworth, Home, Farm and the Unmown Checklist are built from the kit (no inline `style.cssText`, no bare browser buttons, no `border:1px solid currentColor`), with real empty states and consistent text.

## Read first
- `gnomlet/kit.ts` (the helpers).
- `winter/winterApp.ts`, `streetRace/raceApp.ts`, `sports/app.ts`, `golf/golfApp.ts`: their `open(root, ctx)`.
- `home/runtime.ts` ~lines 110-190: the Home app's `open`.
- `farm/farmApp.ts`: the Farm app (line ~77 says "...or in the Ledger app.").
- `unmown/checklistApp.ts`: its own CSS and tick marks.

## Change (each file: replace inline styles and own CSS with kit helpers; keep every number, button and behaviour)
- Cards: `kitCard({ title, meta, stats, actions })`; stat lines like "Best: 1:02.4" / "Runs finished: 3" / "Games: 0. Wins: 0." become `kitStats([['Best', ...], ['Runs finished', ...]])`, with `NONE` ("—") for none (never "–" or "-"). Buttons: `kitBtn` (the main ride/start action primary, the rest ghost). Status lines: `kitMsg`. Headings: `kitSection`.
- G9#34 text: card titles in Title Case ("The Wool Run", "The Tea-Tray Run": capitalise the display only, in the app, if the data is lower case); "Kerb Row Circuit · Street" (a "·" separator, never " - "); no full stops between stats.
- Unmown Checklist: keep its layout but swap its CSS for kit classes (`kitCard` per entry, `.gnl-tick` "✓" glyph as a non-interactive span for auto-ticks, an empty box "○" for not yet); its progress bar may stay as one small element with a kit-like look, but no inline colours other than the width.
- G9#7 empty states with `kitEmpty`:
  - Home with no flat: `{ icon: '🏠', text: 'Pip says the bench at Side-Valve is not a home. The First Kiln Bank has a flat at Saucer Court.', action: { label: 'Open Ledger', run: () => openGnomlet('ledger') } }`.
  - Farm not owned: `{ icon: '🌱', text: 'Windfall Croft is for sale: sign at the For Sale board by the croft gate, or in the Ledger.', action: { label: 'Open Ledger', run: () => openGnomlet('ledger') } }` (the Ledger gets a real Buy button for the croft in another issue, so this promise is now true).
  - Race Club / Snowdrop / Courts / Hedgeworth: where a card has no record yet, a meta line "Not tried yet" is enough (no empty state).
- Detail lines (`detail: () => ...`) in sentence case and Acorns through `formatAcorns` (e.g. Home's "loan 300 🌰" → `` `Loan ${formatAcorns(n)}` ``).
- The registered `group`/`order` fields may stay as they are (the tablet regroups by id).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- `cd games/gnome-theft-auto && npx vitest run src/winter src/streetRace src/sports src/golf src/home src/farm src/unmown` passes.
- `grep -n "cssText\|style\.\(margin\|padding\|border\)" ` over the seven files finds nothing left in the app bodies.

## Out of scope
`farm/types.ts`, `farm/runtime.ts`, `ownership.ts`, `ledger.ts` (another worker), `gnomlet/*`, every other file.
