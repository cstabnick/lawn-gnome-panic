Epic: FX14 A (the east, parallel) · Issue A2: the observatory as a postcard, the ants' open door and the mound kit (G5#19, G5#21, G5#4 kit, G5#25 kit)
Depends on: none · Agent: Sonnet · Dev port 5542

(The Environment section the lead gave you applies.)

## Goal
- G5#19: "The observatory dome is a dull grey drum ... reads as a grey octagonal tank with a flat lid and a small dark box on top (`a-obsdoor.png`). It has no sign by the door, no slit glow, and no colour." Fix: "a white or verdigris copper hemisphere with a visible open slit and the telescope tube poking out, lit at night, a stone drum with a door canopy, and a name plate on the drum."
- G5#21 kit: after the rent quest the ants' north door stands open with a warm glow inside: a new prefab `ant-door-open`.
- G5#4 kit (the Anthill's flanks are a featureless cone; the north door "looks like a disc laid on the slope rather than set into it"): new small prefabs for the mound: `ant-door-cut`, `ant-vent-hole`, `grit-heap`, `sugar-cube`.
- G5#25 kit (the tower cab is dark at night): name the tower's cab panes so the game can light them.

## Read first
- `packages/prefabs/src/catalog/gta-anthill-field.ts` (all: `anthill-observatory`, `ant-door`, `sugar-cube-crate`, `rootwell-control-tower`, `runway-edge-light`).
- `packages/prefabs/src/types.ts` (shapes, `glow`, `name`), `palette.ts` (why 'white' renders grey: pick swatches or 0xRRGGBB that read white / verdigris in daylight), `docs/roadmaps/prefab-library/_common.md` (rules and examine voice; ignore its worktree path).
- `src/campus/observatory.ts`: the game places `anthill-observatory` at (1258, 158), yaw -PI/2, scale 1 (its +z door faces west; the door spot is 10.5 m out); `ant-door` at the three `OBSERVATORY.antDoors` with `y: -0.4`, stood into the slope.
- Editor shots `a-obsdoor.png`, `a-ndoor.png`, `n-obs.png`.

## Change: `packages/prefabs/src/catalog/gta-anthill-field.ts` only
1. `anthill-observatory` (keep the id, footprint r 9, the door on +z at the same place, life-size, max 40 parts): a pale stone drum (~5.5 m, with a plinth course and a cornice ring) under a full hemisphere dome (verdigris copper 0x5f9e8a-ish, or white; your call, it must read as a dome from the campus 300 m away, not a lid). A visible open slit up the front of the dome (a dark recess band following the curve, from the cornice to past the top), named `name: 'slit'` on its parts, and the telescope tube clearly poking out of it (a thicker brass tube, ~0.35 radius, 3 m out). A door canopy over the +z door (a small pitched or curved hood on brackets), a brass finial. A blank pale name panel on the drum beside the door (a thin box ~2.4 x 0.6 named `name: 'name-panel'`, its face 0.02 proud of the drum) for the game's "THE ANTHILL OBSERVATORY" plate. Round windows on the drum keep `glow: true`. Update `about`.
2. `ant-door-open` (new, category 'prop', uses ['place'], footprint like `ant-door`): the same earth frame ring as `ant-door`, the round plank door swung open ~100 degrees on its hinges (standing out to one side), and inside the ring a warm glowing interior (a recessed disc with `glow: true`, honey/amber 0xffb648) so it reads as "the lights are on below". 5-6 examine lines.
3. `ant-door-cut` (new): a small cut in packed earth that frames an ant door set into a slope: two sloping earth cheeks either side and a packed-earth lintel arch over the top, open in the middle where the `ant-door` ring (radius 1.1, centre y 1.1) sits; about 3.4 m wide, 2.8 m tall, 1.6 m deep, front +z, earth colours (dirt, darker dirt). The game places it at the same spot and yaw as the door.
4. `ant-vent-hole` (new): a low ring of packed earth (~1.2 m across, 0.25 m tall) round a dark hole; `grit-heap` (new): a little heap of pale grit and crumbs (~0.8 m, 0.35 tall, two or three squashed balls); `sugar-cube` (new): one white sugar cube 0.25 m, slightly tilted, with a lighter top. All life-size, standing on y 0.
5. `rootwell-control-tower`: give the four cab panes `name: 'window'` (keep their geometry). Nothing else.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in this file.
- Shots on port 5542 (the dome is already placed): `obsdoor:1238,158,1.5708` (from the west, facing the door), `obsfar:1145,-140,0.32` (from the quad's south edge toward the Anthill), and `?time=night` `obsnight:1230,140,1.2`. The dome must read as a dome with an open slit and a telescope, the door with a canopy. Compare with `a-obsdoor.png`. The new small prefabs are placed by an epic B worker; you may skip shots of them.

## Out of scope
`src/campus/*` (other workers), every other catalog file.
