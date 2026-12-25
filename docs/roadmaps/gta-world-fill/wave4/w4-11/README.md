# W4-11 procedural sign builder

Goal: `@lawn/signs` (`packages/signs`) builds sign faces as plain data from a seed, a theme and a text; Pardonlin's signs use it.

| Epic | Done when | Issues |
|---|---|---|
| 1 Package + wiring (lead) | `npm test -w packages/signs`; GTA tsc, build, smoke | types, data, builder, tests, GTA adapter `signFaces` and `paint` in `pardonlin/town.ts` |
| 2 Tool + docs (one haiku worker, parallel) | `node tools/sign-sheet.mjs` writes `sheet.svg` | `tools/sign-sheet.mjs`, `packages/signs/README.md` |

Contract: `makeSign(req)` / `makeSignSet(seed, texts, opts)` return `SignFace` (outline, palette, border, decor, glyph runs). No canvas, no three.js.
Known limit: the plate is a rectangle in the atlas, so outlines (swallowtail, oval, scallop) are not cut out in the game; shape shows through palette, border and decor. Hangers are not drawn in the game (the plate carries no space above it).
