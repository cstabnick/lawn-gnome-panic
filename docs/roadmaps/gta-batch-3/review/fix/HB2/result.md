# HB2 result: golf play at Hedgeworth Links (hotfix)

Branch `fix/HB2` from `upstream/gta-batch-3b` (f515bc1b). Plan: [roadmap.md](roadmap.md). The lead wrote a foundation of
contracts and stubs, then ran one epic of 4 parallel issues: A fairways (Sonnet), B swing and clubs (Sonnet), C ball view
(Sonnet), D runtime and HUD (Haiku). After that the lead re-shot every item and made fixes. Shots are in
`docs/roadmaps/gta-batch-3/review/shots/HB2/` (git-ignored, local only): `before/` (the user's state), `A/ B/ C/ D/`
(one folder per worker), and `lead/` (final re-shoots taken with a scripted round: start, address, swing, flight, rest,
walk away).

## Root cause of "the ball is invisible" and "no trail"

`golf/view.ts` adds one group (`golf-view`, origin 0,0,0) that holds the ball, tee, aim line, landing ring and tracer.
`registerLate` (`src/cull.ts`) registered that group as one small, far-away prop. It was pruned, and its small parts were
dropped from layer 0, so none of them ever drew: the ball mesh had `layers.mask = 0`. The fix gives the group
`frustumCulled = false` meshes, which is the culler's documented opt-out. Shot `before/h1-aim.png` shows the old state
(no ball, no line); `lead/h1-aim.png` shows it fixed.

## Per item

| # | Item | Status | What landed | Evidence |
|---|---|---|---|---|
| 1 | Fairways | done | New `golf/fairway.ts`: the hole line with its corners rounded (Chaikin), a small seeded sway, and a width that varies along the hole (neck, landing bulges, waist, then an apron that flares into the fringe), with wobbly edges kept inside the scenery keep-out band. `greens.ts` draws it as a strip on the ground with a lighter first cut along the edges and mowing stripes that follow the curve. `course.ts` `golfLie` uses the same shape, so what you see is what you play, and a pond over the old band is water. Stops aiming across doglegs: addressing the ball aims at the next corner, not at a pin behind a dogleg (`round.ts` `aimTarget`). | `A/o/h1-js.png`, `A/o/h3-js.png`, `A/o/h5-js.png`, `A/o/h8-js.png` (top-down), `lead/h1-flight2.png`, `lead/h3-aim.png`, `lead/h3-rest.png`; `fairway.test.ts`, `round.test.ts` |
| 2 | No clipping | done | Course ground moved to lower draw layers (fairway tint, stripes and first cut area, fringe road, green edge, cup marking), with lift that grows with the layer (fairway 0.006 < stripes 0.011 < fringe 0.012 < green 0.02 < cup 0.03). The tee keeps area/edge/marking so it stays over the cart path on the 2nd. At address the club head is at least 0.02 m above the ground for every club kind. | `npm run zfight` at the 1st fairway, the Ninth, the Maze and the Rhubarb Patch: no Hedgeworth pairs (the remaining pairs are older ones elsewhere: boardwalk and similar). `swingPose.test.ts` checks the club head height. `B/irg-aim.png` |
| 3 | Animation | done | Side-on stance (`stanceSpot`: facing aim − 90°, 0.55 m from the ball), body bent, both hands on the grip, backswing that follows the meter, a 0.12 s downswing, a held high finish, then back to address. Legs stay planted while the body pivots. The putter makes a pendulum stroke with no body turn. | `B/drr-aim.png`, `B/drr-top.png`, `B/drr-through.png`, `B/drr-finish.png`, `B/pt-*.png`, `B/sw-*.png`, `lead/h1-aim.png`; `swingPose.test.ts` (10 tests) |
| 4 | Aim and trajectory preview | done | Yellow dots along the predicted flight for the current club, aim and wind, using the shared physics (`simulateShot` with wind, stopped at landing). A pulsing landing ring. The dots start clear of the ball. Putter: white dots along the ground to where the putt stops, with a ring, which works as the putting line. | `lead/h1-aim.png`, `lead/h2-aim.png`, `lead/h2P-js.png` (putt on the 2nd green, phone), `C/h2-aim.png` |
| 5 | Ball visibility | done | Unlit white ball with a dark outline. It grows with camera distance (0.06 to 0.35 m radius) and sits on the tee top. A ring at the resting ball, and a beacon column when the camera is more than 20 m away. A dotted flight trail. The camera chases the ball, then holds on it for 2.5 s after it lands. | `lead/h1-flight2.png` (ball and trail), `lead/h1-rest.png` and `lead/h3-rest.png` (camera settled on the ball with its ring), `C/h2-flight1.png` |
| 6 | Finding the ball | done | HUD ball marker: a `▼ 42 m` tag over the ball when it is on screen, or a 44 px arrow badge with the distance at the screen edge when it is not. A "Your ball" blip on the minimap during walk, aim, swing and flight. A toast after each shot that ends more than 30 m away ("Your ball: N m away. Tap "To my ball" or take a cart."). The existing "To my ball" button stays. The banner moved up on desktop so it clears the tag. | `lead/h1P-far.png` (edge arrow, 39 m), `D/h1-far.png`, `lead/h1-rest.png` (tag, toast, minimap blip) |
| 7 | Club shown | done | A club badge (gold-rimmed, opaque) shows a prefab icon of the held club, its full name ("Driver", "3 Wood", "Putter") and its carry in yd. It sits above the left buttons, or under the money panel on a short landscape phone. The club buttons now read `◀ Club` / `Club ▶` (44 px). New prefabs `golf-driver`, `golf-wedge` and `golf-putter` join `golf-club` (the iron), and the held model changes with the club kind (`clubKind`, `CLUB_PREFAB` in `types.ts`). | `lead/h1-aim.png`, `lead/h2-aim.png` (3 Wood), `lead/h2P-js.png` (Putter), `lead/golfL.png`, `B/pt-aim.png` (putter model), `B/drr-aim.png` (driver) |
| 8 | Golf cart | done | Two more carts from the existing `golf-cart` fleet kind: one parked on the cart path behind the 1st tee, one by the Turn Gate for the Bottom Garden (the two at the clubhouse shelter stay). While you drive a cart during a round, the button reads "Drive to ball" and parks the cart 3 m beside the ball, facing the pin ("Hop out to play your ball."). Hedges, giant plants (which slow a cart) and arches behave as before. | `lead/cart1.png` (the cart by the 1st tee); `runtime.test.ts` (cart count); the drive-to-ball flow is covered by code review only, not by a shot |

Counts: 8 of 8 done. Not shot: the beacon column (the scripted far view turns the camera away from the ball; it is
covered by code and the C worker's tests), and a real drive in a cart up to the ball (no scripted shot of entering a
vehicle).

## Touch and layouts

`node tools/gta-touch-check.mjs` while addressing the 1st tee, at 390x844 and 844x390 with touch: no overlaps
(`lead/golfP.png`, `lead/golfL.png`). All controls are 44 px or more, and activity mode is unchanged (the gun is
holstered and the cluster keeps only its context button).

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 555 files, 5737 tests pass (exit 0).
- `npm test -w packages/golf`: 15 pass. `packages/golf` is unchanged.
- `npm run build -w games/gnome-golf` and `npm test -w games/gnome-golf`: pass (24 tests, golden tests unchanged).
- `npm test -w packages/prefabs`: 4351 pass.
- `bash tools/smoke.sh "http://localhost:5602/?offline&no-intro" gta-gnomlet "#ui" canvas`: SMOKE OK.
- `npm run zfight`: no Hedgeworth pairs (see item 2).

## Notes

- The other three late groups in other activities (court, skate and winter views) may hit the same culler trap. They
  were not touched here (out of scope); worth a check.
- Clubs are held at 0.52 to 0.72 of the prefab size so the gnome's arms reach the grip at the stance distance.
- Phone portrait: on the green, the gnome's hat can hide the first putting dots from the low putt camera
  (`lead/h2P-js.png`). The line is still readable.
