# W4-19 tablet look

Goal: the Gnomlet feels like a real tablet using generated CSS only. See `audit.md`.

| Epic | Issues | Done when |
|---|---|---|
| 1 Tablet look | (a) `tabletStyle.ts` + wiring in `gnomlet.ts` (lead); (b) `tabletStyle.test.ts` (haiku-worker); (c) screenshots at 390x844 and 844x390 into `shots/` (Sonnet) | vitest, tsc, build, smoke pass; shots looked at |

Contract between (a) and (b): `TABLET_CSS`, `buildStatusBar`, `applyTabletStyle`, `showShutter`, `hideShutter` exported from `src/gnomlet/tabletStyle.ts`.
