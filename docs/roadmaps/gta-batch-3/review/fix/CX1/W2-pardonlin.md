Epic: CX1 epic 1 (regions). Issue W2: Pardonlin.
Depends on: none (foundation committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w2`. Regions: `pardonlin`.

## Goal
Nothing solid-looking in Pardonlin (districts, quays, wickets, roundabout islands) can be walked through, and the quays
and stairs stay walkable. Coverage report for pardonlin: 0 uncovered (bar requested allow entries).

## Files you own
`src/pardonlin/**` (town.ts, plan.ts, plans.ts, layout.ts, wickets.ts, districts/*.ts, ground.ts, ...) and
`src/roundaboutIslands.ts`. Nothing else (not `src/waterworks.ts`: another worker owns the canal bridges).

## Known uncovered (first audit, 375)
- `pardonlin-town`: `pl-quay-wall` x247, `pl-quay-wall-low` x91, `pl-quay-stairs` x7 (the canal quays). The world
  build's automatic pass gave them a box topped at the quay's full height; the audit still sees them uncovered (cov
  ~33%), because the walk floor beside them differs. Look at a few (positions in the report, e.g. (-1614.5, -536.7)) and
  at how `src/pardonlin/town.ts` places them (`out.push` of plan props, `p.solid`, `propFootprint` in plan.ts). Wanted:
  the quay top is walked on at street level, the canal face is a wall to a swimmer or boat, the stairs are climbable
  from the water to the street (steps <= 0.35 m: e.g. one box per step, or no collider on the stair flight and side
  walls only). If the automatic collider is wrong for them, opt the quay pieces out of the automatic pass by giving
  them their own correct colliders in town.ts (the pass skips a placement that already has >= 50% coverage) and say
  in your report which ones you consider correct as "walk-on structure" for an allow entry.
- `pardonlin-town`: euro-flower-trough x16, euro-washing-line x1, euro-geranium-pot x1, euro-vine-pergola x1: check
  each (partial cover; a trough holding a mowable box ball may stay open: the flora guard forbids a box over a
  mowable plant).
- `pl-bronze-hat-monument`, `pl-empty-plinth`, `lost-suitcase` (roundabout islands, `src/roundaboutIslands.ts`).
- `wicket-props` lost-suitcase x5, `wicket-travellers` (hand-built travellers? mesh islands) x3, `wicket-sign` x2
  (`src/pardonlin/wickets.ts`).

Pre-existing test failure in Pardonlin: stages `cafe-pardon-terrace`: "mark hector [-1527.1, 151.5] is inside a
collider" — a café chair/table got an automatic collider where a stage actor stands. Leave it (the clearances issue
handles stage marks) unless your change fixes it naturally.

## Done when
See _common.md "Checks", plus `npx vitest run src/pardonlin/` and `npx vitest run src/roundaboutIslands` (if a test
exists) pass.

## Out of scope
Every file outside `src/pardonlin/**` and `src/roundaboutIslands.ts`. The foundation files listed in _common.md.
