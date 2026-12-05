Epic: FX14 B (the east, placement; after epic A) · Issue B8: cars in the campus car park, the Dean's in the DEAN bay (G5#16)
Depends on: none · Agent: Haiku · Dev port 5568

(The Environment section the lead gave you applies.)

## Goal
Editor (G5#16): "The car park is empty: 40 marked bays, no cars (`c-park.png`)." Fix: "park 4-6 parked civilian cars, including the Dean's car in a DEAN bay, which sets up the 'plenty have seen his car' Dean's Leap joke." (Another worker paints "DEAN" in the bay right now.)

## Read first
- `src/campus/carPark.ts` (your file: `CAMPUS_PARKED: readonly ParkedSpot[] = []`, already pushed into `world.parked` by `src/world.ts`).
- `src/campus/grounds.ts` (the car park: `CAMPUS.parking` x 1000..1060, z -190..-152; the lot is z -190..-170; bays 5 m wide from x 1014 to 1049 in two rows: north row z -189..-183.5, south row z -176.5..-171, so bay centres are x 1016.5 + 5k (k = 0..6), z -186.25 (north) and -173.75 (south); a parking meter at x 1011; a sign post at about (1054.5, -180)).
- `src/types.ts` `ParkedSpot` (`{ x, z, yaw, kind }`) and `VehicleKind`; `src/config.ts` `VEHICLES` (each kind's prefab and size: choose civilian cars that fit a 5 m bay: e.g. 'deux-pots', 'golf-cart', 'ride-on', 'zero-turn', 'wespa', 'lowrider'; not boats, planes or the HOA van).
- `src/living/parked.ts` (how other parked spots are written).
- Editor shot `c-park.png`.

## Change: `src/campus/carPark.ts` and a new `src/campus/carPark.test.ts` only
1. Five parked cars in bays (nose in: north row yaw PI (facing north), south row yaw 0), a mix of kinds and leaving gaps, and the Dean's car in the north row's east-most bay (x 1046.5, z -186.25): the smartest civilian kind there is (a 'lowrider' or 'deux-pots'; pick one and say why). Comment the Dean's line ("Plenty have seen his car.").
2. `carPark.test.ts`: every spot is inside a bay (within 0.6 m of a bay centre), no two share a bay, the Dean's is in the DEAN bay, and every kind exists in `VEHICLES` and is not a boat or aircraft.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/carPark.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file. If `src/layout.golden.test.ts` fails only because of the new parked cars, say so (the lead regenerates the golden once).
- Shot on port 5568: `park:1030,-165,0.5` and `parkE:1062,-180,-1.5708`: the cars sit inside their bays.

## Out of scope
`grounds.ts`, `world.ts`, every other file.
