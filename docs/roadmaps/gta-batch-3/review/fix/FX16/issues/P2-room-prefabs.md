Epic: FX16 wave 1
Depends on: none
Issue: P2 (haiku-worker)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
Eleven new room-dressing prefabs exist in `packages/prefabs/src/catalog/gta-west-rooms.ts`, for DJ Moleman's burrow, Loamdeep's tunnels, the Flock's Big Tent and Brassknock Manor's tasting hall.

## Read first
- `docs/roadmaps/prefab-library/_common.md`: the modelling and data rules, examine voice, checks. (Ignore its "Environment" worktree path; use the working directory above.)
- `packages/prefabs/src/types.ts`, `packages/prefabs/src/palette.ts`.
- `packages/prefabs/src/catalog/gta-loamdeep.ts`: style of the mole prefabs (`mole-lamp-lit`, `root-arch`, `moss-rug`).

## Change
`packages/prefabs/src/catalog/gta-west-rooms.ts` (exists, exports `GTA_WEST_ROOMS: PrefabDef[] = []`, already registered in `catalog/index.ts`): add these to the array. Sizes are in metres-ish units (1 = a gnome's height); every one stands on y = 0, centred, front +z.

1. `record-stack` (prop): a leaning stack of 6 to 8 black discs (thin cylinders, about 0.34 across, 0.012 thick) piled slightly askew (small x/z offsets, small `rot`), each with a coloured paper label (a thinner smaller cylinder on top, red / cream / green / mustard). Height about 0.15.
2. `supper-cloche` (prop): a plate (`'white'` flat cylinder 0.3 across) with a glass dome over it (a half `ball` squashed, light blue-white number, `glow: false`) and a small knob on top; a little brown blob of supper visible under it. About 0.22 tall.
3. `chandelier` (prop): a hanging brass chandelier as it would hang from a ceiling but modelled standing on y = 0 for the build (the game lifts it with `y:`): a central brass column (about 0.9 tall), a ring of 6 arms (thin cylinders) at about 0.35 height, a candle (cream cylinder) and a small flame (`glow: true`, warm yellow) on each arm end, and a chain stub on top. About 1.1 wide.
4. `window-curtains` (prop): a pair of heavy drawn-back curtains for a window about 1.6 wide and 1.9 tall: a brass rod across the top (thin cylinder lying along x, 2.2 long, at y about 2.0), and on each end a gathered curtain (a tall box or a few tall thin boxes, 0.45 wide, 0.12 deep, from y 0.1 to the rod), held by a gold tie-back band at about 1.0 height. Curtain cloth `c: 'tint'`, default `tint: 0x6e1e2a` (oxblood). Lowest point y = 0 (let the curtains reach the floor).
5. `dust-sheet-chair` (prop): an armchair shape under a white dust sheet: a rounded lump (boxes with a squashed ball on top) in an off-white number like 0xe9e4d8, with the sheet's hem draping to the floor (slightly wider skirt) and two wooden chair feet peeping out at the front. About 0.8 tall, 0.8 wide.
6. `reed-mat` (prop): a round woven reed mat, flat: a cylinder 1.3 across and 0.02 thick in straw colour, with three concentric thinner darker rings on top (flat cylinders/`ring` laid flat) for the weave. Total height at most 0.04.
7. `woven-runner` (prop): a long woven rug runner, flat: a box 1.2 wide, 0.02 high, 2.6 long along z, warm russet (`c: 'tint'`, `tint: 0x8a4a2a`), with two cream stripe boxes along its length and short tassel boxes at both ends. Height at most 0.04.
8. `timber-prop-arch` (prop): a mine-style tunnel prop: two upright timber posts (boxes 0.18 x 0.18, 3.6 tall) 3.4 apart (at x = -1.7 and +1.7) and a cross beam on top (box 3.8 long along x, 0.22 x 0.22) at y about 3.7, plus two small diagonal braces in the top corners. Weathered wood brown. Total height about 3.85, width about 3.8 (the largest-side limit is 3: if the test's "largest side between 0.03 and 3" fails, scale the whole thing down to 2.9 wide and 2.95 tall; the game rescales it with `size`).
9. `hanging-roots` (prop): a cluster of pale roots that hang from a ceiling, modelled upside-down-safe: 5 to 7 thin tapering roots (cones pointing DOWN, i.e. `rot: [180, 0, 0]`, pale tan 0xd8c8a0 and darker 0xa08a60) of different lengths 0.3 to 0.9, all with their tops level at y = 0.9 and bottoms reaching down toward y = 0, plus a flat clod of earth on top (a squashed dark brown ball at y about 0.9). Lowest point at y = 0 (the longest root tip). The game lifts it with `y:` so the clod touches the ceiling.
10. `pink-ribbon-garland` (prop): a long pink ribbon tied in a big bow on a short reed pole: a thin pole (0.03 across, 1.6 tall, straw), a bow at the top (two squashed balls or two flat boxes angled as loops, plus a knot) and two ribbon tails trailing down and fluttering (thin flat boxes, angled), all hot pink 0xf06aa0. Gnomes say pink is for the Lady only: write the examine lines so the ribbon is plainly hers (an offering), never anyone else's.
11. `cup-stack` (prop): a wobbly stack of 5 small tea cups (short cylinders 0.1 across, 0.06 tall, cream with a thin grey-green band) stacked mouth-down on a saucer, slightly offset each. About 0.32 tall.

Write 5 or 6 `examine` lines for each, in the voice described in `_common.md`, and `tags` with the nouns.

## Contract
Ids exactly as numbered above. Other workers place them with `kit.put(id, x, z, yaw, opts)` (`opts.size` rescales; `opts.y` lifts; `opts.tint` recolours `c: 'tint'` parts). Each must stand on y = 0, front +z.

## Done when
- `npx tsc --noEmit -p packages/prefabs` shows no error in `gta-west-rooms.ts`.
- `npm test -w packages/prefabs` passes every test naming your eleven ids (and the whole suite unless another worker's file is mid-edit).

## Out of scope
Every other file, including `catalog/index.ts`, `gta-golf-dressing.ts` (another worker), anything under `games/`.
