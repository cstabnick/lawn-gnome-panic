Epic: R2-FX06 (one epic). Issue I7: the Taxi, the HOA van and the Snail-Coach get a wheel; the Petit Pois passenger's
hat stops going through the roof. Worker: sonnet (geometry).
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands, shots through the lock wrapper).

## Goal
1. **G7 N3**: `driveGrips.test.ts` `NO_CONTROL` still lists `snail-coach`, `hoa-van` and `taxi`: their drivers hold
   nothing. Do what was done for the Crepe Van (`'crepe-van'` in `driveGrips.ts` `DRIVE_CONTROLS`, `CREPE_WHEEL`): a small
   steering wheel (a `ring` part), a spoke and a short column, added through the body variant (`variant.addParts`,
   `wheelAt`, `columnBase`), plus `grips`, `axis` and `lock`, so the hands hold a drawn wheel that turns. The Taxi first
   (the taxi job puts the player in it for whole shifts), then the HOA van, then the Snail-Coach. Then remove the three
   from `NO_CONTROL` in `driveGrips.test.ts` and from the reason list in the `DRIVE_CONTROLS` comment in
   `driveGrips.ts`. If one of them really is a closed box with no glass where the wheel could be seen, still give it the
   wheel (the hands are posed in any case), and say so.
2. **G7 N4**: in the Petit Pois (`'euro-hatch'` in `config.ts`, prefab `gta-euro-hatch`), the sunroof is over the driver
   only (prefab-local x 0..0.30); a passenger at x -0.27 has their hat through the roof slab and the pea pod. Online riders
   and quest passengers sit there. Fix: widen the sunroof opening to both seats (move the pod to the rear deck) in the
   prefab, or lower the passenger seat in `config.ts` `passengerSeats` of `'euro-hatch'` until a default gnome's hat
   clears the roof. Prefer the prefab fix if it stays a small parts edit.

## Read first
- `driveGrips.ts` (whole file, ~290 lines): the helpers (`spoke`, `pair`, `ringAxis`), the `CREPE_WHEEL` /
  `LORRY_WHEEL` constants and entries, the `DRIVE_CONTROLS` comment.
- `driveGrips.test.ts`: `NO_CONTROL`, and the checks every control must pass (grips 0.6..1.6 arm lengths from the seated
  shoulder at every steer, hands on the drawn control, turning the right way).
- `config.ts` entries `taxi` (prefab `gta-taxi`, scale 2.2, seat [0.45, 0.36, -0.2]), `hoa-van` (prefab `hoa-van`,
  scale 1.8, seat [0, 0.94, 0.63]), `snail-coach` (prefab `snail-coach`, scale 2.0, seat [0, 1.04, 1.5]), `euro-hatch`.
  Read only, except the `euro-hatch` passengerSeats line if you take that route.
- The prefabs: `grep -rn "id: 'gta-taxi'\|id: 'hoa-van'\|id: 'snail-coach'\|id: 'gta-euro-hatch'" packages/prefabs/src/catalog/`
  (seat height, dashboard, glass parts: where a wheel sits in front of the driver).

## Change
- `driveGrips.ts`: three new named wheel constants and three `DRIVE_CONTROLS` entries; the comment updated.
- `driveGrips.test.ts`: `NO_CONTROL` without the three.
- The `gta-euro-hatch` prefab's catalog file (only its parts), or `config.ts` `'euro-hatch'.passengerSeats` (only that).
  After a prefab edit run `npm test -w packages/prefabs` (from the worktree root).

## Shots (optional but wanted)
A driving shot is not possible from `gta-shots.mjs` alone; if you find a dev hook that seats the player (search
`URLSearchParams` in `app.ts` / `vehicles.ts`, e.g. a `drive=` query), shoot the Taxi cab at `--size 390x844` into
`docs/roadmaps/gta-batch-3/review/shots/R2-FX06/I7/`. Otherwise rely on the test and say so.

## Done when
- `npx vitest run src/driveGrips.test.ts` passes (from `games/gnome-theft-auto`).
- `npm test -w packages/prefabs` passes if you touched a prefab.
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.

## Out of scope
`vehicles.ts`, `driverHands.ts`, `camera.ts`, every other prefab, every other vehicle.
