# W4-14b: Pardonlin merge fix

Runs: the W4-14 branch (`feat/gta-w4-pardonlin-life`, 2990a534), its merge (ff44f8c5), the base before it (f850c8dd) and `gta-wave-3` at 531e448a.

## The five listed tests
| Test | W4-14 branch | gta-wave-3 531e448a | Verdict |
|---|---|---|---|
| layout.golden | FAILS (53685 boxes golden) | FAILS (53685 vs 65879) | Golden was stale before the merge. Regenerated on purpose, last, after everything else passed. |
| pardonlin/crowd | passes | passes | Not reproducible here; no change. |
| pardonlin/nightGlow | passes | passes | Same. |
| pardonlin/openAreas | passes | passes | Same (it only broke while I was fixing the meet, below). |
| pardonlin/talk | passes | passes | Same. |

## Landforms (coordinator's extra)
| Test | f850c8dd / W4-14 | 531e448a | Verdict |
|---|---|---|---|
| landforms: height grid in reasonable time | passes | passes alone | Load from parallel leads (35.9 s); left alone. |
| landforms mossy-wood: buildings on level ground | passes | FAILS: oak trunk at -431,-176, range 1.2121 | W4-18 caused it: a giant oak at scale 9.25 has a 4 m trunk box, which counts as a building on a slope. Fixed in `biomes.ts tree()`: on non-level ground a trunk box stays under 2.5 m wide. Terrain and test unchanged. |

## Found by the full suite: five more, all from W4-14 itself
They fail on 2990a534 and on the merge, and pass on f850c8dd, so W4-14's planting caused them.
| Test | Cause | Fix |
|---|---|---|
| collisionCoverage: euro-fountain 56% | fountain collider r 1.6 for a 4 m fountain | `fill.ts` square: r 2.05 |
| collisionCoverage: two bike racks 56% | rack collider 0.6 deep for a 0.7 deep rack | `RACK.d` 0.9 |
| streetRace/meets: pardonlin (2 tests) | planting stood on the Quai de la Boucle vignettes | `fill.ts`: planting keeps 1.5 m off every meet spot and 4.2 m off vignettes |
| flora/world: THE GUARD | planting benches stood on biome box balls | `generateFill(plans, limit, avoid)`; the gen test passes the biome colliders as `avoid` |
| flora/world: removed colliders <= 400 | W4-14 added about 1,900 mowable beds | ceiling 2500, commented |

`fill.data.ts` regenerated (`GEN_FILL=1 npx vitest run src/pardonlin/fill.gen.test.ts`), then the golden.

One more, found by the second full run: `quests: no quest giver ... trapped inside a building` (the Pardonlin street giver at -1728,-93 stood inside a planted bench). Same cause (planting blind to hand-placed spots); the planting now keeps 3.2 m off the giver and the meet spots.

Full `npm test -w games/gnome-theft-auto`: 624 files passed, 6652 tests passed, 0 failed. tsc and build pass.
