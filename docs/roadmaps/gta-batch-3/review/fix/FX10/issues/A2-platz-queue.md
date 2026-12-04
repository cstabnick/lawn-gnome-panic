Epic: FX10 wave 1 - A2 The Grand Platz queue moves (G2#5 must, G2#28)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first (paths, dev server on 5510, screenshots, baked crowds,
checks). It applies in full.

## Goal
"Queued for Nothing" tells the player "You join the queue. It is long." and they are the only gnome in it. After this
issue the Grand Platz queue (the "QUEUE HERE. For what: see the front of the queue." line) holds 12 gnomes. When the
player joins, the gnomes ahead step forward each time the queue moves, and the one at the front, finding nothing there,
walks off and joins the back again. Brigitte's reward line tells its joke.

## Read first
- `pardonlin/activityLogic.ts`: `QUEUE_POINTS` (9 points, x -1488.2, z -196 (tail, index 0) to -232 (front), 4.5 m
  apart), `QUEUE_STEP_S` 7, `QueueState { active, index, timer }`, `stepQueue`, `QUEUE_LINES`. The rope posts stand at
  x -1486.8 (do not move anything in oldTown.ts).
- `pardonlin/activities.ts`: the queue spot, `queueMarker`, the `update` loop, and the Baguette Round reward toast
  ("Here is your N acorns and a bad joke about rolls.").
- `pardonlin/crowd.ts` (bakeGnomeCrowd, CONTINENTAL_CROWD_LOOKS, CROWD_BASE_LOOK); `gnomes.ts` (`makeGnome`,
  `gnomeState(x, y, z, yaw, speed)`: speed > 0 makes the model walk); `anim/animator.ts` (`createAnimator()`,
  `play(id, { loop: true, offset })`, `apply(model, dt)` after `model.update`); `animStride.ts` (`animStride(dist)`,
  `newAnimClock`, `stepAnimClock`: far gnomes are posed every few frames); `pardonlin/life.ts` (how strollers are
  stepped, and `seededRandom`).

## Change
- `pardonlin/activityLogic.ts` (pure, no three.js): add
  `export const PLATZ_QUEUE = { x: -1488.2, front: -232.5, tail: -196, count: 12, minGap: 1.1, maxGap: 3.2 } as const;`
  and `export function queueSlots(count: number, playerIndex: number | null): number[]`: the z of every gnome slot,
  front first. Not joined (null): spread evenly from `front` to `tail`. Joined at `QUEUE_POINTS[i]`: the gnomes ahead
  fill from the front to 1.2 m in front of the player (gap between minGap and maxGap, as many as fit, at most count),
  the rest stand behind the player from 1.2 m behind, minGap apart. Add one new line to `QUEUE_LINES` about the front
  gnome rejoining the back (e.g. "The gnome at the front sees what is there, nods, and joins the back."), and keep all
  others. Tests in `activityLogic.test.ts`: slots are sorted front to back, never closer than minGap, none within 1.1 m
  of the player's point, and the count is preserved.
- `pardonlin/queueLine.ts` (new): `export function createPlatzQueue(scene: THREE.Scene): { update(dt: number, px:
  number, pz: number, playerIndex: number | null): void }`. 12 gnomes with Continental looks and varied idles ('read',
  'check-watch', 'tap-foot', 'wait-bus', 'sip-drink', 'phone-call', 'yawn', 'cross-arms'), facing the front (north,
  yaw PI). Each walks (gnomeState with speed 1.0) to its slot when the slots change, then plays its idle again. When
  `playerIndex` advances, the front gnome leaves: it walks 4 m east along z -234, then (out of the player's view or after
  6 s) reappears at the back slot. Cheap path: while the player is farther than 40 m and the queue is not joined, show
  ONE baked mesh of the idle line (`bakeGnomeCrowd`, built once from the unjoined slots) and hide the live models; live
  models only near or while joined. Hide everything beyond 200 m. Pose with the animation LOD (animStride).
- `pardonlin/activities.ts`: create the Platz queue and call its update every frame with the player's
  position and `queue?.active ? queue.index : null`. Fix the Baguette Round reward toast (G2#28) to:
  `Brigitte: Five doors, five bakes. Here are your ${reward} acorns. Why did the roll stop? It was on a go-slow. ...It is a bread joke.`

## Contract
- `createPardonlinActivities(deps)` and the `PardonlinActivities` interface keep their signatures (app.ts calls them).
- `QUEUE_POINTS`, `QUEUE_STEP_S`, `QUEUE_LEASH`, `stepQueue` keep their meaning (existing tests).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder).
- Shot `platzqueue:-1482,-188,3.0` (desktop and `--size 390x844`): a believable line of gnomes beside the rope, nobody
  inside a post or the rope. If you can, drive the activity in the browser with puppeteer to see the shuffle; otherwise
  say in your report that the moving queue was checked by tests only.

## Out of scope
Everything except `pardonlin/activityLogic.ts`, `pardonlin/activityLogic.test.ts`, `pardonlin/activities.ts` and
`pardonlin/queueLine.ts`. Other queues (Bean Tower, carousel, bakery) belong to another worker (pardonlin/queues.ts).
