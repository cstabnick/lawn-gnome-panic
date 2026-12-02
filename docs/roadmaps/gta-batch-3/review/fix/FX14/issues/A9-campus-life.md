Epic: FX14 A (the east, parallel) · Issue A9: the bell stops the quad (D23), students in groups on the lawn (G5#12, G5#7)
Depends on: none · Agent: Haiku · Dev port 5549

(The Environment section the lead gave you applies.)

## Goal
- G5#12, decision D23: "on `campus-bell`, every campus walker pauses for 2 s, faces the statue and tips their hat (reuse the Dean's `bow`)." Lore: at the bell the quad stops and every hat is tipped to the founder's statue.
- G5#7: "more idlers in groups on the lawn rather than on the ring". Another worker (campus/quad.ts) is building shade trees, a reading lawn, a croquet game and a hoop game at fixed spots right now; you stand the students round them. The groundsman's mowing moves to a strip in the north of the lawn (the hoop game takes the middle of the north triangle).

## Read first
- `src/campus/life.ts` (all of it: `STUDENT_ROUTES`, `MOW_ROUTE`, `DEAN_ROUTE`, `IDLERS`, `Walker`, `stepWalker` (the Dean's bow: `w.bow` > 0.4 leans the body with `model.object.rotation.x = 0.35`), the bell timer in `installCampusLife().update`).
- `src/campus/types.ts`: `CAMPUS.quadCentre` (the statue, (1145, -202)) and `QUAD_SPOTS` (shadeWest, shadeEast, reading, croquet, hoops, mowStrip).
- `src/ambientGnomes.ts` `AmbientGnomeDef` (id, name, x, z, yaw, look, bubble, idle). Idle ids (`src/anim/types.ts`): 'look-around', 'stretch', 'yawn', 'scratch-head', 'tap-foot', 'hands-on-hips', 'cross-arms', 'sit-ground', 'sleep', 'lean-back', 'think', 'one-leg', 'read', 'gossip', 'sit-bench'.
- `src/campus/life.test.ts`.

## Change: `src/campus/life.ts` and `src/campus/life.test.ts` only
1. The bell (D23). Export a pure helper `bellPause(w: Walker-like, statue: { x: number; z: number }): void` (or equivalent) used when the bell rings: every walker in `walkers` (students, groundsman, Dean) stops where it is for 2 s (`BELL_PAUSE = 2`), turns to face the statue (`yaw = atan2(statue.x - x, statue.z - z)`), and bows (set `w.bow = 2` so the existing lean plays; it must not lose its route: after the pause it carries on to the same next waypoint). While paused it does not move and its facing stays on the statue (stepWalker must not overwrite the yaw while `wait > 0`). The mower (towed) stops with the groundsman. The paper-plane throwers stop throwing for the 2 s (the plane holds still or lands). Ring: when the existing timer plays `campus-bell`, call the pause for every walker. Also export `ringCampusBellForTest()` or make the bell testable another way.
2. The mower: `MOW_ROUTE` now stripes `QUAD_SPOTS.mowStrip` only (x 1104..1186, rows every 4 m from z -257 to -249, out and back), well clear of the hoop game.
3. Groups on the lawn: add these `IDLERS` (exact names and lines; looks: vary `hat`/`shirt` among red 0x8b1e2b, cream 0xefe3c8, green 0x2f6f4e, gold 0xd4af37, blue 0x3b6ea5, purple 0x7a4fa0, orange 0xe07a2f; some `glasses: true`, some `beard: null`). Every one faces into its group (yaw toward the group's centre; atan2(cx - x, cz - z)):
   - shadeWest (1103, -202), idle 'sit-ground' unless given: `rw-shade-dittany` Dittany at (1099.5, -198.5) "We are studying shade. The results are cool."; `rw-shade-woad` Woad at (1106.5, -198) idle 'sleep' "Five more minutes. Then four more."; `rw-shade-madder` Madder at (1102, -207) idle 'read' "Chapter one: soil. Chapter two: more soil."
   - shadeEast (1187, -202): `rw-shade-tormentil` Tormentil at (1183.5, -198.5) 'sit-ground' "The tree was here first. We are guests."; `rw-shade-lungwort` Lungwort at (1190.5, -205.5) 'gossip' "The Dean bowed to the statue twice yesterday. Showing off."
   - reading (1123, -160): `rw-read-toadflax` Toadflax at (1120.5, -161) 'read' "I am reading ahead. There is only the one lecture."; `rw-read-eyebright` Eyebright at (1125.5, -158.5) 'sleep' "Do not wake me. I am revising."
   - croquet (1168, -161): `rw-croquet-speedwell` Speedwell at (1163.5, -163.5) 'hands-on-hips' "Croquet is gardening, but you hit the gnome in front."; `rw-croquet-knapweed` Knapweed at (1172.5, -158.5) 'cross-arms' "That hoop moved. I saw it move."
   - hoops (1145, -238): `rw-hoop-cicely` Cicely at (1140.5, -238) 'look-around' "If it rolls, it is a hoop. If it falls, it is a lesson."; `rw-hoop-melilot` Melilot at (1149.5, -238) 'tap-foot' "Physics department. We are measuring the wobble."
   Keep the existing five idlers. Check no idler stands within 1.5 m of a walker route segment or of another idler.
4. Tests (`life.test.ts`): the bell pause stops a moving walker for 2 s (position unchanged over 1.9 s of steps, moving again by 2.5 s), it faces the statue (yaw within 0.05 rad) during the pause, and resumes to the same next waypoint; every MOW_ROUTE point is inside `QUAD_SPOTS.mowStrip`; every new idler stands inside the quad lawn (`CAMPUS.quad`) at least 6 m from the statue.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/life.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5549: `quadw:1090,-202,1.5708` (from the west edge facing east across the quad) and `quads:1145,-146,3.14159` (from the south edge facing north). Students sit in groups on the lawn (the trees and games may not be there yet: another worker builds them). For the bell, a temporary `console.log` of the walkers' state after ringing is enough; remove it after.

## Out of scope
`src/campus/quad.ts`, `grounds.ts`, `types.ts` (other workers / the lead), every other file.
