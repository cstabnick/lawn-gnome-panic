Epic: FX14 A (the east, parallel) · Issue A3: the Clod's back, Bedstraw's door, the Trencher's kitchen door, Plumbob's clock (G5#8, G5#14, G5#9, G5#13 kit)
Depends on: none · Agent: Sonnet · Dev port 5543

(The Environment section the lead gave you applies.)

## Goal
- G5#8: "The Clod shows a 50 m blank black wall to the campus. The north grandstand's back (stone-dark, 6 m high, 50 m long) faces the quad and the car park (`c-clod.png`, `c-park.png`)." Fix: "a lighter stone back with pilasters, a 'THE CLOD' lettered fascia, a turnstile gate in the middle, fixture posters and a ticket hatch."
- G5#14: "The Bedstraw House door looks broken: a lighter translucent rectangle above it and dithered noise at its foot (`c-bedstraw.png`)." Diagnosis (lead): in `rootwell-dorm` the plinth (18.1 x 1.0 x 8.1 at z 0, front face z 4.05) is coplanar with the front door (d 0.05 at z 4.025, front face 4.05): z-fight at the door's foot. The fanlight is `c: 'glass'` (alpha 0.35 by default) and shows the wall through it. Fix: give the door its own depth step (a door frame/surround standing proud, the door recessed or proud by 0.02+ of every other face, no two faces in one plane), an opaque fanlight (dark glass), and a step.
- G5#9 (part): the Trencher (refectory) gets a kitchen door at the back.
- G5#13 kit: a clock face on Plumbob Hall's front the game can light at night; the dorm's and the library's front windows marked so the game can light them.

## Read first
- `packages/prefabs/src/catalog/gta-campus-buildings.ts` (`rootwell-dorm`, `rootwell-refectory`, `rootwell-grandstand`) and `gta-campus-halls.ts` (`rootwell-plumbob-hall`, `rootwell-library`). All authored at HALF size: the game places them at scale 2 (so 1 prefab unit = 2 m).
- `packages/prefabs/src/types.ts`, `palette.ts`, `docs/roadmaps/prefab-library/_common.md` (rules; ignore its worktree path). Max 40 parts per prefab.
- `src/campus/buildings.ts`: the Clod is two `rootwell-grandstand`s at (1040, -111) yaw 0 and (1040, -79) yaw PI (each faces the pitch between them; the north one's BACK, local -z, faces the quad and the car park). Name plates are game text plates (another worker re-hangs them).
- `src/campus/types.ts` `CAMPUS_BUILDINGS` (where each stands and which way its front faces).
- Editor shots `c-clod.png`, `c-park.png`, `c-bedstraw.png`, `x-campusN.png`.

## Change (only these two files)
1. `rootwell-grandstand` back (local -z side; the back wall is now `stone-dark` 25 x 3 x 0.3 at z -2.15): lighter warm stone (not stone-dark), pilasters every ~2.5 units standing 0.08 proud, a plinth course and a cornice; in the middle a recessed gateway (a dark opening ~2 x 2.2 units with a stone lintel) for a turnstile the game stands in front of it; a ticket hatch beside it (a small window with a sill and a half-raised shutter); a blank pale fascia band across the top of the back (~10 x 0.5 units, named `name: 'fascia'`, face 0.02 proud) for the game's "THE CLOD" letters; two blank poster frames either side of the gateway (~1.0 x 1.4 units, the paper panel named `name: 'poster'`). No coplanar faces (every proud piece at least 0.02 out). Keep the front (tiers, seats, roof) as it is.
2. `rootwell-dorm`: fix the door as diagnosed above (door surround + step + opaque fanlight, every face in its own plane). Give the front window panes (`DARK_GLASS` parts on +z) `name: 'window'`.
3. `rootwell-refectory`: a kitchen door on the back (local -z): a plain door with a small canopy, a step and a vent hood above it. Keep within 40 parts.
4. `rootwell-plumbob-hall` (halls file): a clock face on the front (+z) high on the facade or a small clock turret: a round face (cyl, `rot: [90, 0, 0]`) with a dark rim and two hands, the face part named `name: 'clock-face'`, ~0.8 unit radius. `rootwell-library`: give the front window panes `name: 'window'`.
5. Keep every id, footprint, door position and the overall size (the game's colliders use the CAMPUS_BUILDINGS footprints). Update `about` lines you change.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in these files.
- Shots on port 5543 (all placed already): `clod:1040,-140,0` (north of the Clod, facing south at its back wall), `clodpark:1030,-170,0.3`, `bedstraw:1030,-292,3.14159` (Bedstraw's door, facing north), `plumbob:1180,-262,3.14159`, `trencherback:1275,-215,-1.5708` (in the gap behind the Trencher, facing west). Compare with `c-clod.png`, `c-bedstraw.png`. Iterate until the Clod's back reads as a stadium entrance, and the door is clean at close range.
- Optional: with the server up, `npm run zfight -- "http://localhost:5543/?at=1030,-298,3.14159"` (repo root) reports nothing on the dorm door.

## Out of scope
`src/campus/*` (other workers place the turnstile, letters and posters), every other catalog file.
