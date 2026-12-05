Epic: FX14 B (the east, placement; after epic A) · Issue B2: the quad broken up: avenues, shade trees, a reading lawn, croquet, hoops, a bicycle (G5#7)
Depends on: epic A (prefabs in `gta-east-kit.ts`: `croquet-hoop`, `croquet-mallet`, `croquet-ball`, `croquet-peg`, `rolling-hoop`, `fallen-bicycle`) · Agent: Sonnet · Dev port 5562

(The Environment section the lead gave you applies.)

## Goal
Editor (G5#7): "The quad is too big and too empty for gnome scale. The quad lawn is 130 x 125 m with only the statue and a sundial in the middle ... From any side the far buildings look small and distant, and the middle of the picture is striped grass (`c-quadw.png`, `c-quadn.png`, `c-quads.png`)." Fix: "keep the footprint but break the lawn up: two crossing tree-lined walks (the diagonals exist as gravel, so plant them), a few big shade trees with students under them, a reading lawn with rugs and books, a croquet or hoop game, a bicycle on its side ... Planting alone would make it feel half the size."

## Read first
- `src/campus/quad.ts` (your file: a stub `buildCampusQuad(scene, boxes)`, already called from `campus/index.ts`).
- `src/campus/types.ts`: `CAMPUS.quad` (x 1080..1210, z -265..-140), `CAMPUS.quadCentre` (1145, -202), `QUAD_SPOTS` (shadeWest (1103, -202), shadeEast (1187, -202), reading (1123, -160), croquet (1168, -161), hoops (1145, -238), bicycle (1151, -177, yaw 0.6), mowStrip x 1104..1186, z -257..-249).
- `src/campus/grounds.ts`: the ring path (1.5 m inside the quad edge, 3 m gravel), the four diagonal paths from the ring's corners to the plaza (radius 7 round the statue), the hedges along the north and south sides, the benches, lamps and planters on the ring. Another worker adds four lamps along each diagonal (1.6 m off the path edge) right now: keep trees 5 m or more from a diagonal's centre line.
- `src/campus/life.ts`: the walkers' routes (stay off them by 1.5 m), the paper-plane pair at (1139..1151, -152), the students another worker stands at the QUAD_SPOTS (rw-shade-*, rw-read-*, rw-croquet-*, rw-hoop-*: within ~5 m of each spot): leave room for them.
- `src/homes/pieces.ts` (`buildPieces`, `HomePiece`), `src/cull.ts` (`buildStaticCells` for many small things). Tree prefabs already used on campus: `euro-plane-tree`, `giant-oak` (scale 3). Rugs: `rug` or `picnic-blanket-spread`; books: `book-pile`, `red-book`; `bench`, `park-bench`.
- Editor shots `c-quadw.png`, `c-quadn.png`, `c-quads.png`.

## Change: `src/campus/quad.ts` (and a new `src/campus/quad.test.ts`) only
1. Avenues: plant both diagonals as tree-lined walks: trees on both sides, 5 m off each diagonal's centre line, every ~12 m from 6 m inside the ring corner to 4 m short of the plaza (a smaller tree than the giant oaks: e.g. `euro-plane-tree` at scale ~0.8; choose by look). Solid trunks (small colliders).
2. Two big shade trees at `QUAD_SPOTS.shadeWest` / `shadeEast` (`giant-oak` scale ~3.2), each with a bench or a rug under it.
3. The reading lawn at `QUAD_SPOTS.reading`: three rugs at different angles, piles of books, a mug, a satchel or two, not solid.
4. Croquet at `QUAD_SPOTS.croquet`: a 12 x 8 m lawn court: six hoops and a centre peg laid out like a real court, two mallets on the grass, four balls (tints blue, red, black, yellow), one ball stranded far off.
5. The hoop game at `QUAD_SPOTS.hoops`: two `rolling-hoop`s, one rolled off and fallen on its side 6 m away.
6. A `fallen-bicycle` at `QUAD_SPOTS.bicycle` (if that id does not exist, use the id epic A's report named).
7. Nothing inside the mow strip, within 1.5 m of a walker route, on a path, or within 8 m of the statue (the plaza stays open). Everything through prefabs; `getPrefab` guards.
8. `quad.test.ts`: every placed item is inside `CAMPUS.quad`, none on a path (ring, diagonals) or in the mow strip, none within 8 m of the statue; at least 24 trees.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/quad.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5562: `quadw:1078,-202,1.5708`, `quadn:1145,-270,0`, `quads:1145,-136,3.14159`, `quaddiag:1088,-258,0.8`, and one at `--size 390x844`. Compare with the editor's `c-quadw.png`, `c-quadn.png`, `c-quads.png`: the middle of the picture is no longer bare stripes, and the quad feels half the size.
- Perf (GR9, the lead measures it): batch everything (`buildPieces` or `buildStaticCells`), never one mesh per item; report how many prefab instances you placed.

## Out of scope
`grounds.ts`, `life.ts`, `types.ts`, every other file.
