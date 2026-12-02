Epic: FX16 wave 1
Depends on: none
Issue: P1 (haiku-worker)

(Paste of `_env.md` applies; read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first.)

## Goal
Three new prefabs for Hedgeworth Links exist in `packages/prefabs/src/catalog/gta-golf-dressing.ts`: a golf umbrella lying half-open on its side, a thimble tee marker, and a base-less seed-head grass for the rough.

## Read first
- `docs/roadmaps/prefab-library/_common.md`: the modelling and data rules, examine voice, checks. (Its "Environment" section names another worktree: ignore that, use the working directory above.)
- `packages/prefabs/src/types.ts`: `PrefabDef`, `Part`, shapes and what `d` means.
- `packages/prefabs/src/palette.ts`: colour names.
- `packages/prefabs/src/catalog/golf.ts`: style of the existing golf prefabs (`tee-marker`, `golf-flagstick`).
- `packages/prefabs/src/catalog/gta-golf-plants.ts` (if it exists) or `gta-golf-nine-garden.ts`: how the existing giant plants / grasses are built.

## Change
- `packages/prefabs/src/catalog/gta-golf-dressing.ts` (exists, exports `GTA_GOLF_DRESSING: PrefabDef[] = []`, already registered in `catalog/index.ts`): add three prefabs to the array.
  1. `golf-umbrella` (category 'prop', uses ['place']): a golf umbrella lying half-open ON ITS SIDE on the floor, drying: a shallow dome canopy (about 0.9 wide, 8 panels: use a squashed `cone` or `cyl` with seg 8, turned so its axis lies along x, i.e. `rot: [0, 0, 90]`-ish and lifted so the lowest edge touches y = 0), a straight thin shaft running out of the dome along +x (about 0.7 long), and a J hook handle at the shaft end (a small `torus`/ring half or two short cylinders). Canopy part `c: 'tint'`, default `tint: 0x2e4a7a` (club blue), plus one or two alternate panels or a rim in `'white'` so it reads as a golf umbrella. Shaft dark iron, handle dark leather brown. Largest side about 1.2 to 1.5 (the game scales it to 0.6 m). Lowest point at y = 0, roughly centred on x/z.
  2. `thimble-tee-marker` (category 'prop', uses ['place']): a tee marker that is a thimble standing upside-down (open end down): a slightly tapered cylinder about 0.3 tall and 0.26 across, silver (`'steel'` or a light grey number), with three or four thin darker rings round it standing for the dimples, and a rounded top (a squashed `ball`). Gnomes call it a helm (examine lines must not call it a thimble).
  3. `seed-head-grass` (category 'plant' if that category exists in `types.ts`, else 'prop'; uses ['place']): a tuft of tall wild grass with NO soil base: 6 to 9 thin blades (thin tall boxes or cones, about 0.9 to 1.3 tall, leaning outward at different angles with `rot`), in two greens and one straw colour, three of them topped with an oat-like seed head (a small squashed `ball` or a short `pill`, straw / pale gold). Footprint about 0.6 across. Nothing brown or flat at the bottom: the blades start at y = 0.
- Write 5 or 6 `examine` lines each in the voice described in `_common.md`, `tags` with the nouns (umbrella, brolly, golf / tee, marker, helm, silver / grass, seed, oat, rough, wild).

## Contract
Ids exactly `golf-umbrella`, `thimble-tee-marker`, `seed-head-grass`. Other workers place them with `kit.put('golf-umbrella', x, z, yaw, { size: 0.6, tint: 0x2e4a7a })`, `{ id: 'thimble-tee-marker', ... scale: 0.9 }` and `{ id: 'seed-head-grass', ... scale: 0.8..1.6 }`. Each must stand on y = 0, front +z.

## Done when
- `npx tsc --noEmit -p packages/prefabs` shows no error in `gta-golf-dressing.ts`.
- `npm test -w packages/prefabs` passes every test naming your three ids (and the whole suite passes unless another worker's file is mid-edit).

## Out of scope
Every other file, including `catalog/index.ts`, `gta-west-rooms.ts` (another worker), anything under `games/`.
