# HB2 roadmap: golf play at Hedgeworth Links (hotfix)

User report (L124): "the fairways seem to be offset wrong. they are just squares. I also see them clip through my club.
my characters animation is wrong. I don't see a cursor trail for showing me where the ball will go. its hard to find my
ball as well. include golf cart for driving. I also cannot tell what club I'm using and the ball is invisible. fix it all".

## Root cause found while planning

`golf/view.ts` adds one group (`golf-view`, origin 0,0,0) holding the ball, tee, aim line, landing ring and pin ring.
`registerLate` (`src/cull.ts`) registered that group at boot as one small far-away prop: it was pruned and its small
parts dropped off layer 0, so **the ball, aim line, landing ring and tracer never drew**. Foundation fix: a mesh in
the group has `frustumCulled = false`, the documented opt-out ("effect pools placed by their own code").

## Foundation (lead, done before the epic)

- `view.ts`: the cull opt-out above; `pointer()` stub on `GolfView`.
- `types.ts`: `HudView.club?`, `HudView.inCart?`, `BallPointer`, `ClubKind`, `clubKind()`, `CLUB_PREFAB`,
  `GolfHud.ballPointer()`; two more `CART_SPOTS` (behind the 1st tee on the cart path, and by the Turn Gate).
- `hud.ts`: `ballPointer()` stub. `swingPose.ts`: `stanceSpot()` stub, `apply(..., club?)`.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| HB2-1 | build + golf tests pass; shots of holes 1, 3, 5, 7 show fairway shapes, a visible ball, a dotted preview, a side-on swing with the right club, the ball marker and carts | 4 (A Sonnet, B Sonnet, C Sonnet, D Haiku) |

Files: A `golf/fairway.ts` (new) + test, `golf/greens.ts`, `golf/course.ts` (+ its tests). B `golf/swingPose.ts` + test,
`packages/prefabs/src/catalog/gta-golf-gear.ts`. C `golf/view.ts` + test. D `golf/runtime.ts`, `golf/hud.ts` + tests.
No file is under two issues. Screenshot output folders: `docs/roadmaps/gta-batch-3/review/shots/HB2/<A|B|C|D>/`.

The issues as launched, in full: [env.md](env.md) (the shared Environment section), [A-fairways.md](A-fairways.md),
[B-swing.md](B-swing.md), [C-view.md](C-view.md), [D-runtime-hud.md](D-runtime-hud.md).
