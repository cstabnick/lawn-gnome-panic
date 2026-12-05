Epic: HB2-1 golf play
Issue: B — address stance, swing animation and per-club models (Sonnet)
Depends on: none

## Environment
Read docs/roadmaps/gta-batch-3/review/fix/HB2/env.md first (repo, toolchain, parallel workers, rules, screenshot tool).
Your shot folder: docs/roadmaps/gta-batch-3/review/shots/HB2/B

## Goal
User: "my characters animation is wrong", "I also see them clip through my club", "I cannot tell what club I'm using".
The gnome addresses the ball like a golfer: side-on to the target line with the ball in front of its feet, body bent,
the club in BOTH hands with the clubhead resting just behind the ball, a few cm above the ground and never under it;
a backswing that rises with the swing meter; a fast downswing through the ball and a held follow-through; then back to
address. The held club changes with the selected club: driver (woods and hybrid), iron, wedge, putter; the putter makes
a short pendulum stroke instead of a full swing.

## Read first
- games/gnome-theft-auto/src/golf/swingPose.ts (whole file): `swingAngles(phase, charge, follow)`,
  `createSwingPose()` (holds `buildGear('hand', 'golf-club')` on `model.arms.right`, tilts it about x), `stanceSpot()`
  (a stub from the lead: replace its body, keep its signature), `teeMarkerSpots`, `nudgeOffMarkers`.
- games/gnome-theft-auto/src/golf/swingPose.test.ts.
- games/gnome-theft-auto/src/anim/animator.ts: `applyPose(model, parts, pose, weight)`, `resetParts`.
- packages/gnome/src/types.ts (GnomeModel: `arms.left`, `arms.right`, `body`, rig) and packages/gnome/src/gear.ts
  (`buildGear(slot, id)`; hand gear is placed at the right hand anchor with the prefab's `grip` point in the hand).
- packages/prefabs/src/catalog/gta-golf-gear.ts: the `golf-club` prefab (the iron: blade head, hosel, 0.7 shaft, grip
  at y 0.8, `grip: [0, 0.8, 0]`, head at min.y = 0), and the prefab rules in
  docs/roadmaps/prefab-library/_common.md.
- games/gnome-theft-auto/src/golf/types.ts: `ClubKind`, `clubKind(id)`, `CLUB_PREFAB` (driver -> 'golf-driver', iron
  -> 'golf-club', wedge -> 'golf-wedge', putter -> 'golf-putter').
- games/gnome-golf/src (read only): how Gnome Golf poses its golfer, for reference.

## Change
- packages/prefabs/src/catalog/gta-golf-gear.ts: add `golf-driver`, `golf-wedge`, `golf-putter` next to `golf-club`
  in the same style (category 'tool', uses ['hold'], tags including 'golf', 'club', 'hold', 'gta', `about`, four or five
  `examine` lines in the file's voice, `grip`, head at min.y = 0). Driver: big rounded dark persimmon head about
  0.11 x 0.07 x 0.09, the longest shaft (~0.82), grip near y 0.9. Wedge: a wider, more lofted shiny blade, shorter shaft
  (~0.62). Putter: a flat mallet or blade head ~0.1 wide, short shaft (~0.55), thicker grip. Make
  `npm test -w packages/prefabs` pass.
- games/gnome-theft-auto/src/golf/swingPose.ts:
  - `stanceSpot(bx, bz, aimYaw)`: side-on stance for a right-handed golfer: facing yaw = aimYaw - PI/2 (target on its
    left), standing about 0.45-0.55 m back from the ball across the line, i.e. position = ball - facing * d (tune by
    screenshot so the clubhead at address sits just behind the ball). Signature unchanged:
    `(bx: number, bz: number, aimYaw: number) => { x: number; z: number; yaw: number }`. The runtime worker wires it
    into standAtBall; until that lands, check by setting `window.__gta.player.x/z/yaw` from a JSF script during aim
    (the runtime re-places the player every frame in aim, so test your pose by temporarily calling it from a JSF, or
    wait and re-shoot once runtime.ts uses stanceSpot).
  - `apply(model, phase, charge, dt, club?)`: hold `CLUB_PREFAB[clubKind(club ?? '7I')]` (fall back to 'golf-club' if
    `getPrefab` has no such id); rebuild only when the kind changes and remove the old one. Both hands on the grip:
    pose the left arm so its hand meets the right hand on the shaft at address, top, impact and finish (tune angles by
    screenshot). Address: body bent forward, arms hanging toward the ball, clubhead on the ground just behind the
    ball, never below the ground (clubhead >= 0.02 m over the feet's ground at address and impact). Backswing follows
    `charge` 0..1 (club up over the right shoulder at 1); after `swing()` (the hit): a quick downswing (~0.12 s)
    through the ball to a high finish over the left shoulder with the body turned toward the target, held ~0.5 s, then
    ease back to address. Putter: arms hang straight, a small pendulum (back with charge, through after the hit), no
    body turn. 'walk' phase: carry the club at the side (as now). Keep FOLLOW_S and BACKSWING_S exported (raise
    FOLLOW_S if the hold needs it; update the test).
  - `swingAngles(phase, charge, follow, kind?: ClubKind)`: stays pure and tested.
- games/gnome-theft-auto/src/golf/swingPose.test.ts: stanceSpot faces aimYaw - PI/2 and stands 0.4-0.6 m from the
  ball on the right of the line; swingAngles continuous across address -> top -> impact -> finish; the putter's
  backswing smaller than the driver's; a three.js check with `createGnomeModel` (from '@lawn/gnome'; works in
  vitest) that at address the held club's lowest point (Box3.setFromObject) is >= the model's ground + 0.02 for every
  kind.

## Contract
`stanceSpot(bx, bz, aimYaw): { x; z; yaw }`; `createSwingPose(): SwingPose` with
`apply(model, phase, charge, dt, club?: ClubId)`, `swing()`, `clear(model)`. runtime.ts (another worker) calls
`swingPose.apply(p.model, s.phase, charge, dt, s.club)` and stands the player at `stanceSpot(...)`.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto`, `cd games/gnome-theft-auto && npx vitest run src/golf/swingPose.test.ts`
  and `npm test -w packages/prefabs` pass.
- Shots (holes 1 and 2, plus a putt: a JSF setting `window.__gta.golf.debug().round.club = 'PT'` during aim):
  -aim shows a side-on address with the club in both hands behind the ball, -back a raised backswing, -flight1 a
  follow-through; driver, iron and putter look different. Report which images show what.

## Out of scope
view.ts, runtime.ts, hud.ts, greens.ts, course.ts, fairway.ts, round.ts, types.ts (read only), other prefab catalog files.
