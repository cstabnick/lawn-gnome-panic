# W4-6: car-owned customization tags

Goal: the Pay 'n' Glaze (and Wingwright's Slipway) menu shows only what the vehicle can be customised with, read from a
`customize` list on the vehicle spec instead of hardcoded kind checks.

- Tag list and `VehicleSpec.customize`: `src/types.ts` (`CUSTOMIZE_TAGS`).
- Tag to option table, `customizationsFor(spec)`, `offers(spec, tag)` and the shared tag sets: `src/glaze/tags.ts`.
- Each `VEHICLES` entry in `src/config.ts` names its tag set.
- Panels declare `tags`; a tab shows when the vehicle offers one of them, and each section inside builds only when `ctx.offers(tag)`.
- Tests: `src/glaze/tags.test.ts`. Audit of the old rules: `audit.md`. Shots (390x844): `shots/`.

Cut: foundation (types, tags.ts, config tags) and the panel/menu change were done by the lead in one pass (the pieces share
one interface and total about 150 lines of mostly mechanical edits, so no worker issues were launched).
