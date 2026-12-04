# R2-FX01 roadmap: ground paint soft edges

Brief: [../R2-FX01-ground-paint-soft-edges.md](../R2-FX01-ground-paint-soft-edges.md).

| Epic | What | Done when | Issues |
|---|---|---|---|
| 1 Foundation (lead) | One blended ground material for every chunk (texture array + RGBA8 paint texture, noise-warped 4-cell blend with clumpy per-kind weights, a weighted overlay); JS paint rules in `src/paintRules/` (east moved there; north, coast, west stubs); `GROUND_BLEND`, `OVERLAY_SOLID`, `paintShadeBytes()` | build + paint tests pass; shots show soft borders | lead |
| 2 Regions (parallel) | N north frost weight, tarn shore, Brim Gap fills; E Pinwheel crest (D68) + lore; C coast strand + dunes + marram; W west fields, croft, Wader's Rest | each issue's tests + shots | 4 (Sonnet: tuning needs taste) |
| 3 Lead | Capwood Run road-edge band (G4#22), settling snow (G4#4), docs/rendering.md, re-shoots, perf, zfight, smoke, result.md | the brief's checks | lead |

The kernel is not touched: the JS rules run after it, so the raw-grid parity test still holds and no Wasm rebuild is
needed. Issues: `_common.md` (pasted into each), `N-north-frost-shore-fills.md`, `E-pinwheel-crest.md`,
`C-coast-strand.md`, `W-west-country.md`.
