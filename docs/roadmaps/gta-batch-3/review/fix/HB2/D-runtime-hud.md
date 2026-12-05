Epic: HB2-1 golf play
Issue: D — runtime wiring, club HUD, ball marker HUD, golf carts (Haiku)
Depends on: none

## Environment
Read docs/roadmaps/gta-batch-3/review/fix/HB2/env.md first (repo, toolchain, parallel workers, rules, screenshot tool).
Your shot folder: docs/roadmaps/gta-batch-3/review/shots/HB2/D

## Goal
Wire the new pieces into the round and the HUD: the gnome stands side-on at the ball and holds the selected club; the
HUD shows the club clearly with touch-friendly switching; an on-screen marker or edge arrow with the distance points at
the ball; the minimap shows the ball; the player can drive a golf cart to the ball between shots.

## Read first
- games/gnome-theft-auto/src/golf/runtime.ts (whole file): `standAtBall`, `stepRound`, `onAction` ('to-ball'),
  `quitRound`, `handleEvents`, `blips()`, `spawnCart` / `CART_SPOTS` (the lead added two spots: behind the 1st tee and
  by the Turn Gate), `softPlants` (carts slow in giant plants: keep), `putPlayer` (moves the player and their vehicle).
- games/gnome-theft-auto/src/golf/hud.ts (whole file): `createGolfHud`, `set(view)`, the buttons and CSS, the
  `ballPointer` stub.
- games/gnome-theft-auto/src/golf/types.ts: `HudView` (new optional `club?: ClubId`, `inCart?: boolean`),
  `BallPointer { x; y; onScreen; metres }`, `GolfHud.ballPointer`, `clubKind(id)`, `CLUB_PREFAB`.
- games/gnome-theft-auto/src/golf/swingPose.ts: `stanceSpot(bx, bz, aimYaw): { x; z; yaw }` and
  `SwingPose.apply(model, phase, charge, dt, club?)` (another worker is rewriting their bodies; signatures fixed).
- games/gnome-theft-auto/src/golf/view.ts: `GolfView.pointer(s, from, w, h): BallPointer | null` (another worker
  fills it in; signature fixed; a stub returning null now).
- games/gnome-theft-auto/src/golf/hud.test.ts and runtime.test.ts (how they fake the DOM / deps).
- packages/prefabs/src/icon.ts: `prefabIconElement(id, fallbackEmoji, px)`; `getPrefab(id)` from '@lawn/prefabs'.

## Change
- games/gnome-theft-auto/src/golf/runtime.ts:
  - `standAtBall(s)`: `const st = stanceSpot(s.ball.x, s.ball.z, s.aimYaw);
    const spot = nudgeOffMarkers(st.x, st.z, markerSpots[s.hole] ?? []);
    putPlayer(spot.x, spot.z, st.yaw, HOLES[s.hole].teeY ?? 0);` (import stanceSpot from './swingPose').
  - stepRound: pass the club: `swingPose.apply(p.model, s.phase, <charge as now>, dt, s.club)`;
    `hud.set({ ...hudView(s, atBall), club: s.club, inCart: !!v && v.kind === 'golf-cart' })`; then
    `hud.ballPointer(view.pointer(s, { x: (v ?? p).x, z: (v ?? p).z }, innerW, innerH))` with innerW/innerH =
    `typeof window !== 'undefined' ? window.innerWidth : 960` / `... innerHeight : 600`. quitRound:
    `hud.ballPointer(null)`.
  - 'to-ball' while driving a golf cart (`v && v.kind === 'golf-cart' && v.driver === 'player'`, phase 'walk'): park
    the cart 3 m to the side of the ball (left of the line ball -> pin), facing the pin, via `putPlayer` (moves the
    vehicle with the player; it sets speed 0), and toast 'Hop out to play your ball.'. On foot: as now.
  - blips(): the ball blip ('Your ball', '#ffffff') in phases walk, aim, swing and flight (not only walk), at
    `ballWorld(s)` x/z.
  - When a shot comes to rest (`e.kind === 'rest'` or `'water'` in handleEvents) and the player (or their cart) is
    more than 30 m from the ball: toast `Your ball: ${n} m away. Tap "To my ball" or take a cart.` (n rounded).
- games/gnome-theft-auto/src/golf/hud.ts:
  - Club badge: a clear panel just above the left button group (`.gh-left`), shown in phases aim and swing (and,
    smaller, in walk): a prefab icon of the held club (`prefabIconElement(id, '🏌', 28)` with
    `id = CLUB_PREFAB[clubKind(view.club ?? '7I')]`, falling back to 'golf-club' when `getPrefab(id)` is undefined;
    rebuild the icon only when the id changes), the club's full name in bold ~18 px (`view.clubName`: "Driver",
    "7 Iron", "Putter") and its carry (`${Math.round(view.clubYards)} yd`). It must not overlap any button at
    390x844 or 960x600 (pointer-events none). Club buttons: text '◀ Club' / 'Club ▶' (aria labels 'Previous club' /
    'Next club'), >= 44 px, still in the 2x2 phone block. The strip text stays as it is.
  - `ballPointer(p)`: one absolutely positioned element in the HUD box, pointer-events none. p null: hidden. On
    screen: a small tag above the point (left p.x, top p.y - 28 px, translate(-50%, -100%)) reading `▼ ${m} m`, shown
    only when p.metres > 12. Off screen: clamp the point into the screen rect inset by 48 px (top inset ~120 px so it
    stays under the top strip and buttons), show a 44 px round badge with an arrow (e.g. '➤' rotated with
    `atan2(p.y - h/2, p.x - w/2)`) pointing toward the real point, with the distance under it (`${m} m`). Only write
    styles when a value changed by > 1 px.
  - 'to-ball' button: text 'Drive to ball' when `view.inCart`, else 'To my ball'; shown in phase walk when
    `!view.atBall` (as now).
- Tests: hud.test.ts: the club badge shows the name and yards; ballPointer(null) hides the marker; an off-screen
  pointer shows its distance; the to-ball label follows inCart. runtime.test.ts: keep passing (it expects
  CART_SPOTS.length carts); add: after startRound and addressing the ball, the player's yaw equals
  `stanceSpot(ball.x, ball.z, aimYaw).yaw` (allow a nudge for the position, not the yaw).

## Contract
Uses only existing names: `stanceSpot`, `SwingPose.apply(..., club)`, `GolfView.pointer`, `GolfHud.ballPointer`,
`HudView.club` / `HudView.inCart`, `clubKind`, `CLUB_PREFAB`.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` and
  `cd games/gnome-theft-auto && npx vitest run src/golf/hud.test.ts src/golf/runtime.test.ts` pass.
- Shots (hole 1, desktop and phone `390x844 1`): -aim shows the club badge clearly; -far shows the ball arrow with a
  distance once the view worker's pointer() lands (if it has not by the time you finish, say so in the report).
- Touch check, no overlaps: `URL=http://localhost:5602/ node tools/gta-touch-check.mjs docs/roadmaps/gta-batch-3/review/shots/HB2/D "golfP|at=-1083,482,0|390x844|1|10|(()=>{const g=window.__gta;g.golf.api.breakBoard();const w=g.golf.api.startRound(0);const r=g.golf.debug().round;g.golf.interact(g.player.x,g.player.z);return w})()"`
  (also with 844x390).
- Report files changed, tests, shots.

## Out of scope
view.ts, swingPose.ts, greens.ts, course.ts, fairway.ts, round.ts, types.ts (read only; say in the report if a type
is missing), packages/*, app.ts.
