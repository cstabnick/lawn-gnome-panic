# W4-14: Pardonlin: bikes, a filled city, green spaces

Request: "make sure people are riding bikes in pardonlin, and that the place is actually filled up. if there are empty
spaces make them green spaces. there is no way a city this developed would have wide open green spaces."

Audit: [audit.md](audit.md).

## Shape

One epic. The work was cut by file ownership; the generator made the data, so most "issues" were one file each.

| Issue | Files | Done when |
|---|---|---|
| Probe: the open-area field and the audit | `src/pardonlin/openAreas.ts`, `openAreas.probe.test.ts` | the probe prints the open areas |
| Bikes: street cyclists on the cycle lanes | `src/pardonlin/life.ts` (`streetCycleRoutes`, `STREET_CYCLISTS`) | 47 cyclists ride |
| Districts own all the ground | `src/pardonlin/layout.ts` (gap rects added to the four districts) | every point of the town is in a district |
| Fill: shop racks and planting generator | `src/pardonlin/fill.ts`, `fill.data.ts` (generated), `fill.gen.test.ts`, `plans.ts` (`buildTown`) | zero open areas over 12 m |
| Regression test | `src/pardonlin/openAreas.test.ts` | zero open areas, at least 40 cyclists, a rack at each shop front |

## Rules this work follows

- Open area: an empty circle wider than 12 m (radius over 6 m) clear of every building, solid prop, tree (crown 2.5 m),
  road edge, footpath edge, the river (12.5 m from its centre line) and water, inside the town's strip.
- The fill never lands on a street or a lane: the field treats road, lane and footpath edges as walls, and every
  planted prop is checked with `footprintProblem(f, 0.3)`.
- Style is continental: plane trees with a bench under the crown, flower-bed courts, fountain squares ringed with
  benches and topiary, bike courts, box-hedge parterres. No lawn.
- The planting is committed as data (`fill.data.ts`) so the town costs nothing to build. Regenerate it with
  `GEN_FILL=1 npx vitest run src/pardonlin/fill.gen.test.ts` after any change to a district plan.
- Not touched: the talker spots, the sign faces (W4-11) and the shop code.
