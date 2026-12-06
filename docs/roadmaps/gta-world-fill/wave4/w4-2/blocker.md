# W4-2 blocker: the road between the pots

The road is the Double Pot Tunnel (street x = 120, z -111..-69) between the two terracotta pot halves
(`city/megaBlock.ts`). The bare `buildWorld` has no collider across it, so the first drive probe passed. The block only
appears after `app.ts` runs `buildRooftops(scene, world)` (`interiors/rooftopsBuild.ts`).

## Probe

`src/city/potsRoad.test.ts` drives a ride-on and an HOA van (player chassis, `stepVehicle`) along x = 120 through the
tunnel, north and south, on `buildWorld` + `buildRooftops`. With the fix disabled it fails in all four runs: the vehicle
stops at z = -68.05, in front of the south mouth.

## Blocker

Two parapet colliders of the "Thorne Helipad" slab (`addRooftop({ id: 'double-pot-slab', parapet: ['n', 's'], solid: false })`):

| Collider | minX..maxX | minZ..maxZ | h |
|---|---|---|---|
| south mouth parapet | 111.15..128.85 | -69.8..-69.45 | 10.1 |
| north mouth parapet | 111.15..128.85 | -110.55..-110.2 | 10.1 |

A `Box` is solid from the ground up to `h`, so the 9 m-high slab's rim became a 10 m wall across the whole 17.7 m road at
both mouths. The slab is deliberately not a collider (its source comment says the street runs under it), but its parapets
were pushed into `world.boxes` as ground-up boxes.

## Fix

`Box` gets an optional bottom `y0` (`types.ts`). `pushOutOfBoxes` and `insideBox` (`collide.ts`) skip a hanging box when the
body's feet are at least `BODY_CLEARANCE` (5 m, under the tunnel's 8 m) below `y0`. `parapetBoxes` hangs the parapets of a
`solid: false` rooftop from the slab (`y0 = y - 0.05`). Walkers on the slab (feet at y 9) still hit the rim. The pot,
the slab mesh and the parapet mesh are unchanged.

Shots (390x844, player on foot at the south mouth looking north): `shots/before.png`, `shots/after.png` (the collider is
invisible, so the pair shows the same street; the proof is the driving test).
