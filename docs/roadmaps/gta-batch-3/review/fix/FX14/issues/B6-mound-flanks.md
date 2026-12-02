Epic: FX14 B (the east, placement; after epic A) · Issue B6: the Anthill's flanks lived in: ant paths, vents, grit, sugar, tufts (G5#4)
Depends on: epic A (prefabs `ant-vent-hole`, `grit-heap`, `sugar-cube` in `gta-anthill-field.ts`; the reshaped summit from the terrain worker) · Agent: Sonnet · Dev port 5566

(The Environment section the lead gave you applies.)

## Goal
Editor (G5#4): "The Anthill's flanks are a featureless dirt cone: 120 m of uniform brown slope with nothing on it: no ant trails worn into it, no tufts, no vent holes, no sugar crumbs, no stones. The three doors and their ant lines are the only detail (`a-side.png` (1150,150), `a-below.png`, `a-ndoor.png`)." "A giant ant mound where the ants still live. It should feel inhabited. Right now it is a heightmap." Fix: "scatter worn ant paths spiralling to the doors (flat decal strips, like the skid strips), small vent holes and grit heaps, a few dropped sugar cubes on the paths, and grass tufts low on the flank." (Another worker sets the doors into cuts.)

## Read first
- `src/campus/moundDressing.ts` (your file: a stub `buildMoundDressing(scene, boxes)`, already called from `campus/index.ts`).
- `src/campus/types.ts` `OBSERVATORY`: summit (1240, 150), mound radius ~120, site x 1120..1360, z 30..270, `runUp` (x 1238, z 135..182: keep 5 m either side clear), `leapClear` (x 1212..1264, z 20..118: nothing), `antDoors` (north (1172, 82), east (1338, 170), south (1236, 256)), the dome (1258, 158, r 9).
- `src/campus/observatory.ts`: the decal `strip()` helper (a draped strip on `LAYER.decal`), the `antLines` helper, what stands on the summit and at the doors (keep 4 m off them).
- The Anthill road: `trail/anthill-road` in `src/data/levels/east-campus.level.json` (read its points with `trails()` from `src/levels`; keep 6 m off its centre line). `src/campus/mound.test.ts`.
- `src/cull.ts` `buildStaticCells(placements, { lights: false, name })` and `StaticPrefabPlacement` (`{ id, x, y, z, yaw, rot?, scale?, tint? }`): the cheap way to place hundreds of small props. Prefabs: `ant-vent-hole`, `grit-heap`, `sugar-cube`, `rootwell-ant`, `grass-tuft`, `garden-rock`, `pebble`-like rocks (search the catalog).
- Editor shots `a-side.png`, `a-below.png`, `a-ndoor.png`.

## Change: `src/campus/moundDressing.ts` (and a new `src/campus/moundDressing.test.ts`) only
1. Ant paths: five or six worn trails (draped decal strips 0.5-0.8 m wide, a slightly paler or darker packed-earth colour than the slope, with soft wobble) spiralling down the flanks from high on the mound to each of the three doors (two or three per door, some joining), plus the trail from the campus sugar store arriving at the north door from the north-west (another worker draws it on the campus side to z -52: carry it on from the site's north edge (z ~30) to the north door). Ants (`rootwell-ant`, groups of 3-5) along the paths every ~10 m, a few carrying a `sugar-cube` (scale 0.12 on the ant's back), and a few dropped `sugar-cube`s on the paths.
2. Vents and grit: 12-18 `ant-vent-hole`s on the flanks (more near the doors, none on paths), each with a `grit-heap` or two downhill of it.
3. Low flank: `grass-tuft`s (100-200, scale 1.5-3) and `garden-rock`s (20-30, small) on the lower third of the mound and its foot, thinning upward; none on the upper flank's clean earth.
4. Everything deterministic (a seeded hash, not Math.random), ground-following (`heightAt`), tilted to the slope where it helps, off the run-up, the landing area, the road and the doors (rules above), inside the site. Small props are not solid; vents not solid.
5. `moundDressing.test.ts`: nothing in `leapClear`, within 5 m of the run-up line, within 6 m of the road's centre line, or within 4 m of a door; at least 12 vents and 5 paths.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/moundDressing.test.ts src/campus/mound.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5566: `side:1150,150,1.5708` (compare `a-side.png`), `below:1240,20,0`, `ndoor:1160,70,0.8`, `east:1380,170,-1.5708`, and one at `--size 390x844`. The flanks read as lived in, not a plain cone. Perf: batch everything (one or a few `buildStaticCells` groups); report the counts (the lead measures frame time).

## Out of scope
`observatory.ts` (another worker), the terrain, every other file.
