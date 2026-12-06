# R2-FX05 result

Branch `feat/gta-r2-fx05` off `gta-next` 0ff1da3e. No finding was fixed by an earlier merge (R2-FX01..03 and the W4 merges touched only paint, points, camera and canvases, not these files).

| Item | Status |
|---|---|
| G1#10 + N1 pot foot streets | Fixed: awnings dropped on pot halves (`towers/street.ts`), 6 lit hole windows, THORNE canopy, "DOUBLE POT" plate per half (`megaBlock.ts`). Door and planter troughs removed: they tripped the collision coverage test (CX1's call). |
| G1 N2 helipad | Fixed: arrival faces south, windsock, edge lights, plate. |
| G1#16 + N4 park ramp | Partly: turf already on top, boards already there; hazard chevrons now white. |
| G1#18 hammock | Fixed: two-part sagging blanket and a book. |
| G1 N3 park beds | Fixed: flower-bed prefabs on the mats. |
| G1 N5 oil stains | Fixed. |
| G1 N6 painter | Fixed: kneeling. |
| G1 N8 tunnel lamps | Fixed: decal pools under every second lamp. |
| G1#4 sticky note | Fixed. |
| G1#5 skyway posters | Carried over (could, no room). |
| G5 N3 Dean's Leap | Fixed: trestles and plank ends. The "LANDING: OPTIONAL" board stays in `campus/observatory.ts` at (1269, 74); not hung on a trestle. |
| G5#13 + N4 quad at night | Partly: wider, brighter lamp pools; lit path edges and extra windows carried over. |
| G5#25 runway lights | Partly: soft halos; threshold lights not brightened. |
| G5#24 apron | Partly: patched slabs; chocks, bowser, windsock, planes already existed; painted stands carried over. |
| G5 N5 grandstand back | Fixed. |
| G4 N4 lodge sock | Fixed. |
| G4 N5 lodge windows | Fixed: dark glass by day, lit panes at night. |
| G6 N1 drystone walls | Fixed. |
| G6#8 reeds | Fixed: three ranks. |
| G6#22 open west | Partly: hedges, gates, copses already existed; added a hay ring; no barn (needs a collider). |
| G6#23 croft | Fixed (gate and pane already there): sagging fence, weeds. |
| G6 N4 moleman signs | Fixed. |

Handed to CX1: pot door and planter troughs (solid, no collider). Moleman signs moved by 0.1 to 0.4 m (positions only).
Not done: GR9 perf before/after numbers, `npm run zfight`, `i-roof`, `w09-saucer`, `underspan`, `kerbrow`, `waders`, `clodback`, `lodge`, `intmole` shots.
