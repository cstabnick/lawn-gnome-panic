# W4-7 shop UI redesign: roadmap

Goal: Ammu-Gnation and Pay 'n' Glaze each get their own themed sheet (see audit.md). Behaviour unchanged.

| Epic | Done when | Issues |
|---|---|---|
| 1 (parallel) | each shop module and theme built; layout tests written against the contract below | A gun shop (Sonnet), B glaze shop (Sonnet), C two tests (Haiku) |
| 2 (lead) | tsc, vitest, build, smoke, screenshots, ITEMS.md | lead |

## Contract (both shops)

- `src/gunShopTheme.ts` exports `AMMU_THEME` (`{ accent: '#ff7a1a', ... }`, hex strings), `ammuSheetCss(rootId: string): string`, and `AMMU_TARGETS: readonly string[]` (CSS class selectors without the root, e.g. `.am-buy`, of every tappable control: close, weapon tabs, mod cards, test, reset, buy).
- `src/glazeShopTheme.ts` exports `GLAZE_THEME` (`{ accent: '#cfd8e3', ... }`, chrome), `glazeSheetCss(): string`, and `GLAZE_TARGETS` (same meaning; includes `.gz-tab`, `.gz-btn`, `.gz-card`, `.gz-swatch`).
- The CSS string has, for every selector in TARGETS, a rule whose block sets `min-height:<n>px` with n >= 44. It has a `@media (max-height:500px)` landscape block, `overflow-y:auto` on the list container, and `env(safe-area-inset-bottom` on the foot.
- Tests are pure (the package has no jsdom): they parse the CSS strings.
