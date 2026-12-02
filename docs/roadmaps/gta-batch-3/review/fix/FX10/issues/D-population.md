Epic: FX10 wave 2 - D A lived-in town: cyclists round the Hatwheel, strollers in the streets and lanes, townsfolk at windows and doors (G2#6)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
The Old Town has a dozen residents for 486 buildings and the nine strollers and cyclists in `life.ts` only use the two
riverside walks. The lore says Continentals cycle everywhere and go round the Hatwheel "once more than strictly needed".
After this issue: cyclists come down the streets, lap the Hatwheel 1-3 times and ride off; strollers walk the Rue Haute
pavements and the new cobbled lanes; and every district has window-leaners on balconies, shopkeepers in their doorways
and a street sweeper. Aim: 12-15 Continentals in view in each district's busy spots, within the phone budget.

## Read first
- `pardonlin/life.ts` (all of it: `Poly`, `makePoly`, `pointAt`, `Mover`/`advance` (end to end and back), the
  strollers, the far-hide, `seededRandom`, `CONTINENTAL_LOOKS`). The foundation already calls `createQueueCrowds` and
  `stepPardonlinNight` in it: keep those lines.
- `pardonlin/townsfolk.ts` (your stub), `pardonlin/plan.ts` (`DistrictPlan`, `buildingFootprint`, `local`),
  `pardonlin/plans.ts` (how townsfolk are added), `pardonlin/layout.ts` (`pathPoints(id)` -> [x, z][] for a level path:
  roads 'pl-rue-haute', 'pl-rue-a', 'pl-rue-b', 'pl-boulevard', 'pl-rue-ouest', 'pl-avenue-ne', 'pl-avenue-se',
  'pl-grand-route', lanes 'trail/pl-bouchons', 'trail/pl-brouillons', 'trail/pl-chat-qui-passe',
  'trail/pl-fonds-de-cour', 'trail/pl-pas-perdus', 'trail/pl-scarabees', 'trail/pl-tasse', 'trail/pl-violons';
  `roadClearance(x, z)`, `footprintProblem`).
- `roundabouts.ts` (`ringById('roundabout/hatwheel')` -> { x, z, r: 20, width: 7 }).
- `packages/prefabs/src/catalog/gta-euro-buildings-a.ts` (the mansard townhouse: an iron balcony slab at local
  (0, 2.82, 3.2), 1.6 wide, 0.45 deep; front face at local z 3.0; door at local (0, 0.8, 3.04)) and `eurokit/catalog.ts`
  (building width/depth/apron).
- `ambientGnomes.ts` (`AmbientGnomeDef`: `y` is the absolute feet height, used for the balcony).

## Change
- `pardonlin/life.ts`:
  - Cyclists (6-8): each rides a route made of a street polyline into the Hatwheel, 1-3 laps round it (pick per ride
    from a seeded random), then out along another street, then is hidden and starts a new ride when it is out of the
    player's sight (farther than 60 m or behind the camera is fine) or simply restarts at the far end. Ride on the
    pavement edge, 4.3 m from the road centre line (the cycle path; not in the car lanes), and round the ring at radius
    24.3 (the paved outside of the ring). Add a one-way mover (do not break `advance` for the strollers). Bikes: one
    'push-mower-bike' each, merged into one mesh per bike with `buildStaticPrefabs([{ id: 'push-mower-bike', x: 0, z: 0
    }], { lights: false })` and moved as a group (the current code adds a full prefab per bike: switch it too).
  - Strollers (8-10 more): on the Rue Haute pavements (offset 5.5 m each side of 'pl-rue-haute'), the Rue Ouest, and the
    lanes (the lane polylines as they are). Walk speed 0.9-1.3, some in pairs side by side.
  - Hide every gnome and bike farther than 120 m from the player (as well as the existing far-town hide), and pose with
    the animation LOD as today.
- `pardonlin/townsfolk.ts` `townsfolkFor(plans)` (pure; no three.js): per district 4-6 static residents chosen from the
  plans' buildings with a seeded pick, near the busy spots (the Platz fronts and the Rue Haute; Teacup Row; the
  Boulevard and the Rue Ouest; the Little Gardens and Basin Quay):
  - window-leaners: on a mansard townhouse balcony, at `local(b.x, b.z, b.yaw, 0, 3.2)` and `y` = ground under the
    building + 2.86, facing out (yaw = b.yaw), idle 'lean-back' or 'look-around' or 'sip-drink';
  - shopkeepers in doorways: on the step in front of a shopfront's door (local z = depth/2 + 0.45), idle 'vendor-call',
    'cross-arms' or 'sweep';
  - one street sweeper per district on a pavement (idle 'sweep').
  Each has a name (Continental, gently pompous; search the lore first and never reuse a cast name) and a bubble line
  (<= 90 chars, the town's voice). The standing ones must be on clear ground: `footprintProblem` clear of buildings'
  bodies and not on a road (use `roadClearance(x, z) > 3.6`). Ids start `pl-tf-`.
- `pardonlin/townsfolk.test.ts` (new): ids unique and prefixed, bubbles <= 90 chars, 4-6 per district, each balcony
  gnome above its ground by 2.8-3.0 m, each standing one clear of roads.
- `pardonlin/life.test.ts`: tests for the one-way route (laps between 1 and 3, the ring radius, the route ends where it
  should).

## Contract
- `createPardonlinLife(scene, opts)` and `PardonlinLife.update(dt, px, pz, night)` keep their signatures;
  `townsfolkFor(plans)` keeps its signature; `PIGEON_SPOTS`, `flushTarget`, `seededRandom` stay exported.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder).
- Shots (desktop and one `--size 390x844`): `hatwheel:-1520,-30,-1.57`, `ot3:-1462,-120,3.14`,
  `rueouest:-1660,-40,3.14`, `tq1:-1523,120,3.14`, `balcony:-1470,-200,-1.57`: cyclists and strollers visible, a
  window-leaner on a balcony, a shopkeeper in a door; nobody clipped into a wall or floating.

## Out of scope
Everything except `pardonlin/life.ts`, `pardonlin/life.test.ts`, `pardonlin/townsfolk.ts`,
`pardonlin/townsfolk.test.ts`. The queues (`queues.ts`, `queueLine.ts`) and the night glow belong to other workers.
