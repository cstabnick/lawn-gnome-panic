Epic: HB2-1 golf play
Issue: C — visible ball, shot preview, putting line, flight trail, ball camera, pointer (Sonnet)
Depends on: none

## Environment
Read docs/roadmaps/gta-batch-3/review/fix/HB2/env.md first (repo, toolchain, parallel workers, rules, screenshot tool).
Your shot folder: docs/roadmaps/gta-batch-3/review/shots/HB2/C

## Goal
User: "I don't see a cursor trail for showing me where the ball will go", "its hard to find my ball", "the ball is
invisible". The player always sees the ball and where it will go: a clearly visible ball at golf-camera distances, a
dotted predicted-flight trail with a landing marker from the current club, aim and wind while aiming, a putting line on
greens, a visible trail while the ball flies, a camera that follows the ball and settles on it where it lands, and a
marker plus a far-off beacon at the resting ball. Plus `pointer()`, the ball's place on screen for the HUD.

## Read first
- games/gnome-theft-auto/src/golf/view.ts (whole file). NOTE the lead's fix: `pinRing.frustumCulled = false`. The
  scene culler (src/cull.ts `registerLate`) registers every late top-level group as a prop unless it holds a mesh
  with frustum culling off; it had registered `golf-view` (origin 0,0,0) as a small far-away prop and pruned it,
  which is why the ball and aim line never drew. Keep a mesh with `frustumCulled = false` in `root`, and set
  `frustumCulled = false` on every new mesh / InstancedMesh / Line you add to root.
- games/gnome-theft-auto/src/golf/round.ts: `ballWorld(s)` (along `s.flight.result.points` in flight, else ground +
  0.04), phases 'walk' | 'aim' | 'swing' | 'flight' | 'holed' | 'done', `s.flight = { result, t, from }`, `s.wind`.
- packages/golf/src/physics.ts: `simulateShot(env, start, shot, lie, wind, pin, opts?: { noWind?: boolean;
  stopAtLanding?: boolean })` and `previewShot(env, start, club, lie, yaw, pin)` (= simulateShot with
  `{ club, power: 1, accuracy: 0, yaw }`, calm wind, `noWind: true`, `stopAtLanding: !isPutt`, and for a putt pin
  `{ x: 1e9, z: 1e9 }`). For the preview WITH wind call
  `simulateShot(golfEnv(), golfStart(ball.x, ball.z), { club, power: 1, accuracy: 0, yaw: s.aimYaw }, s.lie, s.wind,
  isPutt ? { x: 1e9, z: 1e9 } : toGolf(pin.x, pin.z), { stopAtLanding: !isPutt })`. ShotResult: `points` (golf
  frame, `golfToWorld(p)`), `sampleDt`, `duration`, `end`. `CLUBS[club].launch <= 0` is the putter.
- games/gnome-theft-auto/src/golf/types.ts: `BallPointer { x; y; onScreen; metres }`.
- games/gnome-theft-auto/src/golf/view.test.ts.
- games/gnome-golf/src/ball.ts and camera.ts (read only): Gnome Golf's ball, aim line and trail, for reference.

## Change (games/gnome-theft-auto/src/golf/view.ts and view.test.ts only)
- Ball: keep the 'golf-ball' prefab (scale BALL_R / 0.016; its origin is at its bottom) but make it pop: a dark
  outline shell (a ~15 % bigger sphere, `side: THREE.BackSide`, near-black) and a bright unlit white ball
  (MeshBasicMaterial or strong emissive). Grow the drawn ball gently with camera distance (radius = max(BALL_R,
  distance * 0.004), cap ~0.35 m) so it never shrinks to a sub-pixel speck. Tee: the 'golf-tee' prefab at scale 3 is
  0.18 m tall and the ball sat inside it: scale it ~1.5 and seat the ball's bottom on the tee top for the tee shot.
- Resting-ball marker: while the ball is at rest (walk / aim / swing), a pulsing ring on the ground round it
  (LAYER.marker, like makeRing) and, when the camera is more than ~20 m from the ball, a thin tall translucent beacon
  column (~0.15 m wide, ~6 m tall, white-yellow, transparent, depthWrite false) standing on it, fading in with distance.
- Shot preview (aim and swing): replace the 1-px dashed Line with dots: an InstancedMesh of small unlit bright-yellow
  spheres (radius ~0.12 m) every ~2 m along the predicted flight, shrinking a little toward the end, then the landing
  ring (bigger, pulsing) where it lands. Recompute only when club / aim / ball / lie / hole / wind change (the
  existing previewKey idea). Putter: dots along the ground (courseGroundY + 0.05) to where the putt stops, ~0.5 m
  apart, white, with a ring at the stop: that is the putting line on the green.
- Flight trail (phase flight): a visible trail instead of the 1-px line: dots or a camera-facing ribbon along the last
  ~2 s of the flight behind the ball, white, fading toward the tail.
- Camera (`applyCamera`): aim: behind the ball on the aim line, high enough that the gnome (it now stands side-on about
  0.5 m across the line from the ball, facing aimYaw - PI/2) does not hide the ball or the dots (raise / back off a
  little; putts lower and closer). Flight: chase the ball (as now), keep above the ground, look a little ahead of the
  ball. When the flight ends (phase 'flight' -> 'walk' or 'holed'), hold the camera on the resting ball for ~2.5 s (a
  gentle settle, ball centred), then return false so the game's chase camera takes over. Track the previous phase
  inside the view (applyCamera now returns false in 'walk' at once).
- `pointer(s, from, w, h)` (stub now): null when !s or the phase is 'holed' / 'done'. Else project the ball
  (ballWorld(s) + 0.3 m up) with `camera` (`v.project(camera)`, camera matrices are current): onScreen when NDC x, y in
  [-1, 1] and in front of the camera (z < 1 after project, and the camera-space z negative); x = (ndc.x + 1) / 2 * w,
  y = (1 - ndc.y) / 2 * h; behind the camera, mirror the NDC x / y and push them to the screen edge; metres = x/z
  distance from `from` to the ball. No DOM here.
- view.test.ts: keep passing; add pointer() tests (a ball straight ahead projects near the centre; a ball behind the
  camera is onScreen false) with a THREE.PerspectiveCamera and a minimal RoundState like the existing tests.

## Contract
`createGolfView(scene, camera): GolfView` with `update(dt, s)`, `applyCamera(s, dt): boolean`,
`pointer(s, from, w, h): BallPointer | null`, `dispose()`; runtime.ts (another worker) calls them.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` and `cd games/gnome-theft-auto && npx vitest run src/golf/view.test.ts`
  pass.
- Shots (holes 1, 2, 6; desktop and phone `390x844 1`): -aim shows the ball clearly and a dotted trail with a landing
  ring along the aim; -flight1 / -flight2 show the ball and its trail; -rest shows the camera settled on the landed
  ball with its ring; -far shows the beacon. A putt (JSF: `window.__gta.golf.debug().round.club = 'PT'` during aim,
  or hole 2 onto the green) shows the putting line. Report which images show what.

## Out of scope
runtime.ts, hud.ts, greens.ts, course.ts, fairway.ts, swingPose.ts, round.ts, types.ts, packages/*.
