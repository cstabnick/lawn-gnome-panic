Epic: FX14 A (the east, parallel) · Issue A5: the campus kit: gate arch and leaves, turnstile, window rows, backs, quad games (G5#7, #8, #9, #10 kit)
Depends on: none · Agent: Sonnet · No dev server needed

(The Environment section the lead gave you applies.)

## Goal
New prefabs that epic B places round Rootwell University (an old learned campus: stone, wrought iron, ivy, gravel; red and gold college colours 0xb02a2a / 0xd4af37):
- G5#10: "lore speaks of 'the gate arch: ROOTWELL UNIVERSITY'. The build has two bare 3.2 m stone pillars ..." Fix: "an iron arch over the drive with the name in letters ... and gate leaves swung open."
- G5#8: "a turnstile gate in the middle" of the Clod's back.
- G5#9: "seen from outside the campus the halls show plain walls with no doors, bins, pipes, bike sheds or windows. ... Dress the backs with bins, a kitchen door, a coal chute, ivy decals and window rows on the long faces." (Bins: `gta-wheelie-bin`; ivy: `euro-ivy-wall` exist already.)
- G5#7: the quad's games: "a croquet or hoop game, a bicycle on its side".

## Read first
- `packages/prefabs/src/catalog/gta-east-kit.ts` (your file: an empty array `GTA_EAST_KIT`, already registered in the catalog index).
- `packages/prefabs/src/types.ts` (PrefabDef, Part, shapes: box, cyl, cone, ball, ring, pill, wedge; `mirror`, `name`, `glow`; `footprint` makes a prop "life-size" so the 3 m size limit becomes 30 m), `palette.ts`, `docs/roadmaps/prefab-library/_common.md` (modelling rules and the examine voice; ignore its worktree path and its "do not invent named characters" is fine here).
- Examples of the style: `packages/prefabs/src/catalog/gta-campus-props.ts`, `gta-euro-garden.ts` (`euro-iron-railing`).
- Search first so you do not duplicate: `grep -n "id: '" packages/prefabs/src/catalog/*.ts | grep -i -E "bike|bicycle|croquet|hoop|turnstile|gate|chute"`. If a bicycle prefab already exists, skip `fallen-bicycle` and say which id to use.

## Change: `packages/prefabs/src/catalog/gta-east-kit.ts` only
All life-size metres (give each a `footprint`), front +z, standing on y 0, centred, category 'prop', uses ['place'], tags including 'gta' and 'rootwell', 5-6 examine lines each in the voice. Max 40 parts each.
1. `rootwell-gate-arch`: a wrought-iron arch over an 11 m drive. Two slim iron posts at x +-5.0 (they stand just inside the existing 1.2 m stone pillars at x +-5.5), a curved or stepped iron top at ~5.6 m with scrollwork (rings, thin bars), and a blank black iron name board across the top centre (~6.4 x 0.9, centre y ~5.0, both faces at z +-0.06, named `name: 'name-board'`) for the game's gold letters, a small gold finial. Thin parts only: it must not block the view.
2. `rootwell-gate-leaf`: one wrought-iron gate leaf 4.4 m wide x 2.0 m tall, vertical bars with spear tips, two rails, a scroll at the top; the hinge edge at local x -2.2 and the free edge at +2.2 (centred). The game swings two of them open against the pillars.
3. `clod-turnstile`: a pair of stadium turnstiles in a short iron frame ~2.2 m wide x 2.3 m tall (two posts, a top rail, two three-armed turnstiles at waist height, a little "IN" plate frame), to stand in the grandstand's recessed back gateway.
4. `rootwell-window-row`: a row of five tall sash windows ~9 m wide x 1.8 m tall for a blank wall, mounted flat (all parts within z 0..0.12 so the game stands it 0.03 m off a wall): stone sills, white frames, dark glass panes each named `name: 'window'` (the game lights them at night). Its back (z 0) is flat.
5. `coal-chute`: an iron coal hatch at the foot of a wall: a sloped iron lid on a small brick box ~1.2 x 0.6 x 0.8 with a little coal spill.
6. `bike-shed`: a lean-to bike shelter ~6 m long x 2.2 m tall x 2 m deep: posts, a sloped corrugated roof, a rack with two or three bikes' worth of hoops (no bikes needed).
7. `croquet-hoop` (a white wire hoop ~0.4 m wide), `croquet-mallet` (lying on its side, ~0.9 m), `croquet-ball` (one ball ~0.1 m radius, `c: 'tint'` with a default tint red), `croquet-peg` (a striped peg 0.5 m: blue, red, black, yellow bands).
8. `rolling-hoop`: a wooden play hoop ~0.9 m across standing upright (a `ring`) with its stick leaning beside it.
9. `fallen-bicycle` (only if none exists): a bicycle lying on its side on the grass (two wheels as rings laid flat-ish, a frame, handlebars, a basket of books), ~1.7 m long.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in your file.
- Read the file top to bottom once, checking each prefab against the look asked for. In your report list every id with its overall size (w x h x d) and the `name`d parts and where they are, so the epic B workers can place them.

## Out of scope
Every other catalog file, `src/**`.
