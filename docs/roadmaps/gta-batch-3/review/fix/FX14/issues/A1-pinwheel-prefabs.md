Epic: FX14 A (the east, parallel) · Issue A1: the pinwheels look like pinwheels; white masts (G5#26 must, G5#27, G5#28, G5#29)
Depends on: none · Agent: Sonnet · Dev port 5541

(The Environment section the lead gave you applies.)

## Goal
Editor, G5#26 (blocker): "each rotor is eight separate 0.8 m-wide sticks: four roots and four 'curled tips' at angles, with gaps between them. From below and close up they read as scattered planks round a pin, not a garden pinwheel's four folded triangular sails (`pinup-0.png`)." Fix: "rebuild the rotor as four broad triangular sails (thin wedges or custom triangles) folded toward the pin, each with a contrasting inner face (tint and white). Make the pin cap larger."
G5#27: "The masts are plain grey cylinders with red bands, and their plinths are square concrete slabs." Lore R-202: a "white-and-red mast"; they render grey. G5#28: Ragwort Coilspring is "she" in lore; the mast's examine says "he". G5#29 (decision D22): keep the name plates; the rotor's examine names vanes "Red One" and "Yellow Two" (fine, but make it fit "she paints the names on; only she knows what they mean").

## Read first
- `packages/prefabs/src/catalog/gta-pinwheel-campus-props.ts`: `giant-pinwheel-mast` and `giant-pinwheel-rotor` (all of both).
- `packages/prefabs/src/types.ts` (Part, shapes: `wedge` is [w, h, d], full height at +z; `cone`, `cyl`, `box`; `rot` in degrees x, y, z) and `packages/prefabs/src/palette.ts` (find out why 'white' renders grey: use a brighter swatch or 0xRRGGBB, e.g. 0xf6f6f2, and a strong red such as 0xd8342c).
- `docs/roadmaps/prefab-library/_common.md` (modelling rules, examine voice; ignore its worktree path).
- `src/campus/windFarm.ts`: how the game places them: mast at scale 2, rotor at scale 2 in a group at hub height 24 m, `rotor.position.set(0, -9, 0)` (the rotor's centre is its local (0, 4.5, 0) x 2), spun about the group's z axis; `tint` = the pinwheel's colour (red/yellow/blue), `trim` = white.
- The editor's shot `pinup-0.png` (see Environment).

## Change: `packages/prefabs/src/catalog/gta-pinwheel-campus-props.ts` only
1. `giant-pinwheel-rotor`: four broad triangular sails like a paper garden pinwheel, in the x-y plane facing +z, radius ~4.5 (the tip reach) around the pivot `hub` at local (0, 4.5, 0). Keep `pivots: { hub: [0, 4.5, 0] }`, keep every part in `group: 'hub'`, keep the lowest point at y 0 (+-0.03) and the id. Each sail: a broad triangle (a thin `wedge` laid flat, or two or three overlapping thin boxes stepped to a triangle, no visible gaps) whose outer corner curls forward (+z) toward the pin, so from the front you see four folded sails and from the side the fold reads. Each sail has an outer face in `tint` and an inner (folded) face in `trim` (white), so the four colours alternate tint / white round the wheel like the toy. Sails touch or overlap at the centre (no gaps), but no two box faces coplanar (offset 0.01+). A much larger pin cap (a ball or short cylinder ~0.45 radius at scale 1, pale or brass) on the front. Max 40 parts (aim 12-20).
2. Rotor `examine`: make the vane-name line fit D22: e.g. "Ragwort Coilspring has painted a name on every vane. Only she knows what Red One did to deserve it." (5-6 lines, voice rules in _common.md).
3. `giant-pinwheel-mast`: pole and housing a real white (0xf6f6f2 or a palette swatch that renders white), red bands a strong red. Plinth: no longer a bare concrete slab: a stepped plinth (a lower wider step and the top block) in a warm pale stone, still with a flat front face at local z 1.0 and top at y 0.5 (the game hangs a name plate flush on that face; keep the plinth 2.0 x 0.5 x 2.0 overall at scale 1). Keep the hub housing front at z ~0.6 and centre y 12 (the rotor hangs in front of it). Fix the pronoun: every "he" / "his" for Ragwort becomes "she" / "her" (Ragwort Coilspring is she). The examine line "Ragwort Coilspring has named this one Big Red..." is shared by all ten masts: make it generic ("Ragwort Coilspring has painted a name on the plinth. Only she knows what it means.").
4. Check the other prefabs in this file (`pinwheel-control-hut`, `pinwheel-substation`, `cable-drum`) for "he"/"his" about Ragwort and fix them.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in this file.
- Shots on port 5541 (the masts are already placed in the game): `pinup:850,-1185,3.14159` (from below, facing north up at the ridge), `pinside:830,-1215,1.5708`, `pinfar:850,-1120,3.14159`, and one `--size 390x844`. The rotors must read as four folded pinwheel sails, white and coloured, with a big pin, from below and from the road. Compare with the editor's `pinup-0.png`. Iterate until it reads as a garden pinwheel.

## Out of scope
`src/campus/windFarm.ts` (another worker changes its signs right now; the rotor's scale and offset stay as they are), every other catalog file.
