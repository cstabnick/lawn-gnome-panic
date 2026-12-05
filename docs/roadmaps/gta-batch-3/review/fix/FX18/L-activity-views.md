Epic: FX18 Jobs and racing · Issue L: activity views the culler can prune, fishing's touch mode, the court camera
Depends on: none · Worker: Sonnet (investigation) · Port: 5589

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## 1. Activity views the culler may hide (HB2 follow-up)
HB2 found the golf view invisible: `src/cull.ts` `registerLate(scene, fromIndex, exclude, maxRadius = 30)` registers every
top-level object added to the scene after the world (at boot) as one moving object of the class its bounds give, unless the
group holds a mesh / Points / Sprite with `frustumCulled = false` (the documented opt-out, "effect pools placed by their own
code"), or its bounds are wider than maxRadius. The golf view group sat at origin (0,0,0) with small children placed anywhere
on the course: it was registered as one small far-away prop and pruned, so the ball and aim line never drew. HB2's fix in
golf/view.ts: `frustumCulled = false` on its pieces (see the comment "HB2: the view places its own pieces anywhere..." in
src/golf/view.ts).
Check the other activity views for the same trap: court (court/build.ts:158 `scene.add(group)`, court/life.ts:181,
court/render.ts:90 `scene.add(root)`), skate (skate/build.ts:620, skate/life.ts:219), winter (winter/hill.ts:395,
winter/pond.ts:366, winter/iceFishing.ts:59), and any other group that activities add whose CHILDREN move around or are placed
far from the group's origin (ball, players, riders, markers). For each: work out whether it is added before or after
registerLate runs (find the registerLate call in app.ts and the order of installs), and whether its bounds at that moment
would make it a small prop at the wrong place. Static scenery whose bounds are right is fine (registerScenery/registerLate
culling it by distance is intended). Where the trap applies, apply the same opt-out (a comment + `frustumCulled = false` on
the moving pieces, or on one marker mesh in the group, as golf does). Prove it: with the dev server on port 5589, shoot
`?court=game` (court at (-90, 30): `c:-90,48,3.14 --wait 14`), `?skate=first-push` (`s:-22,72,0 --wait 12`) and
`?winter=wool-run` (`w:0,0,0 --wait 12`; the hook moves the player) and check the ball/players/rider are drawn.
Record per view: affected or not, and why, in your report.

## 2. Fishing's touch activity mode (FX03 follow-up)
FX03 added `src/activityMode.ts`: `setActivityOn(key, on)` (holsters the gun; key 'fishing' is now in `ActivityKey`, the
lead added it) and `setTouchActivity(key, { stick, buttons } | null)` (input.ts hides the touch cluster except the named
buttons; ActivityButton list in activityMode.ts). Golf uses `setActivityOn('golf', on); setTouchActivity('golf', on ? { stick: true, buttons: ['enter'] } : null);`
in golf/hud.ts. Fishing does not use it: `fishing/fishHud.ts` places its hold/stop/bait buttons over where the game's Fire and
Jump buttons sit on phones (`holdBottom`, `stopBottom`, comment around line 89).
Change fishing/fishHud.ts: in `update(s)` when `s.fishing` changes, call `setActivityOn('fishing', s.fishing)` and
`setTouchActivity('fishing', s.fishing ? { stick: true, buttons: ['enter'] } : null)` (keep 'enter' so the player can stop /
interact; if fishing needs another cluster button, add it), and turn both off when the HUD is torn down if it has a dispose.
Then, with the cluster hidden, the fishing buttons need not dodge it: keep their positions unless they now look odd; they must
stay >= 44 px and clear of each other. Check with the touch tool (dev server on 5589):
`URL=http://localhost:5589/ node tools/gta-touch-check.mjs <scratch dir> "fishP|<fishing dev flag>|390x844|1|12"` (find a
fishing dev flag in app.ts or fishing/*.ts by searching `location.search` / `startParams`; if there is none, use `at=` to a
pier (search fishing/spots or `canFish`) and report). Exit code 0 = no overlaps.

## 3. The court camera (G8#33, partly fixed by FX03)
`court/view.ts` `apply()`: target = (followX, ground + (portrait ? 10 : 7.5), COURT.z + (portrait ? 18 : 13)), look at
(followX, 1, COURT.z - 0.5). Pull the camera in about 20% toward the ball carrier: e.g. portrait (8, 14.5), landscape (6, 10.5),
and let followX track the ball a bit more tightly if the carrier leaves the frame. Shoot `?court=game` at 390x844 and
960x600 and check that both baskets' play reads, gnomes are bigger, and nothing important sits under the phone HUD.

## Files you own
court/view.ts, fishing/fishHud.ts, and only where the cull trap applies: the one file of each affected view
(court/render.ts, court/life.ts, skate/life.ts, skate/build.ts, winter/hill.ts, winter/pond.ts, winter/iceFishing.ts).
Not cull.ts (shared) and not app.ts.

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/court src/fishing src/skate src/winter` passes.
- Shots/touch check as above, and a per-view verdict in your report.
