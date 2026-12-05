Epic: FX10 wave 1 - A1 People in Pardonlin's queues (G2#5, must)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first (paths, dev server on 5510, screenshots, baked crowds,
residents, prefabs, checks). It applies in full.

## Goal
Queueing is Pardonlin's defining joke, and today the queues are rope posts with nobody in them. After this issue the
Bean Tower switchback, the carousel queue, the "queue for the queue", the bakery (mornings only), the Basin Quay kiosk
and the Left Bank "queue for nothing" have gnomes in them, with idle variety (a newspaper, a watch, a picnic in the
line, a dog, a phone, a flask), as ONE baked mesh per queue, plus a talking head for the big ones. The Grand Platz main
queue (x -1488, z -232..-196) is NOT yours (another worker makes it move): leave it empty.

## Read first
- `pardonlin/queues.ts` (your stub: keep the exported names and signatures), `pardonlin/crowd.ts` (bakeGnomeCrowd),
  `pardonlin/clock.ts`.
- `pardonlin/districts/oldTown.ts`: the `queue()` helper (posts 1.5 m apart along a polyline; the rope runs between
  posts), the Bean Tower queue `queue([[-1497, -336], [-1539, -336], [-1539, -342], [-1497, -342], [-1497, -348],
  [-1521, -348], [-1521, -351]])` with the tourists' suitcases, stool and newspaper placed in the lanes (your gnomes must
  stand clear of those props, about 0.6 m), the ticket kiosk at (-1493,-336); the carousel queue
  `queue([[-1507.6, -216.4], [-1507.6, -220.9]], PI / 2)` (carousel at CAX, CAZ); the queue for the queue
  `queue([[-1502.5, -189.2], [-1489, -189.2]], 0)` (it joins the back of the Platz queue at (-1489,-189)).
- `pardonlin/districts/teacupQuays.ts` near "The bakery: Brigitte's queue": posts at x -1520.5, z 133..139; Brigitte
  (resident `pl-baker`, teacupQuays.data.ts) stands at (-1520, 131.5) facing west.
- `pardonlin/districts/gardens.ts` near "The harbourmaster's kiosk": posts at (-1474..-1471, 1027).
- `pardonlin/districts/leftBank.ts` "The queue for nothing": posts x -1747..-1739.5 at z -222, Pascal Waite (first in
  the queue) at (-1736.4, -222.9). Also the ticket kiosk "queue of one" (Hector Fermata, -1686.4, -131): **leave that one
  alone**, its joke is that it is one cellist.
- `anim/idles.ts`, `anim/social.ts` to pick idle rows (any id from the list in common.md works).

## Change
- `pardonlin/queues.ts`:
  - A data table `QUEUES: readonly QueueDef[]` (export it; your own type), one entry per queue above: the line the
    gnomes stand on (a polyline in the lane beside the rope, not on it; for a double rope the lane is midway), how many
    (Bean Tower 13-15, carousel 5-6, queue for the queue 4-5, bakery 5-6 with `when: 'morning'`, Basin Quay kiosk 3-4,
    Left Bank queue for nothing 4 behind Pascal), and which way they face (towards the front of the queue). Spacing
    0.9-1.3 m, small seeded jitter (use `seededRandom` from `pardonlin/life.ts`; never Math.random) so the line is
    human, not a grid.
  - Members built from `CONTINENTAL_CROWD_LOOKS` and varied idles: per queue at least a reader ('read'), a watch
    checker ('check-watch'), a foot tapper, a phone, a flask ('sip-drink'), a yawner; in the Bean Tower queue a
    picnic in the line (two gnomes `sit: true, idle: 'sit-ground'` on a `picnic-blanket-spread` with a `wicker-basket`)
    and a dog on the ground beside its owner. There is no small dog prefab: add `pl-dachshund` (a long brown sausage
    dog standing, ~0.55 m long, 0.25 m tall; `category: 'prop'`, parts box/cyl/ball, tags include 'dog', 'pardonlin')
    to `packages/prefabs/src/catalog/gta-pardonlin-life.ts` (your file; registered already). Two or three tourists
    carry the look of tourists (a different hat colour, glasses).
  - The queue's props (blanket, basket, dog, a folding `stool` or two, a `pl-baguette`, a `pl-newspaper` on the ground)
    are merged with `buildStaticPrefabs(placements, { lights: false, name })` into one group per queue.
  - `createQueueCrowds(scene, phase)`: bake each queue once (`bakeGnomeCrowd`), add it and its props group to the
    scene. `update(dt, px, pz)`: hide every queue (gnomes and props) farther than 220 m from the player; the bakery
    queue shows only while `bakeryQueueOpen(phase())` is true. No per-frame allocation.
  - `QUEUE_RESIDENTS`: two or three talking heads with bubbles: the head of the Bean Tower queue (by the kiosk, idle
    'wait-bus'), one gnome halfway down it, and the first gnome of the queue for the queue. Names and lines are yours, in
    the town's voice (search the lore first; e.g. a gnome who has queued since the tower was a bean). The baked queue
    must leave their spots free.
- `pardonlin/queues.test.ts` (new): every queue member is at least 0.45 m from every other member and from every
  `pl-queue-post` and solid prop of the plans (`pardonlinPlans()` props), and inside Pardonlin; the bakery queue is
  flagged morning-only; `QUEUE_RESIDENTS` ids start `pl-` and their bubbles are <= 90 chars. Export a pure
  `queueMembers(): { queue: string; members: CrowdMember[] }[]` for the test so it needs no three.js scene.

## Contract
- `createQueueCrowds(scene: THREE.Scene, phase: () => number): QueueCrowds` and `QUEUE_RESIDENTS: readonly
  AmbientGnomeDef[]` keep their stub signatures (life.ts and plans.ts call them).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder);
  `npm test -w packages/prefabs` passes.
- Shots (desktop and one at `--size 390x844`) show full queues: `towerqueue:-1508,-326,3.14`,
  `carousel:-1500,-212,-1.8`, `qforq:-1496,-182,3.14`, `bakery:-1524,145,3.14` (with `?time=noon`),
  `lbqueue:-1730,-218,-1.57`. Nobody stands in a post, a suitcase or a wall; nobody floats or sinks.

## Out of scope
Every file except `pardonlin/queues.ts`, `pardonlin/queues.test.ts` and
`packages/prefabs/src/catalog/gta-pardonlin-life.ts`. Do not edit the district files (the posts and props stay where
they are); the Grand Platz main queue belongs to another worker.
