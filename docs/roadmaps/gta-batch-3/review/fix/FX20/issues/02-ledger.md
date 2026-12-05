Epic: FX20-A (tablet panels)
Depends on: none
Findings: G9#5 (must, D37) Ledger; G9#10 (should) dead-end "buy in the Ledger app" and status chips; G9#20 (should) Acorns one way. Read sections 5, 10 and 20 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
The Ledger renders inside the Gnomlet with the kit; every property row has a status chip (Yours / For sale) and a Buy button whenever the property can be bought remotely; Acorns read "5,000 🌰" everywhere in it.

## Read first
- `ledger.ts` (whole file, 285 lines).
- `ownership.ts` lines ~1-60: `PropertyDef` (`buyHint?: string`), `listProperties`, `buyProperty`.
- `farm/types.ts` ~line 76 (`buyHint`), `farm/runtime.ts` ~line 86, `home/types.ts` ~line 20.
- `gnomlet/kit.ts`.

## Change
- `ownership.ts`: additive only: `PropertyDef.remoteBuy?: boolean` with a doc comment ("Can be bought from the Ledger app. When absent and buyHint is set, the Ledger shows the hint instead of Buy.").
- `farm/runtime.ts`: the farm's PropertyDef gets `remoteBuy: true`. `farm/types.ts`: the farm `buyHint` becomes 'Signed for at the For Sale board by the croft gate, or here in the Ledger.'. Leave `home/types.ts` as is (the flat is signed at the bank counter only).
- `ledger.ts`: `mountGnomletApp('ledger', (root) => ...)` rendering with the kit: a `.gnl-note` "`formatAcorns(acorns)` in the wallet"; `kitSection('Owed')` with the Kiln-Debt card (meta `formatAcorns(remaining)`, or chip 'Paid off' tone 'yours') and one card per loan ("`formatAcorns(remaining)` of `formatAcorns(principal)` left", buttons Pay 50 / Pay all); a `.gnl-note` "Total owed `formatAcorns(n)`"; `kitSection('Property')` with one card per property: meta blurb, "Price `formatAcorns(price)` · `formatAcorns(down)` down · rest on a loan", chip `Yours` (tone yours) when owned else `For sale` (tone sale); action Buy when `propertyAction(...) === 'buy'`, else the hint as a meta line. Errors in `kitMsg`. Toasts use `formatAcorns` ("Paid 50 🌰 off the ..."). The phone app's `detail` becomes `` `${formatAcorns(acorns)} · owe ${formatAcorns(owed)}` ``. While mounted `isOpen()` is true; actions re-render into root. Remove the old backdrop/modal, its CSS and its Escape handler; the phone app `run()` becomes `openGnomlet('ledger')`.
- Export a pure helper from `ledger.ts`: `propertyAction(def: Pick<PropertyDef, 'buyHint' | 'remoteBuy'>, owned: boolean): 'owned' | 'buy' | 'hint'` and test it in a new `ledger.test.ts` (owned → 'owned'; remoteBuy → 'buy'; buyHint without remoteBuy → 'hint'; neither → 'buy'). `ledger.ts` must stay importable in node for that test (no DOM at import time; it already only touches the DOM inside `createLedger`).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/ledger src/ownership src/farm` passes.

## Out of scope
`farm/farmApp.ts` (another worker), `home/*`, `hud.ts`, `gnomlet/*`.
