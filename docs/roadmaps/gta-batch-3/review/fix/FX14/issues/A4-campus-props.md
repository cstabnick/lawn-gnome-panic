Epic: FX14 A (the east, parallel) · Issue A4: the sundial, the founder's plumb bob, a giant cheque, Ragwort's hat text (G5#18, G5#17 kit, G5#28)
Depends on: none · Agent: Sonnet · Dev port 5544

(The Environment section the lead gave you applies.)

## Goal
- G5#18: "The founder's sundial is a giant witch's hat. `quad-sundial` (size 1.6) beside the statue reads as a dark green cone, as tall as a gnome (`y-statue.png`, right edge). The statue's plumb bob doesn't read at any distance." Fix: "a low plinth and a flat dial, and enlarge the plumb bob, or give it gold."
- G5#17 kit: "the giant HOA cheque isn't giant: a 0.9 x 0.5 m plate on a table." Make a presentation cheque prefab, 2.4 x 1.1 m, that leans on the table.
- G5#28: Ragwort Coilspring is "she" in lore; `pinwheel-hat`'s examine says "he" (gta-campus-gear.ts lines ~96-97).

## Read first
- `packages/prefabs/src/catalog/gta-campus-props.ts`: `founder-statue`, `quad-sundial`.
- `packages/prefabs/src/catalog/gta-campus-gear.ts`: `pinwheel-hat` examine lines.
- `packages/prefabs/src/types.ts`, `palette.ts`, `docs/roadmaps/prefab-library/_common.md` (rules; ignore its worktree path).
- `src/campus/grounds.ts` (the statue at the quad centre (1145, -202), `size: 3.6`; the sundial at (1151.4, -195.6), `size: 1.6` = its longest side becomes 1.6 m) and `src/campus/story.ts` around line 175-190 (the cheque plate on the Dean's table at (1068, -255) beside the Dean's lodge).
- Editor shot `y-statue.png`.

## Change
1. `quad-sundial` (gta-campus-props.ts): a low, wide garden sundial: a stout stone pedestal (short column with a base and a cap) carrying a flat round brass dial with hour marks and a triangular gnomon. Proportions: at the game's `size: 1.6` it should stand ~1.0 m tall with a ~1.6 m dial (so the longest side is the dial's diameter). Nothing cone-like.
2. `founder-statue`: make the plumb bob (whatever part the statue holds or wears as its plumb bob; read the parts) big and gold (`c: 'gold'` or 0xd4af37, ~2x its size), so it reads from 20 m. Keep the statue's overall size and footprint.
3. New `presentation-cheque` (gta-campus-props.ts, category 'prop', uses ['place'], a `footprint` so it may be life-size): a big cardboard presentation cheque 2.4 m wide x 1.1 m tall x 0.04 thick, leaning back ~15 degrees on two small foot blocks (its lowest point on y 0), a pale paper face with a printed-looking border band, the face named `name: 'cheque-face'` and facing +z. The game prints the text on it. 5-6 examine lines in the voice (it is the HOA's grant to the university; the HOA is the butt of the joke).
4. `pinwheel-hat` (gta-campus-gear.ts): every "he"/"his" about Ragwort becomes "she"/"her". Check every other line in both files that names Ragwort.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in these files.
- Shot on port 5544: `statue:1145,-188,3.14159` (facing north at the statue and the sundial beside it) and the same at `--size 390x844`. The sundial reads as a low sundial and the plumb bob is gold and visible. Compare with `y-statue.png`. (The cheque is placed by an epic B worker; no shot needed.)

## Out of scope
`src/campus/*`, every other catalog file.
