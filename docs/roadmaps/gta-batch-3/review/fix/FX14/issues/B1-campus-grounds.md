Epic: FX14 B (the east, placement; after epic A) · Issue B1: the gate arch, railings round the whole campus, lit lamps (G5#10, G5#9, G5#13)
Depends on: epic A (prefabs `rootwell-gate-arch`, `rootwell-gate-leaf` in `packages/prefabs/src/catalog/gta-east-kit.ts`) · Agent: Sonnet · Dev port 5561

(The Environment section the lead gave you applies.)

## Goal
- G5#10: "The main gate is two plain pillars with taped-on paper notices. Lore speaks of 'the gate arch: ROOTWELL UNIVERSITY'. The build has two bare 3.2 m stone pillars, each with a 1.0 x 0.7 m cream paper plate that reads like a flyer (`c-gate.png`). The drive through it has highway centre dashes all the way to the quad." Fix: "an iron arch over the drive with the name in letters, carved stone plates (stone-coloured with dark text) on the pillars, and gate leaves swung open. Drop the centre line inside the gate (gravel or setts)."
- G5#9 (edges): "The railing only runs 133 m each side of the gate on the west edge. Elsewhere the campus just stops into open lawn." Lore motif: "iron railings round old learned halls". Fix: "carry the railings round the whole site with two side gates." Players arrive from the Anthill (south), Rutbottom (north) and the runway road (east).
- G5#13: "at night ... the garden lamps throw no visible pools, and the quad is a black field (`n-quad.png`)." Fix: "lit lamp heads with ground glow decals along the ring and the drive".
- G5#16 (paint only): the car park gets a painted "DEAN" in one bay (another worker parks the Dean's car in it).

## Read first
- `src/campus/grounds.ts` (all of it: the drive, its dashes, the car park bay lines, the gate pillars and plates, the railing runs, the lamps).
- `src/campus/types.ts` (`CAMPUS`: site x 980..1300, z -350..-50; gate (982, -200) yaw E; drive from x 946 to 1080 at z -200, 8 m wide; `CAMPUS_BUILDINGS` with doors).
- The new prefabs (read their defs in `gta-east-kit.ts`): `rootwell-gate-arch` (posts at x +-5.0, a black `name-board` ~6.4 x 0.9 at y ~5.0 with faces at z +-0.06), `rootwell-gate-leaf` (4.4 x 2.0, hinge at local x -2.2). Check the actual parts: epic A's worker may have adjusted them.
- `src/coast/nightLights.ts` (`nightGlowMat`, `lightPool`), `src/homes/pieces.ts` (`textPlate`, `buildPieces`, `HomePiece`).
- Roads near the site: `src/config.ts` `HIGHWAYS` (the east-band road at x ~945-950 and any road or trail that reaches the site edges) and `src/data/levels/east-campus.level.json` trails; quest spots near the edges (`grep -n "1300\|-350\|-50" games/gnome-theft-auto/src/quests/rootwellQuests.ts` and the stage files under `src/quests/stages/rootwell.ts`).
- Editor shots `c-gate.png`, `x-campusN.png`, `n-quad.png`, `c-park.png`.

## Change: `src/campus/grounds.ts` (and `src/campus/grounds.test.ts`) only
1. The gate: stand `rootwell-gate-arch` over the drive at the gate (its span across the drive: yaw so its local x runs along z), print "ROOTWELL UNIVERSITY" in gold (0xd4af37) letters on a near-black plate on both faces of its name board (`textPlate` 0.02 m off each face, `bg` 0x1d1d1f, `fg` 0xd4af37). Replace the paper plates on the pillars with carved stone plates: stone-coloured (`bg` 0x8f887c) with dark text (`fg` 0x2b2723), flush on the pillar's west face, e.g. "ROOTWELL\nUNIVERSITY" on one and "FOUNDED\nWHEN IT FELL OVER" (or a better dry line) on the other. Two `rootwell-gate-leaf`s swung open against the inside of the pillars (open ~100 degrees, not across the drive), each with its own collider or none (they must not block the drive or the footways).
2. The drive: keep the asphalt and dashes from the road up to the gate; inside the gate the drive becomes setts or gravel (a different colour on the same road layer, no dashes) to the quad.
3. Railings round the whole site: carry the iron railing (same look as the existing run: posts 2.5 m apart, two rails, one merged mesh, a thin collider per run) along all four edges of `CAMPUS.site`, inset 1 m, with openings: the main gate (existing), a side gate on the south edge toward the Anthill and one on the east edge toward the runway road (each a 5 m opening with two short stone piers and a pair of `rootwell-gate-leaf`s at scale ~0.55 swung open), and gaps wherever a road, trail, path, door spot or quest spot crosses or touches the line (check them; a run never crosses a building footprint: skip the stretch behind a building that stands on the edge, ending the run 0.5 m off the wall). Make sure the Clod's pitch, the car park and Bodger's Shed stay reachable.
4. Night lamps: every `garden-lamp-post` and `euro-lamp-post` this file places gets a glowing head (a small sphere or the lamp's glass part position, `nightGlowMat(0xffd08a, 2.0)`, one merged mesh per material) and a `lightPool(x, ground + 0.02, z, 4.5)` under it. Add four `garden-lamp-post`s along each diagonal path of the quad (two per half), each with a head and pool, kept 1.6 m off the path's edge.
5. The car park: paint "DEAN" in the north row's east-most bay (bay centre x 1046.5, z -186.25; a flat `textPlate`-like plate lying on the ground on `LAYER.marking`, or white strips) and "RESERVED (FOR THE DEAN'S OTHER CAR)" on a small stone plate on the car-park sign post's back. Keep the existing bays.
6. Tests in `grounds.test.ts`: the railing has an opening at the main gate and at each side gate; no railing collider overlaps a building footprint, a door spot (2 m) or the drive; the inside drive has no dashes.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/grounds.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5561: `gate:960,-200,1.5708` (compare `c-gate.png`), `campusN:1140,-380,0` (from north of the campus facing south; compare `x-campusN.png`), `campusE:1330,-200,-1.5708`, `campusS:1140,-30,3.14159`, and `?time=night` `nquad:1080,-202,1.5708` (compare `n-quad.png`), plus the gate at `--size 390x844`. With the server up: `npm run zfight -- "http://localhost:5561/?at=990,-200,1.5708"` (repo root) clean.

## Out of scope
`src/campus/quad.ts` (another worker plants the quad), `buildings.ts`, `story.ts`, `life.ts`, `carPark.ts`, every other file.
