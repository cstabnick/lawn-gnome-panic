Epic: FX14 B (the east, placement; after epic A) · Issue B11: Rootwell Field: signs on boards, a working apron, a lit field at night (G5#23, G5#24, G5#25)
Depends on: epic A (prefabs in `gta-east-field-kit.ts`: `wheel-chocks`, `tie-down-peg`, `aero-tool-cart`, `fuel-bowser`; `rootwell-control-tower` cab panes named `window`) · Agent: Sonnet · Dev port 5571

(The Environment section the lead gave you applies.)

## Goal
- G5#23: "text plates 1.4-2.4 m wide are hung at 1.0-1.9 m beside the 1 m `signpost` prefab ... They hover in the air". Here: "OVERRUN (PROFESSOR'S PARKING)" (`f-north.png`), the field's tower, students' and records signs, "ROOTWELL FIELD", "MIND THE ANTHILL", "WAITING FOR A TURN". "`field.ts` `plateOn` also passes an absolute y (1.9) instead of `heightAt + y`." Fix: boards (`signBoard`) and `heightAt` everywhere.
- G5#24: "The apron is a bare concrete plain: 47 x 160 m of flat grey with one Crop Duster in view, a fuel trailer and a wing on crates far off (`f-apron.png`). It has no tie-downs, chocks, painted taxi lines, cones, tool carts, hangar clutter or people between planes." Fix: "yellow taxi and parking lines (decal layer), wheel chocks and tie-down ropes at each plane spot, a tool cart, a fuel bowser by the hangar, an oil-stained patch, and one student pushing a plane by hand."
- G5#25: "at night the runway edge lights are tiny dots, the tower cab is dark (`n-field.png`), and the hangar is unlit." R-201 makes the edge lights a feature. Fix: "brighter edge-light sprites with a glow halo, a lit tower cab with a figure in it, a hangar door light, and a rotating beacon."

## Read first
- `src/campus/field.ts` (all), `src/campus/types.ts` `ROOTWELL_FIELD` (runway x 1300, z 390..810, 24 wide; apron x 1215..1262, z 520..680; hangar (1232, 668) yaw PI/2; tower (1228, 508) yaw PI/2; pad (1245, 640)). The plane spots: x 1238, z 570 / 592 / 614 (`SPOT_X`, `SPOT_Z`; config.ts `ROOTWELL_AIRFIELD.planeSpots`: planes park there facing east, check their yaw and size from `VEHICLES.plane`).
- `src/homes/pieces.ts` (`signBoard`, `buildPieces`), `src/coast/nightLights.ts` (`nightGlowMat`, `lightPool`), `src/gnomes.ts` (`makeGnome`, `gnomeState`), `deps.timeLabel()`.
- The prefabs' defs: `rootwell-control-tower` (`gta-anthill-field.ts`: the cab at y ~8.15, panes named `window`, floor ~6.95, the beacon ball at (0.8, 10.6, 0.8)), `runway-edge-light`, `hangar` (find its door side), and the new apron kit in `gta-east-field-kit.ts`.
- Editor shots `f-apron.png`, `f-north.png`, `n-field.png`.

## Change: `src/campus/field.ts` (and `src/campus/field.test.ts`) only
1. Signs: every `signpost` + `plateOn` sign becomes a `signBoard` (garden-sign, scaled to the text; a back joke where it fits, e.g. "TOWER" back "IF NOBODY ANSWERS, / TRY LOUDER"), keep every text. "MIND THE ANTHILL ↖" keeps its arrow on the board. "FLIGHT RECORDS" becomes a `notice-board` with the three paper planes pinned on its face (`y` at the face). The portacabin's plate stays on its wall but at `heightAt(x, z) + y`. No absolute y anywhere.
2. The apron: at each of the three plane spots: painted yellow parking box/T-bar lines and a lead-in line (decal layer, merged with the existing yellow), `wheel-chocks` at the plane's wheels (read the plane's size; place them where the wheels sit), two `tie-down-peg`s with ropes off the wing tips. An `aero-tool-cart` between spots, a `fuel-bowser` by the hangar (replace or join the `fuel-cart`), a few `site-cone`s, an oil-stained patch (a dark translucent decal, soft-edged, on `LAYER.decal`) or two under where planes stand, hangar clutter (crates, a ladder, a drum) along the hangar's apron side. One student pushing a plane by hand: a gnome (look like the field's students) at the tail of the plane on spot 3 (z 614), leaning into it with both arms forward (pose the arms each frame like the sander: `arms.left/right.rotation.x`), not moving it (static).
3. Night: the edge lights: bigger heads with `nightGlowMat(0xffe7a0, 2.5)` (replace the dim/bright colour swap) and a soft halo per light (a small additive glow disc or a `lightPool` r ~2 on the ground); the tower cab: `nightGlowMat` panes 0.02 m outside the four `window` panes and a gnome (the controller) standing in the cab at the cab floor height, facing the runway; a hangar door light (a lamp prefab over the hangar's door with a glowing head and a `lightPool` on the apron); a rotating beacon on the tower roof (a small emissive box or cone, `nightGlowMat(0x66ff99)` or red, turning ~1 rev/2 s, visible only at night).
4. `field.test.ts`: no `signpost` pieces remain; every sign board stands on the ground (its piece y from `heightAt`); chocks at all three spots.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/field.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5571: `apron:1215,600,1.5708` (compare `f-apron.png`), `north:1300,370,3.14159` (the overrun; compare `f-north.png`), `tower:1240,525,-1.5708`, `?time=night` `nfield:1250,560,0.8` (compare `n-field.png`) and `?time=night` `nrunway:1300,380,0`, and one at `--size 390x844`.

## Out of scope
Every other file (the tower and apron prefabs are done; ask the lead in your report if one needs a change).
