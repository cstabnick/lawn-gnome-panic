Epic: FX14 B (the east, placement; after epic A) · Issue B9: the Dirt Bowl's layout: corner boards, jump lips, broken bale rows, a real gate, the Carburettors' camp, a muddy bucket (G5#30 marks, G5#31, G5#32, G5#34, G5#35)
Depends on: epic A (prefabs in `gta-east-field-kit.ts`: `tyre-wall`, `marshal-post`, `cow-pat`, `rutbottom-gate-frame`, `ticket-barrel`; the retuned jumps in `src/raceTrack/defs/rutbottom.ts`) · Agent: Sonnet · Dev port 5569

(The Environment section the lead gave you applies.)

## Goal
- G5#30 (marks): "no lip, colour change or marker shows where [a jump] is (`bike-hump.png`) ... Mark each lip with a tyre-wall face, a painted white lip line and a named board ('CLARY'S HUMP / she built it, you jump it')." (The white lip line is a decal on the road: the index.ts worker draws it. You do the tyre walls and the boards.)
- G5#31 (barriers): "Hay bales every few metres make every stretch look the same." Fix: "Break the bale rows with tyre walls, sponsor boards and marshal posts at intervals."
- G5#32: "lore names every corner: Hay Fever, the Berm, Gravel Hat, Mudguard Dip, Cowpat Corner, Last Orders. Only 'THE BERM REMEMBERS' has a board." Fix: "a small hand-painted board at each corner's apex, and at Cowpat Corner a cow-pat."
- G5#34: "the 'gate' from the east-band road is a dirt lane between a sponsor board and bunting, with no gateposts and no hut (`b-gate.png`). The 300 x 150 m infield is bare lawn with a few tyre stacks (`b-infield.png`)." Fix: "a timber gate frame with the 'RUTBOTTOM DIRT BOWL' board on it and a ticket barrel. In the infield, parked trailers and vans of the Carburettors' summer camp (lore: 'summer home'), a tent, a washing line and a campfire ring." (The map POI already exists: `rutbottom/index.ts` returns the 'Rutbottom Dirt Bowl' blip.)
- G5#35: "`glaze-stage-bucket` (Pay 'n' Glaze's paint bucket) is reused as the bike wash, with pink contents. The lore says 'a bucket for the bike wash'." Fix: muddy water or a plain bucket (`glaze-mud-bucket` exists: check it) and a hose.

## Read first
- `src/rutbottom/plan.ts` (all: `barrierProps`, `board()`, `chalk()`, `trackside(s, lat)`, the props, signs, vignettes, residents) and `plan.test.ts` (keep it passing: its required sign texts include 'est. the year it rained').
- `src/rutbottom/spots.ts`, `src/raceTrack/defs/rutbottom.ts` (control points with the corner names in comments; `jumps` with their `s`), `src/raceTrack/tracks.ts` (`TRACKS.rutbottom`: `frame(s, lat)`, `sampleAt(s)`, `locate(x, z)`, `length()`).
- `src/pardonlin/plan.ts` (`PlanProp`, `PlanSign` kinds: how a sign's text is printed by `buildSignText`) and how `board()` prints on a `speedway-banner`. For a hand-painted corner board use the `garden-sign` prefab (face 1.9 x 1.0 at y 1.4, front face z 0.05, back -0.05 at scale 1) with a sign plate flush on the face, like `board()` does for banners.
- The new prefabs' defs in `gta-east-field-kit.ts` (sizes; `rutbottom-gate-frame`'s `board` part ~6.2 x 1.2 at y ~3.7, faces z +-0.08); existing `caravan`, `hunter-tent` or `flock-tent`, `euro-washing-line`, `campfire`, `gta-cone-van` (search the catalog for vans and trailers).
- Editor shots `b-gate.png`, `b-infield.png`, `bike-hump.png`.

## Change: `src/rutbottom/plan.ts` and `src/rutbottom/plan.test.ts` only
1. Corner boards (G5#32): at each named corner's apex, on the outside just beyond the barriers (`trackside(s, OFF + 3..5)`), a `garden-sign` board tinted a different weathered colour, hand-painted text: "HAY FEVER", "THE BERM" (keep the existing "THE BERM REMEMBERS" banner and tally), "GRAVEL HAT", "MUDGUARD DIP", "COWPAT CORNER", "LAST ORDERS", each with a short second line in the voice (e.g. "MUDGUARD DIP\n(you will need one)", "LAST ORDERS\nlast chance to lose"). Find each corner's `s` with `T.locate` on its control point. At Cowpat Corner, two or three `cow-pat`s just off the racing line on the run-off (not on the road surface).
2. Jump lips (G5#30): at each jump's lip (`s` of `claryhump` / `teaseltable` from `D.jumps`), a `tyre-wall` on both sides just outside the road edge facing the approach, and a named board on the outside before the jump: "CLARY'S HUMP\nshe built it, you jump it" and "TEASEL'S TABLE\nhe says it is flat". Export `jumpLips(): { id: string; s: number }[]` for the index.ts worker (the lip line).
3. Barrier breaks (G5#31): along both bale rows, every ~45-60 m, replace a 6-10 m run of bales with one of: a `tyre-wall` (tints alternate red/white bands), a sponsor `board` (existing `board()` helper; new jokes in the voice, e.g. "MUDGUARD MUD\nAs seen on you.", "TEASEL'S TYRES\nRound. Mostly."), or a `marshal-post` set back behind a short tyre wall. Keep the barrier closed (no gap a bike can leave through except the pit gap), keep `plan.test.ts`'s bale counts realistic (update its numbers if needed and say so).
4. The gate (G5#34): a `rutbottom-gate-frame` over the lane at the gate (the lane starts at `BOWL_GATE` (1000, -650) and runs east: stand the frame ~6 m inside, across the lane), "RUTBOTTOM DIRT BOWL\nest. the year it rained" printed on both faces of its board (move the existing green banner's text there; keep the poster and chalkboard), a `ticket-barrel` beside the gatepost, maybe a stool.
5. The Carburettors' summer camp (G5#34) in the infield (keep 15 m from every part of the road, the jumps and their landings): two or three `caravan`s / vans and a trailer parked at angles, a tent, a `euro-washing-line` between two of them with a few clothes, a `campfire` ring with logs to sit on, a Carburettor flag or bunting; a vignette entry with its story ("The Carburettors' summer home: ...").
6. The bike wash (G5#35): replace `glaze-stage-bucket` with `glaze-mud-bucket` (or a plain bucket tinted water) and add a hose (a coiled `rope-coil` tinted green or a hose prefab if one exists).
7. Keep this rectangle free of every prop and collider: x 1010..1032, z -616..-600 (the Impound, placed by the index.ts worker). Move Teasel's cone vignette or the tyre piles out of it if they overlap.
8. `plan.test.ts`: every corner name appears in the signs; two jump boards; a gate frame stands on the lane; the impound rectangle is free.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/rutbottom src/raceTrack/rutbottom.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5569: `gate:985,-650,1.5708` (compare `b-gate.png`), `infield:1200,-560,3.14159` (compare `b-infield.png`), `hump:<25 m before Clary's Hump on the centre line, facing along the track>`, `cowpat:<Cowpat Corner from its approach>`, and the gate at `--size 390x844`.

## Out of scope
`src/rutbottom/index.ts` (another worker: ruts, mud, clods, the impound, the lip line), `src/raceTrack/defs/rutbottom.ts`, every other file.
