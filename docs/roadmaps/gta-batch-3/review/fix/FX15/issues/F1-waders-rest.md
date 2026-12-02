Epic: FX15 wave 2
Depends on: none
Worker: Sonnet (dressing)

(Paste `_env.md` here.)

## Goal
Wader's Rest becomes reedy and gets an edge and an arrival (review G6#8; decision D16), and Sister Spoonbill stops
standing on the ring's entry line (carried over from FX06 / review G6#3).

Lore: "a reedy camp... on a firm gravel spit... the reeds there are tall... the only dry patch for a mile". Today the
site is ordinary lawn; 150 reed and bulrush clumps are spread over 180 x 180 m (about one per 5 m even in the "dense
band"); the gate is two banner poles and two signs in open grass, 40 m from the camp, with no fence, path or reeds to
pass through (see `docs/roadmaps/gta-batch-3/review/shots/FX15/before/waders-gate.png`).

## Read first
- `games/gnome-theft-auto/src/societies/flock/build.ts` (yours): `buildWadersRest`, the plan (`put`, `reedBlocked`, the reed loop at the end of the plan, the gate banners), `solidBox`.
- `games/gnome-theft-auto/src/societies/config.ts` WADERS_REST (read only): site x -1220..-1040, z -730..-550 (flat, y 1.3); centre (-1130, -640); the Lady (-1130, -668) on her mound r 7; circle (-1130, -645) r 8; big tent (-1130, -608) r 9, door (-1130, -618.5); gate on the east side (-1046, -640) facing east (the track comes in from the loch road); tent ring r 42 x 9; washing line, tea urn, rota board, Tuesday bench.
- `games/gnome-theft-auto/src/societies/flock/life.ts` (yours for RING_FIVE only): the five ring members stand on a circle round the Lady at angles -80..80 (`ringPose`); Sister Spoonbill is at angle 0.
- `packages/prefabs/src/catalog/gta-preserve-trail.ts` (`reed-clump`, `bulrush-clump`), `lily-pad` (grep the catalog), `packages/prefabs/src/catalog/gta-wild-flock.ts` (yours, empty).

## Change
- `games/gnome-theft-auto/src/societies/flock/build.ts`:
  - A real reed wall round the site: 3-5 clumps deep, 1.5-2.5 m tall (reed and bulrush clumps scaled), following the site edge with some wobble, broken only at the gate (a gap about 4 m wide on the east side at the gate). Replace the old sparse loop. Keep the inside open (a few clumps only near the edge).
  - A pale gravel path (a flat ribbon/decal on its own draw layer, e.g. `LAYER.road`, following `heightAt`) from the gate through the reed gap to the circle, skirting the Lady's mound.
  - A pale gravel "spit" under the camp itself: a large irregular pale-gravel patch (decal on `LAYER.area` or `LAYER.tint`, below the path's layer) covering the camp's middle (tents, circle, tent ring), so the camp reads as the dry patch.
  - Two or three shallow pools with lily pads in the reed margin (a flat water-coloured decal on a layer + `lily-pad` prefabs on it), one in view of the gate.
  - At the gate: a low reed fence either side of the gap (add `flock-reed-fence` to `gta-wild-flock.ts` if nothing fits: woven reed panels between thin posts, about 2 m long, 0.9 m tall) and a bell on a rope or post with a small sign "PLEASE STAND ON ONE LEG" (add `flock-gate-bell` if nothing fits; the sign via `textPlate`, short lines). Keep the two banners and the two existing gate signs.
  - Keep every existing set piece, collider, quest spot and the stool vignette where they are.
- `games/gnome-theft-auto/src/societies/flock/life.ts`: move Sister Spoonbill off the south entry line (the line from the circle to the tent door, and the gravel path from the gate): give her an angle that keeps her at least 4 m from both lines and from the other four (e.g. -120 or 120; check with the numbers). Do not change any other member or any bubble text.
- `packages/prefabs/src/catalog/gta-wild-flock.ts`: any new prefab.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/societies` passes; `npx vitest run packages/prefabs` passes if you added a prefab.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/F1/): `waders-gate:-1025,-640,-1.5708` (arriving: a reed wall, the gap, the fence, the bell, the gravel path leading in), `waders-in:-1060,-640,-1.5708`, `waders-circle:-1130,-630,3.1416` (no bubble filling the screen; Spoonbill not in the way), `waders-far:-1300,-640,1.5708` (the reed wall from the west), one 390x844. Compare with `FX15/before/waders-gate.png`.

## Out of scope
`societies/config.ts`, `flock/tent.ts`, `flock/sermon.ts`, every other file.
